import {
  hasCustomerVisibleText,
  sanitizeAgentCustomerVisibleText
} from "../helpers/sanitizeAgentCustomerVisibleText";

describe("sanitizeAgentCustomerVisibleText", () => {
  it("remove linhas só com separador ---", () => {
    expect(sanitizeAgentCustomerVisibleText("Olá\n---\nTudo bem?")).toBe("Olá\nTudo bem?");
  });

  it("remove cabeçalhos markdown e ETAPA curta", () => {
    expect(sanitizeAgentCustomerVisibleText("# Roteiro interno\nETAPA 1\nOi!")).toBe("Oi!");
  });

  it("zera caracteres invisíveis e pontuação isolada para não enviar bolha vazia", () => {
    expect(sanitizeAgentCustomerVisibleText("\u200E\u200B\u00A0\uFEFF")).toBe("");
    expect(sanitizeAgentCustomerVisibleText(".")).toBe("");
    expect(hasCustomerVisibleText("\u200B \u200E")).toBe(false);
    expect(hasCustomerVisibleText("Ok")).toBe(true);
    expect(hasCustomerVisibleText("🗓️")).toBe(true);
  });
});
