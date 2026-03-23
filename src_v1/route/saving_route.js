// routes/savings_routes.js

const express = require("express");
const { savingsController } = require("../controller/saving_controller");
const { verifyToken } = require("../middleware/jwt_validator");
const { Status } = require("../enums/eunms_permission");

const routerSavings = express.Router();

// ────────────────────────────────────────────────
// Savings Categories CRUD
// ────────────────────────────────────────────────

// Create a new savings category / goal
routerSavings.post(
  "/categories",
  verifyToken([Status.ACTIVE, Status.INACTIVE]),
  savingsController.createCategory,
);

// Get all my active savings categories
routerSavings.get(
  "/categories",
  verifyToken([Status.ACTIVE, Status.INACTIVE]),
  savingsController.getMyCategories,
);

// Get a single category by ID
routerSavings.get(
  "/categories/:id",
  verifyToken([Status.ACTIVE, Status.INACTIVE]),
  savingsController.getCategoryById,
);

// Update a savings category
routerSavings.patch(
  "/categories/:id",
  verifyToken([Status.ACTIVE]),
  savingsController.updateCategory,
);

// Delete / deactivate a savings category
routerSavings.delete(
  "/categories/:id",
  verifyToken([Status.ACTIVE]),
  savingsController.deleteCategory,
);

// ────────────────────────────────────────────────
// Actions on a category
// ────────────────────────────────────────────────

// Allocate / Top-up money to a specific category
routerSavings.post(
  "/categories/:id/allocate",
  verifyToken([Status.ACTIVE, Status.INACTIVE]),
  savingsController.allocateToCategory,
);

// Create allocation (same behaviour as /allocate — wallet debit + lockedAmount)
routerSavings.post(
  "/categories/:id/allocations",
  verifyToken([Status.ACTIVE, Status.INACTIVE]),
  savingsController.allocateToCategory,
);

// SavingsAllocation CRUD (per category)
routerSavings.get(
  "/categories/:id/allocations",
  verifyToken([Status.ACTIVE, Status.INACTIVE]),
  savingsController.listAllocationsForCategory,
);
routerSavings.get(
  "/categories/:id/allocations/:allocationId",
  verifyToken([Status.ACTIVE, Status.INACTIVE]),
  savingsController.getAllocationForCategory,
);
routerSavings.patch(
  "/categories/:id/allocations/:allocationId",
  verifyToken([Status.ACTIVE]),
  savingsController.updateAllocationForCategory,
);
routerSavings.delete(
  "/categories/:id/allocations/:allocationId",
  verifyToken([Status.ACTIVE]),
  savingsController.deleteAllocationForCategory,
);

// SavingsTransaction — global list / by id
routerSavings.get(
  "/transactions",
  verifyToken([Status.ACTIVE, Status.INACTIVE]),
  savingsController.listMySavingsTransactions,
);
routerSavings.get(
  "/transactions/:transactionId",
  verifyToken([Status.ACTIVE, Status.INACTIVE]),
  savingsController.getSavingsTransactionById,
);
routerSavings.patch(
  "/transactions/:transactionId",
  verifyToken([Status.ACTIVE]),
  savingsController.updateSavingsTransaction,
);
routerSavings.delete(
  "/transactions/:transactionId",
  verifyToken([Status.ACTIVE]),
  savingsController.deleteSavingsTransaction,
);

// SavingsTransaction — scoped to category
routerSavings.get(
  "/categories/:id/transactions",
  verifyToken([Status.ACTIVE, Status.INACTIVE]),
  savingsController.listTransactionsForCategory,
);
routerSavings.get(
  "/categories/:id/transactions/:transactionId",
  verifyToken([Status.ACTIVE, Status.INACTIVE]),
  savingsController.getTransactionForCategory,
);
routerSavings.post(
  "/categories/:id/transactions",
  verifyToken([Status.ACTIVE]),
  savingsController.createSavingsTransactionForCategory,
);

module.exports = routerSavings;
