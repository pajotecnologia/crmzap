import {
  DEFAULT_COMPANY_FEATURE_FLAGS,
  extractCompanyFeatureFlags
} from "./useCompanyFeatureFlags";

describe("extractCompanyFeatureFlags", () => {
  it("defaults all features to true when settings are missing", () => {
    expect(extractCompanyFeatureFlags(null)).toEqual(DEFAULT_COMPANY_FEATURE_FLAGS);
    expect(extractCompanyFeatureFlags({})).toEqual(DEFAULT_COMPANY_FEATURE_FLAGS);
  });

  it("parses boolean and string false/disabled values cleanly", () => {
    expect(
      extractCompanyFeatureFlags({
        enableInventory: false,
        enableAgentScript: "false",
        enableAgentActions: "disabled",
        enableAgentFaq: 0,
        enableAgentKnowledge: "inativo"
      })
    ).toEqual({
      enableInventory: false,
      enableAgentScript: false,
      enableAgentActions: false,
      enableAgentFaq: false,
      enableAgentKnowledge: false
    });
  });

  it("keeps enabled values true", () => {
    expect(
      extractCompanyFeatureFlags({
        enableInventory: true,
        enableAgentScript: "enabled",
        enableAgentActions: "true",
        enableAgentFaq: 1,
        enableAgentKnowledge: "ativo"
      })
    ).toEqual(DEFAULT_COMPANY_FEATURE_FLAGS);
  });
});
