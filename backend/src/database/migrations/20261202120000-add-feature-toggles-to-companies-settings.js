"use strict";

/**
 * Adiciona flags de ativação de módulos/abas do sistema e do Agente IA em CompaniesSettings:
 * - enableInventory: libera inventário no sistema e aba Inventário no Agente IA
 * - enableAgentScript: libera aba Roteiro e execução de fluxo no Agente IA
 * - enableAgentActions: libera aba Ações e execução/gatilhos de ações no Agente IA
 * - enableAgentFaq: libera aba FAQ e uso de FAQ pelo Agente IA
 * - enableAgentKnowledge: libera aba Conhecimento e base documental/RAG pelo Agente IA
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = "CompaniesSettings";
    const desc = await queryInterface.describeTable(table).catch(() => null);
    if (!desc) return;

    const cols = [
      "enableInventory",
      "enableAgentScript",
      "enableAgentActions",
      "enableAgentFaq",
      "enableAgentKnowledge"
    ];

    for (const col of cols) {
      if (!desc[col]) {
        await queryInterface.addColumn(table, col, {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: true
        });
      }
    }
  },

  async down(queryInterface) {
    const table = "CompaniesSettings";
    const desc = await queryInterface.describeTable(table).catch(() => null);
    if (!desc) return;

    const cols = [
      "enableInventory",
      "enableAgentScript",
      "enableAgentActions",
      "enableAgentFaq",
      "enableAgentKnowledge"
    ];

    for (const col of cols) {
      if (desc[col]) {
        await queryInterface.removeColumn(table, col);
      }
    }
  }
};
