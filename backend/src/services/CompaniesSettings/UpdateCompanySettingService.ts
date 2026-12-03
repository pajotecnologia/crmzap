/** 
 * @TercioSantos-0 |
 * serviço/atualizar 1 configuração da empresa |
 * @params:companyId/column(name)/data
 */
import sequelize from "../../database";
import CompaniesSettings from "../../models/CompaniesSettings";
import { invalidateCompanyFeatureFlagsCache } from "../../helpers/agentFeatureFlags";

type Params = {
  companyId: number,
  column: string,
  data: any
};

const UpdateCompanySettingsService = async ({companyId, column, data}:Params): Promise<any> => {
  await CompaniesSettings.findOrCreate({
    where: { companyId },
    defaults: { companyId } as any
  });

  const safeData = data === null || data === undefined ? "" : String(data).replace(/'/g, "''");
  const safeCol = String(column || "").replace(/[^a-zA-Z0-9_]/g, "");
  const [results] = await sequelize.query(
    `UPDATE "CompaniesSettings" SET "${safeCol}"='${safeData}' WHERE "companyId"=${Number(companyId)}`
  );

  invalidateCompanyFeatureFlagsCache(companyId);

  return results;
};

export default UpdateCompanySettingsService;