const UserRole = Object.freeze({
  ADMIN: "admin",
  EDITOR: "editor",
  GUEST: "guest",
  USER: "user",
});
const Countries = Object.freeze({
  USA: "USA",
  CANADA: "Canada",
  UK: "UK",
  AUSTRALIA: "Australia",
  INDIA: "India",
  NIGERIA: "Nigeria",
  GHANA: "Ghana",
});
const Status = Object.freeze({
  ACTIVE: "active",
  INACTIVE: "inactive",
  SUSPENDED: "suspended",
});


// Game type/mode:
// - SINGLE_UNIQUE: users can pick exactly one number; each number can be taken only once per game
// - COMBO_SHARED: users can pick multiple numbers as a combination; different users can pick the same combination

const TransactionStatus = Object.freeze({
  PENDING: "pending",
  SUCCESS: "success",
  FAILED: "failed",
  CANCELLED: "cancelled",
  REFUNDED: "refunded",
  RELEASED: "released",
  WITHDRAWN: "withdrawn",
  FEE: "fee",
  REFUND: "refund",
});
const SavingFrequency = Object.freeze({
  DAILY: "daily",
  WEEKLY: "weekly",
  BI_WEEKLY: "bi-weekly",
  MONTHLY: "monthly",
  YEARLY: "yearly",
  CUSTOM: "custom",
});
const TransactionSource = Object.freeze({
  WEB: "Web",
  MOBILE: "Mobile",
  BANK_TRANSFER: "Bank Transfer",
  CARD: "Card",
});
const TransactionType = Object.freeze({
  DEBIT: "debit",
  TICKET: "ticket",
  CREDIT: "credit",
  BONUS: "bonus",
});
const SavingTransactionType = Object.freeze({
  ALLOCATION: "allocation",
  RELEASE: "release",
  WITHDRAWAL: "withdrawal",
  FEE: "fee",
  REFUND: "refund",
});

const Permissions = Object.freeze({
  USER: {
    CREATE: "user.create",
    READ: "user.read",
    UPDATE: "user.update",
    DELETE: "user.delete",
  },
  REPORT: {
    VIEW: "report.view",
    DOWNLOAD: "report.download",
  },
  SETTINGS: {
    EDIT: "settings.edit",
  },
});

module.exports = {
  UserRole,
  Permissions,
  Status,
  Countries,
  TransactionType,
  TransactionStatus,
  TransactionSource,
  SavingFrequency,
  SavingTransactionType,
};
