import { DataTypes } from "sequelize";
import sequelize from "../database";
import logger from "./logger";
import { alignCompanyModelToDatabase } from "../helpers/alignCompanyModelToDatabase";
import { alignPromptModelToDatabase } from "../helpers/alignPromptModelToDatabase";
import { autoMigrateAttendanceFlow } from "../helpers/autoMigrateAttendanceFlow";
import { autoMigratePromptSmartActions } from "../helpers/autoMigratePromptSmartActions";

type EnsureColDef = {
  name: string;
  pgSql: string;
  type: any;
  allowNull: boolean;
  defaultValue?: unknown;
};

async function ensureTableColumns(table: string, cols: EnsureColDef[]): Promise<void> {
  const qi = sequelize.getQueryInterface();
  const tableInfo = await qi.describeTable(table).catch(() => null);
  if (!tableInfo) return;

  const isPostgres =
    typeof (sequelize as any).getDialect === "function" &&
    (sequelize as any).getDialect() === "postgres";

  for (const col of cols) {
    if ((tableInfo as any)[col.name]) continue;
    try {
      if (isPostgres) {
        const quotedTable = `"${table.replace(/"/g, '""')}"`;
        const quotedCol = `"${col.name.replace(/"/g, '""')}"`;
        await sequelize.query(
          `ALTER TABLE ${quotedTable} ADD COLUMN IF NOT EXISTS ${quotedCol} ${col.pgSql}`
        );
      } else {
        await qi.addColumn(table, col.name, {
          type: col.type,
          allowNull: col.allowNull,
          ...(col.defaultValue !== undefined ? { defaultValue: col.defaultValue } : {})
        });
      }
      logger.info(`[ensureDatabase] coluna garantida em ${table}: ${col.name}`);
    } catch (err: any) {
      logger.warn(
        `[ensureDatabase] falha ao garantir ${table}.${col.name}: ${err?.message || err}`
      );
    }
  }
}
function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timeout after ${ms}ms`));
    }, ms);

    promise
      .then((value) => resolve(value))
      .catch((err) => reject(err))
      .finally(() => clearTimeout(timer));
  });
}

export async function ensureDatabase(): Promise<void> {
  // Em produção, evitar rodar sequelize-cli via processo externo.
  // Apenas valida a conexão e retorna; migrações devem ser aplicadas pelo pipeline/deploy.
  try {
    await withTimeout(
      Promise.resolve(sequelize.query("SELECT 1")),
      7000,
      "ensureDatabase SELECT 1"
    );
  } catch {
    /* ignore */
  }
  try {
    await withTimeout(
      alignCompanyModelToDatabase(),
      7000,
      "ensureDatabase alignCompanyModelToDatabase"
    );
  } catch {
    /* ignore: evita derrubar boot se information_schema falhar */
  }
  try {
    await withTimeout(
      alignPromptModelToDatabase(),
      7000,
      "ensureDatabase alignPromptModelToDatabase"
    );
  } catch {
    /* ignore: evita derrubar boot se information_schema falhar */
  }
  try {
    await withTimeout(
      autoMigrateAttendanceFlow(),
      15000,
      "ensureDatabase autoMigrateAttendanceFlow"
    );
  } catch {
    /* ignore: stack do agente IA caí em fallback se faltar coluna/tabela */
  }
  try {
    await withTimeout(
      autoMigratePromptSmartActions(),
      10000,
      "ensureDatabase autoMigratePromptSmartActions"
    );
  } catch {
    /* ignore: aba Ações cai em fallback se colunas semânticas não existirem */
  }
  try {
    await withTimeout(
      ensureTableColumns("CompaniesSettings", [
        {
          name: "enableInventory",
          pgSql: "BOOLEAN NOT NULL DEFAULT TRUE",
          type: DataTypes.BOOLEAN,
          allowNull: false,
          defaultValue: true
        },
        {
          name: "enableAgentScript",
          pgSql: "BOOLEAN NOT NULL DEFAULT TRUE",
          type: DataTypes.BOOLEAN,
          allowNull: false,
          defaultValue: true
        },
        {
          name: "enableAgentActions",
          pgSql: "BOOLEAN NOT NULL DEFAULT TRUE",
          type: DataTypes.BOOLEAN,
          allowNull: false,
          defaultValue: true
        },
        {
          name: "enableAgentFaq",
          pgSql: "BOOLEAN NOT NULL DEFAULT TRUE",
          type: DataTypes.BOOLEAN,
          allowNull: false,
          defaultValue: true
        },
        {
          name: "enableAgentKnowledge",
          pgSql: "BOOLEAN NOT NULL DEFAULT TRUE",
          type: DataTypes.BOOLEAN,
          allowNull: false,
          defaultValue: true
        }
      ]),
      10000,
      "ensureDatabase CompaniesSettings feature toggles"
    );
  } catch {
    /* ignore */
  }
  try {
    await withTimeout(
      ensureTableColumns("Queues", [
        {
          name: "followUpEnabled",
          pgSql: "BOOLEAN NOT NULL DEFAULT FALSE",
          type: DataTypes.BOOLEAN,
          allowNull: false,
          defaultValue: false
        },
        {
          name: "followUpPromptId",
          pgSql: "INTEGER NULL",
          type: DataTypes.INTEGER,
          allowNull: true
        },
        {
          name: "followUpTriggerMode",
          pgSql: "VARCHAR(255) NOT NULL DEFAULT 'after_hours'",
          type: DataTypes.STRING,
          allowNull: false,
          defaultValue: "after_hours"
        },
        {
          name: "followUpDelayHours",
          pgSql: "DOUBLE PRECISION NOT NULL DEFAULT 24",
          type: DataTypes.FLOAT,
          allowNull: false,
          defaultValue: 24
        },
        {
          name: "followUpMaxAttempts",
          pgSql: "INTEGER NOT NULL DEFAULT 1",
          type: DataTypes.INTEGER,
          allowNull: false,
          defaultValue: 1
        },
        {
          name: "followUpInstructions",
          pgSql: "TEXT NULL",
          type: DataTypes.TEXT,
          allowNull: true
        }
      ]),
      10000,
      "ensureDatabase Queues follow-up columns"
    );
  } catch {
    /* ignore */
  }
  try {
    await withTimeout(
      (async () => {
        const qi = sequelize.getQueryInterface();
        const table = await qi.describeTable("leads_convertidos");
        const cols = ["phone", "city", "state", "document", "website"];
        for (const col of cols) {
          if (!(table as any)[col]) {
            await qi.addColumn("leads_convertidos", col, { type: "VARCHAR(255)", allowNull: true } as any);
          }
        }
      })(),
      10000,
      "ensureDatabase leads_convertidos extra columns"
    );
  } catch {
    /* ignore */
  }
}
