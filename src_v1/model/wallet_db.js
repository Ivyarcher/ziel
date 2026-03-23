const { DataTypes } = require("sequelize");
const sequelize = require("../../config/db");
const {
  TransactionType,
  Status,
  Countries,
  TransactionStatus,
  TransactionSource,
} = require("../enums/eunms_permission");
const {logger} = require("../utils/logger");

const Wallets = sequelize.define(
  "wallets",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    balance: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM,
      values: Object.values(Status),
      defaultValue: Status.ACTIVE,
    },
    defaultAccount: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },

    currency: {
      type: DataTypes.ENUM,
      values: Object.values(Countries),
      defaultValue: Countries.NIGERIA,
    },
  },
  {
    indexes: [],
    paranoid: true, // Enables soft deletes
    timestamps: true, // Ensures createdAt and updatedAt are added
  },
);

const TransactionHistory = sequelize.define(
  "transaction_history",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    amount: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM,
      values: Object.values(TransactionStatus),
      allowNull: false,
    },
    source: {
      type: DataTypes.ENUM,
      values: Object.values(TransactionSource),
      allowNull: false,
    },
    narration: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    transactionFee: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    netAmount: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    type: {
      type: DataTypes.ENUM,
      values: Object.values(TransactionType),
      allowNull: false,
    },
    currency: {
      type: DataTypes.ENUM,
      values: Object.values(Countries),
      allowNull: false,
    },
  },
  {
    indexes: [],
    paranoid: true, // Enables soft deletes
    timestamps: true, // Ensures createdAt and updatedAt are added
  },
);

const updateWalletBalance = async ({
  userId,
  currency,
  amount,
  type,
  source,
  narration = null,
  reference = null,
  transactionFee,
  netAmount,
}) => {
  // Use a transaction so that if anything fails, we roll back
  const t = await sequelize.transaction();

  try {
    // 1. Find the specific wallet
    const wallet = await Wallets.findOne({
      where: { userId, currency },
      transaction: t,
      lock: t.LOCK.UPDATE, // Prevents other processes from reading/writing until we finish
    });

    if (!wallet) {
      throw new Error(`Wallet not found for user in ${currency}`);
    }

    // 2. Handle Debit vs Credit
    if (type === TransactionType.DEBIT) {
      if (wallet.balance < amount) {
        throw new Error("Insufficient funds");
      }
      await wallet.decrement("balance", { by: amount, transaction: t });
    } else if (type === TransactionType.CREDIT) {
      await wallet.increment("balance", { by: amount, transaction: t });
    } else if (type === TransactionType.TICKET) {
      if (wallet.balance < amount) {
        throw new Error("Insufficient funds");
      }
      await wallet.decrement("balance", { by: amount, transaction: t });
    }

    // 3. Create history record
    const history = await TransactionHistory.create(
      {
        userId,
        amount,
        currency,
        type,
        status: TransactionStatus.COMPLETED, // or PENDING if async payment
        source,
        transactionFee,
        netAmount,
        narration,
        reference,
      },
      { transaction: t },
    );

    // 3. Commit the changes
    await t.commit();

    // Reload the wallet data to return the fresh balance
    await wallet.reload();
    return {
      wallet,
      history,
    };
  } catch (error) {
    await t.rollback();
    throw error;
  }
};

module.exports = { Wallets, updateWalletBalance, TransactionHistory };
