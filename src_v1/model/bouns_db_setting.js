const { DataTypes } = require("sequelize");
const sequelize = require("../../config/db");
const { Countries } = require("../enums/eunms_permission");

const BonusCredits = sequelize.define(
  "bonus_credits",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,

      primaryKey: true,
      allowNull: false,
    },

    credits: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 0,
    },
    reason: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    country: {
      type: DataTypes.ENUM,
      values: Object.values(Countries),
      defaultValue: Countries.NIGERIA,
    },
  },
  {
    paranoid: true, // Enables soft deletes
    timestamps: true, // Ensures createdAt and updatedAt are added
  },
);

module.exports = { BonusCredits };
