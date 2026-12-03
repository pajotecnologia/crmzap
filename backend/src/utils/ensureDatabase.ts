import sequelize from "../database";
import { alignCompanyModelToDatabase } from "../helpers/alignCompanyModelToDatabase";
import { alignPromptModelToDatabase } from "../helpers/alignPromptModelToDatabase";
import { autoMigrateAttendanceFlow } from "../helpers/autoMigrateAttendanceFlow";
import { autoMigratePromptSmartActions } from "../helpers/autoMigratePromptSmartActions";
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
      (async () => {
        const qi = sequelize.getQueryInterface();
        const table = await qi.describeTable("CompaniesSettings").catch(() => null);
        if (table) {
          const featureCols = [
            "enableInventory",
            "enableAgentScript",
            "enableAgentActions",
            "enableAgentFaq",
            "enableAgentKnowledge"
          ];
          for (const col of featureCols) {
            if (!(table as any)[col]) {
              await qi.addColumn("CompaniesSettings", col, {
                type: "BOOLEAN",
                allowNull: false,
                defaultValue: true
              } as any);
            }
          }
        }
      })(),
      10000,
      "ensureDatabase CompaniesSettings feature toggles"
    );
  } catch {
    /* ignore */
  }
  try {
    await withTimeout(
      (async () => {
        const qi = sequelize.getQueryInterface();
        const queueTable = await qi.describeTable("Queues").catch(() => null);
        if (queueTable) {
          if (!(queueTable as any).followUpEnabled) {
            await qi.addColumn("Queues", "followUpEnabled", {
              type: "BOOLEAN",
              allowNull: false,
              defaultValue: false
            } as any);
          }
          if (!(queueTable as any).followUpPromptId) {
            await qi.addColumn("Queues", "followUpPromptId", {
              type: "INTEGER",
              allowNull: true
            } as any);
          }
          if (!(queueTable as any).followUpTriggerMode) {
            await qi.addColumn("Queues", "followUpTriggerMode", {
              type: "VARCHAR(255)",
              allowNull: false,
              defaultValue: "after_hours"
            } as any);
          }
          if (!(queueTable as any).followUpDelayHours) {
            await qi.addColumn("Queues", "followUpDelayHours", {
              type: "DOUBLE PRECISION",
              allowNull: false,
              defaultValue: 24
            } as any);
          }
          if (!(queueTable as any).followUpMaxAttempts) {
            await qi.addColumn("Queues", "followUpMaxAttempts", {
              type: "INTEGER",
              allowNull: false,
              defaultValue: 1
            } as any);
          }
          if (!(queueTable as any).followUpInstructions) {
            await qi.addColumn("Queues", "followUpInstructions", {
              type: "TEXT",
              allowNull: true
            } as any);
          }
        }
      })(),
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
