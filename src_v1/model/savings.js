const { Users } = require("./assoication");
const { DataTypes } = require("sequelize");
const sequelize = require("../../config/db");
const {
  SavingFrequency,
  SavingTransactionType,
  TransactionStatus,
} = require("../enums/eunms_permission");
// ────────────────────────────────────────────────
// Savings / Commitment Category (the "plan" user creates)
const SavingsCategory = sequelize.define(
  "savings_categories",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    monthlyTarget: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: false,
      defaultValue: 0,
    },

    frequency: {
      type: DataTypes.ENUM,
      values: Object.values(SavingFrequency),
      defaultValue: SavingFrequency.MONTHLY,
    },

    customDays: {
      type: DataTypes.DATEONLY,
      allowNull: true,
      defaultValue: DataTypes.NOW,
    },

    startDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },

    nextReleaseAt: {
      type: DataTypes.DATE,
      allowNull: false,
    },

    lastReleaseAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    lockedAmount: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: false,
      defaultValue: 0.0,
    },

    freeWithdrawalQuota: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 5, // e.g. first 5 releases are free
    },

    releaseTimeOfDay: {
      // optional — "released at set time"
      type: DataTypes.TIME,
      allowNull: true,
      defaultValue: "09:00:00",
    },

    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  },
  {
    indexes: [],
    paranoid: true,
    timestamps: true,
  },
);

// // ────────────────────────────────────────────────
// // Every time user adds money to a category
const SavingsAllocation = sequelize.define(
  "savings_allocations",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    amount: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: false,
    },

    previousLocked: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: false,
    },

    notes: {
      type: DataTypes.STRING(200),
      allowNull: true,
    },
  },
  {
    paranoid: true,
    timestamps: true,
  },
);

// // ────────────────────────────────────────────────
// // Releases + Withdrawals + Fees (audit trail)
const SavingsTransaction = sequelize.define(
  "savings_transactions",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    amount: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: false,
    },

    type: {
      type: DataTypes.ENUM,
      values: Object.values(SavingTransactionType),
      allowNull: false,
      defaultValue: SavingTransactionType.ALLOCATION,
    },

    status: {
      type: DataTypes.ENUM,
      values: Object.values(TransactionStatus),
      defaultValue: TransactionStatus.SUCCESS,
    },

    description: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    reference: {
      type: DataTypes.STRING,
      unique: true,
      allowNull: true,
    },

    quotaUsed: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  },
  {
    indexes: [],
    paranoid: true,
    timestamps: true,
  },
);

module.exports = {
  SavingsCategory,
    SavingsAllocation,
  SavingsTransaction,
};
