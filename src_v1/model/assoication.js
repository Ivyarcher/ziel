const {
  Users,
  UserEmailOtp,
  UserBounsCredits,
  UserSettings,
} = require("./user_db");
const { BonusCredits } = require("./bouns_db_setting");
const { Wallets, TransactionHistory } = require("./wallet_db");
const {
  SavingsCategory,
  SavingsTransaction,
  SavingsAllocation,
} = require("./savings_db");
Users.hasMany(TransactionHistory, {
  foreignKey: "userId",
});
TransactionHistory.belongsTo(Users, {
  foreignKey: "userId",
});
Users.hasMany(Wallets, {
  foreignKey: "userId",
});

Wallets.belongsTo(Users, {
  foreignKey: "userId",
});
Users.hasMany(UserBounsCredits, {
  foreignKey: "userBonusCreditId", // ← rename this field to userId !!!
  as: "receivedBonusCredits",
});

UserBounsCredits.belongsTo(Users, {
  foreignKey: "userBonusCreditId",
  as: "recipient", // or "user"
});

Users.hasMany(UserBounsCredits, {
  foreignKey: "userId", // the referrer
  as: "givenBonusCredits",
});

UserBounsCredits.belongsTo(Users, {
  foreignKey: "userId",
  as: "referrer",
});
Users.hasOne(UserSettings, {
  foreignKey: "userId", // the referrer
});

UserSettings.belongsTo(Users, {
  foreignKey: "userId",
});

Users.hasMany(SavingsCategory, {
  foreignKey: "userId",
});
SavingsCategory.belongsTo(Users, {
  foreignKey: "userId",
});

Users.hasMany(SavingsTransaction, {
  foreignKey: "userId",
});
SavingsTransaction.belongsTo(Users, {
  foreignKey: "userId",
});
SavingsCategory.hasMany(SavingsAllocation, {
  foreignKey: "savingsCategoryId",
});
SavingsAllocation.belongsTo(SavingsCategory, {
  foreignKey: "savingsCategoryId",
});

SavingsCategory.hasMany(SavingsTransaction, {
  foreignKey: "savingsCategoryId",
});
SavingsTransaction.belongsTo(SavingsCategory, {
  foreignKey: "savingsCategoryId",
});

module.exports = {
  Users,
  UserEmailOtp,
  UserBounsCredits,
  UserSettings,
  TransactionHistory,
  BonusCredits,
  Wallets,
  SavingsCategory,
  SavingsTransaction,
  SavingsAllocation,
};
