"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const table = await queryInterface.describeTable("Queues");

    if (!table.followUpEnabled) {
      await queryInterface.addColumn("Queues", "followUpEnabled", {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false
      });
    }
    if (!table.followUpPromptId) {
      await queryInterface.addColumn("Queues", "followUpPromptId", {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: "Prompts", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL"
      });
    }
    if (!table.followUpTriggerMode) {
      await queryInterface.addColumn("Queues", "followUpTriggerMode", {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: "after_hours"
      });
    }
    if (!table.followUpDelayHours) {
      await queryInterface.addColumn("Queues", "followUpDelayHours", {
        type: Sequelize.FLOAT,
        allowNull: false,
        defaultValue: 24
      });
    }
    if (!table.followUpMaxAttempts) {
      await queryInterface.addColumn("Queues", "followUpMaxAttempts", {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 1
      });
    }
    if (!table.followUpInstructions) {
      await queryInterface.addColumn("Queues", "followUpInstructions", {
        type: Sequelize.TEXT,
        allowNull: true
      });
    }
  },

  down: async (queryInterface) => {
    const table = await queryInterface.describeTable("Queues");
    const cols = [
      "followUpInstructions",
      "followUpMaxAttempts",
      "followUpDelayHours",
      "followUpTriggerMode",
      "followUpPromptId",
      "followUpEnabled"
    ];
    for (const col of cols) {
      if (table[col]) {
        await queryInterface.removeColumn("Queues", col);
      }
    }
  }
};
