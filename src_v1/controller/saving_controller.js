// controllers/savings_controller.js

const {
  INTERNAL_SERVER,
  CREATED,
  OK,
  BAD_REQUEST,
  NOT_FOUND,
  FORBIDDEN,
} = require("../enums/http_status_codes");

const {
  SavingsCategory,
  SavingsAllocation,
  SavingsTransaction,
  Users, // if needed for balance checks
  Wallets, // assuming you use Wallets for main balance
} = require("../model/assoication"); // adjust path if needed
const { updateWalletBalance } = require("../model/wallet_db");

const { errorResponse, successResponse } = require("../utils/response_handler");
const { logger } = require("../utils/logger");
const {
  SavingFrequency,
  SavingTransactionType,
  TransactionStatus,
  Countries,
} = require("../enums/eunms_permission");
const sequelize = require("../../config/db"); // for transactions
const {
  perPeriodAmountFromMonthly,
  advanceNextReleaseUntilFuture,
} = require("../utils/savings_helpers");

async function refreshOverdueNextReleasesForCategories(categories) {
  const now = new Date();
  const overdue = categories.filter((c) => new Date(c.nextReleaseAt) <= now);
  if (overdue.length === 0) return categories;
  await Promise.all(
    overdue.map(async (cat) => {
      const next = advanceNextReleaseUntilFuture(cat);
      await cat.update({ nextReleaseAt: next });
    }),
  );
  const ids = categories.map((c) => c.id);
  return SavingsCategory.findAll({
    where: { id: ids },
    order: [["createdAt", "DESC"]],
  });
}

class SavingsController {
  // ────────────────────────────────────────────────
  // CREATE - Create a new savings category / goal
  // POST /savings/categories
  async createCategory(req, res) {
    const userId = req.user.id;
    const {
      name,
      monthlyTarget,
      frequency = SavingFrequency.MONTHLY,
      customDays,
      startDate = new Date(),
      pendingReleaseAmount: pendingRaw,
      releaseTimeOfDay = "09:00:00",
    } = req.body;

    const pendingReleaseAmount =
      pendingRaw === undefined || pendingRaw === null ? 0 : Number(pendingRaw);

    if (!name || !monthlyTarget || monthlyTarget <= 0) {
      return errorResponse(
        res,
        {
          message: "Name and a positive monthly target are required",
        },
        BAD_REQUEST,
      );
    }

    if (!Number.isFinite(pendingReleaseAmount) || pendingReleaseAmount < 0) {
      return errorResponse(
        res,
        { message: "pendingReleaseAmount must be zero or a positive number" },
        BAD_REQUEST,
      );
    }

    if (frequency === SavingFrequency.CUSTOM && !customDays) {
      return errorResponse(
        res,
        { message: "customDays is required for custom frequency" },
        BAD_REQUEST,
      );
    }

    try {
      // Basic frequency validation
      if (!Object.values(SavingFrequency).includes(frequency)) {
        return errorResponse(
          res,
          { message: "Invalid frequency" },
          BAD_REQUEST,
        );
      }

      // Calculate nextReleaseAt (simplified – improve later with moment/dayjs)
      let nextRelease = new Date(startDate);
      if (releaseTimeOfDay) {
        const [hours, minutes] = releaseTimeOfDay.split(":");
        nextRelease.setHours(hours, minutes, 0, 0);
      }

      // Very basic next date calculation (you should use a library like date-fns / luxon)
      switch (frequency) {
        case SavingFrequency.DAILY:
          nextRelease.setDate(nextRelease.getDate() + 1);
          break;
        case SavingFrequency.WEEKLY:
          nextRelease.setDate(nextRelease.getDate() + 7);
          break;
        case SavingFrequency.BI_WEEKLY:
          nextRelease.setDate(nextRelease.getDate() + 14);
          break;
        case SavingFrequency.MONTHLY:
          nextRelease.setMonth(nextRelease.getMonth() + 1);
          break;
        case SavingFrequency.YEARLY:
          nextRelease.setFullYear(nextRelease.getFullYear() + 1);
          break;
        case SavingFrequency.CUSTOM:
          nextRelease.setDate(nextRelease.getDate() + customDays);
          break;
      }

      const monthlyAmount = perPeriodAmountFromMonthly(
        monthlyTarget,
        frequency,
        customDays,
      );

      const category = await SavingsCategory.create({
        name,
        monthlyTarget,
        frequency,
        customDays: frequency === SavingFrequency.CUSTOM ? customDays : null,
        startDate,
        nextReleaseAt: nextRelease,
        releaseTimeOfDay,
        pendingReleaseAmount,
        monthlyAmount,
        userId, // ← important: link to user
      });

      return successResponse(res, { category }, CREATED);
    } catch (error) {
      logger.error(`Error creating savings category: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to create category" },
        INTERNAL_SERVER,
      );
    }
  }

  // ────────────────────────────────────────────────
  // READ - Get all categories for the authenticated user
  // GET /savings/categories
  async getMyCategories(req, res) {
    const userId = req.user.id;

    try {
      let categories = await SavingsCategory.findAll({
        where: { userId, isActive: true },
        order: [["createdAt", "DESC"]],
      });

      categories = await refreshOverdueNextReleasesForCategories(categories);

      return successResponse(res, { categories }, OK);
    } catch (error) {
      logger.error(`Error fetching categories: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to fetch categories" },
        INTERNAL_SERVER,
      );
    }
  }

  // ────────────────────────────────────────────────
  // READ - Get single category
  // GET /savings/categories/:id
  async getCategoryById(req, res) {
    const userId = req.user.id;
    const { id } = req.params;

    try {
      const category = await SavingsCategory.findOne({
        where: { id, userId },
      });

      if (!category) {
        return errorResponse(
          res,
          { message: "Category not found or not yours" },
          NOT_FOUND,
        );
      }

      if (new Date(category.nextReleaseAt) <= new Date()) {
        const next = advanceNextReleaseUntilFuture(category);
        await category.update({ nextReleaseAt: next });
        await category.reload();
      }

      return successResponse(res, { category }, OK);
    } catch (error) {
      logger.error(`Error fetching category ${id}: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to fetch category" },
        INTERNAL_SERVER,
      );
    }
  }

  // ────────────────────────────────────────────────
  // UPDATE - Edit category (name, target, frequency, etc.)
  // PATCH /savings/categories/:id
  async updateCategory(req, res) {
    const userId = req.user.id;
    const { id } = req.params;
    const updates = req.body;

    // Prevent changing critical fields after creation (optional)
    delete updates.userId;
    delete updates.pendingReleaseAmount;
    delete updates.lockedAmount;
    try {
      const category = await SavingsCategory.findOne({ where: { id, userId } });
      if (!category) {
        return errorResponse(res, { message: "Category not found" }, NOT_FOUND);
      }

      // If frequency changes → recalculate nextReleaseAt (simplified)
      if (updates.frequency && updates.frequency !== category.frequency) {
        // You should re-compute nextReleaseAt here (same logic as create)
        // For now we skip detailed recalculation
      }

      const nextTarget =
        updates.monthlyTarget != null
          ? updates.monthlyTarget
          : category.monthlyTarget;
      const nextFreq =
        updates.frequency != null ? updates.frequency : category.frequency;
      const nextCustom =
        updates.customDays != null ? updates.customDays : category.customDays;
      if (
        updates.monthlyTarget != null ||
        updates.frequency != null ||
        updates.customDays != null
      ) {
        updates.monthlyAmount = perPeriodAmountFromMonthly(
          nextTarget,
          nextFreq,
          nextCustom,
        );
      }

      const [updatedCount] = await SavingsCategory.update(updates, {
        where: { id, userId },
      });

      if (updatedCount === 0) {
        return errorResponse(
          res,
          { message: "No changes applied" },
          BAD_REQUEST,
        );
      }

      const updatedCategory = await SavingsCategory.findByPk(id);
      return successResponse(res, { category: updatedCategory }, OK);
    } catch (error) {
      logger.error(`Error updating category ${id}: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to update category" },
        INTERNAL_SERVER,
      );
    }
  }

  // ────────────────────────────────────────────────
  // DELETE - Soft delete / deactivate category
  // DELETE /savings/categories/:id
  async deleteCategory(req, res) {
    const userId = req.user.id;
    const { id } = req.params;

    try {
      const category = await SavingsCategory.findOne({ where: { id, userId } });
      if (!category) {
        return errorResponse(res, { message: "Category not found" }, NOT_FOUND);
      }

      if (category.lockedAmount > 0) {
        return errorResponse(
          res,
          { message: "Cannot delete category with locked funds" },
          BAD_REQUEST,
        );
      }

      await category.update({ isActive: false });
      // or: await category.destroy();  // if you want real soft-delete

      return successResponse(
        res,
        { message: "Category deactivated successfully" },
        OK,
      );
    } catch (error) {
      logger.error(`Error deleting category ${id}: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to delete category" },
        INTERNAL_SERVER,
      );
    }
  }

  // ────────────────────────────────────────────────
  // ACTION - Allocate / Top-up money to a category
  // POST /savings/categories/:id/allocate
  async allocateToCategory(req, res) {
    const userId = req.user.id;
    const { id } = req.params;
    const { amount, notes } = req.body;

    const amountNumEarly = Number(amount);
    if (!amount || amountNumEarly <= 0 || !Number.isFinite(amountNumEarly)) {
      return errorResponse(
        res,
        { message: "Valid amount required" },
        BAD_REQUEST,
      );
    }

    const t = await sequelize.transaction();
    try {
      const category = await SavingsCategory.findOne({
        where: { id, userId },
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!category) {
        await t.rollback();
        return errorResponse(res, { message: "Category not found" }, NOT_FOUND);
      }

      // Assuming Wallets table holds main balance (Nigeria NGN wallet)
      const wallet = await Wallets.findOne({
        where: { userId, currency: Countries.NIGERIA }, // adjust if you use different currency logic
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      const amountNum = amountNumEarly;
      if (!wallet || Number(wallet.balance) < amountNum) {
        await t.rollback();
        return errorResponse(
          res,
          { message: "Insufficient balance" },
          BAD_REQUEST,
        );
      }
      const locked = Number(category.getDataValue("lockedAmount"));
      const pending = Number(category.pendingReleaseAmount || 0);
      const cap = Number(category.monthlyTarget);
      if (locked + pending + amountNum > cap + 1e-6) {
        await t.rollback();
        return errorResponse(
          res,
          {
            message:
              "Allocation exceeds remaining monthly budget for this category",
          },
          BAD_REQUEST,
        );
      }

      // Deduct from main wallet
      await wallet.decrement("balance", { by: amountNum, transaction: t });

      // Add to locked (persisted; matches wallet funds held in this category)
      const previousLocked = locked;
      await category.increment("lockedAmount", {
        by: amountNum,
        transaction: t,
      });

      // Record allocation
      await SavingsAllocation.create(
        {
          savingsCategoryId: id,
          amount: amountNum,
          previousLocked,
          notes,
        },
        { transaction: t },
      );

      // Record transaction
      await SavingsTransaction.create(
        {
          userId,
          savingsCategoryId: id,
          amount: amountNum,
          type: SavingTransactionType.ALLOCATION,
          status: TransactionStatus.SUCCESS,
          description: `Allocated ₦${amountNum} to "${category.name}"`,
          reference: `ALLOC-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        },
        { transaction: t },
      );

      const nextReleaseAt = advanceNextReleaseUntilFuture(category);
      await category.update({ nextReleaseAt }, { transaction: t });

      await t.commit();
      return successResponse(res, { message: "Allocation successful" }, OK);
    } catch (error) {
      await t.rollback();
      logger.error(`Allocation failed: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to allocate funds" },
        INTERNAL_SERVER,
      );
    }
  }

  // ────────────────────────────────────────────────
  // SavingsAllocation CRUD (category-scoped)
  // ────────────────────────────────────────────────

  async listAllocationsForCategory(req, res) {
    const userId = req.user.id;
    const { id: categoryId } = req.params;
    try {
      const category = await SavingsCategory.findOne({
        where: { id: categoryId, userId },
      });
      if (!category) {
        return errorResponse(res, { message: "Category not found" }, NOT_FOUND);
      }
      const allocations = await SavingsAllocation.findAll({
        where: { savingsCategoryId: categoryId },
        order: [["createdAt", "DESC"]],
      });
      return successResponse(res, { allocations }, OK);
    } catch (error) {
      logger.error(`listAllocationsForCategory: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to list allocations" },
        INTERNAL_SERVER,
      );
    }
  }

  async getAllocationForCategory(req, res) {
    const userId = req.user.id;
    const { id: categoryId, allocationId } = req.params;
    try {
      const category = await SavingsCategory.findOne({
        where: { id: categoryId, userId },
      });
      if (!category) {
        return errorResponse(res, { message: "Category not found" }, NOT_FOUND);
      }
      const allocation = await SavingsAllocation.findOne({
        where: { id: allocationId, savingsCategoryId: categoryId },
      });
      if (!allocation) {
        return errorResponse(
          res,
          { message: "Allocation not found" },
          NOT_FOUND,
        );
      }
      return successResponse(res, { allocation }, OK);
    } catch (error) {
      logger.error(`getAllocationForCategory: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to fetch allocation" },
        INTERNAL_SERVER,
      );
    }
  }

  async updateAllocationForCategory(req, res) {
    const userId = req.user.id;
    const { id: categoryId, allocationId } = req.params;
    const { notes } = req.body;
    try {
      const category = await SavingsCategory.findOne({
        where: { id: categoryId, userId },
      });
      if (!category) {
        return errorResponse(res, { message: "Category not found" }, NOT_FOUND);
      }
      const allocation = await SavingsAllocation.findOne({
        where: { id: allocationId, savingsCategoryId: categoryId },
      });
      if (!allocation) {
        return errorResponse(
          res,
          { message: "Allocation not found" },
          NOT_FOUND,
        );
      }
      if (notes !== undefined) {
        await allocation.update({ notes });
      }
      await allocation.reload();
      return successResponse(res, { allocation }, OK);
    } catch (error) {
      logger.error(`updateAllocationForCategory: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to update allocation" },
        INTERNAL_SERVER,
      );
    }
  }

  async deleteAllocationForCategory(req, res) {
    const userId = req.user.id;
    const { id: categoryId, allocationId } = req.params;
    try {
      const category = await SavingsCategory.findOne({
        where: { id: categoryId, userId },
      });
      if (!category) {
        return errorResponse(res, { message: "Category not found" }, NOT_FOUND);
      }
      const allocation = await SavingsAllocation.findOne({
        where: { id: allocationId, savingsCategoryId: categoryId },
      });
      if (!allocation) {
        return errorResponse(
          res,
          { message: "Allocation not found" },
          NOT_FOUND,
        );
      }
      await allocation.destroy();
      return successResponse(
        res,
        { message: "Allocation deleted successfully" },
        OK,
      );
    } catch (error) {
      logger.error(`deleteAllocationForCategory: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to delete allocation" },
        INTERNAL_SERVER,
      );
    }
  }

  // ────────────────────────────────────────────────
  // SavingsTransaction CRUD
  // ────────────────────────────────────────────────

  async listTransactionsForCategory(req, res) {
    const userId = req.user.id;
    const { id: categoryId } = req.params;
    try {
      const category = await SavingsCategory.findOne({
        where: { id: categoryId, userId },
      });
      if (!category) {
        return errorResponse(res, { message: "Category not found" }, NOT_FOUND);
      }
      const transactions = await SavingsTransaction.findAll({
        where: { userId, savingsCategoryId: categoryId },
        order: [["createdAt", "DESC"]],
      });
      return successResponse(res, { transactions }, OK);
    } catch (error) {
      logger.error(`listTransactionsForCategory: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to list transactions" },
        INTERNAL_SERVER,
      );
    }
  }

  async getTransactionForCategory(req, res) {
    const userId = req.user.id;
    const { id: categoryId, transactionId } = req.params;
    try {
      const category = await SavingsCategory.findOne({
        where: { id: categoryId, userId },
      });
      if (!category) {
        return errorResponse(res, { message: "Category not found" }, NOT_FOUND);
      }
      const row = await SavingsTransaction.findOne({
        where: {
          id: transactionId,
          userId,
          savingsCategoryId: categoryId,
        },
      });
      if (!row) {
        return errorResponse(
          res,
          { message: "Transaction not found" },
          NOT_FOUND,
        );
      }
      return successResponse(res, { transaction: row }, OK);
    } catch (error) {
      logger.error(`getTransactionForCategory: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to fetch transaction" },
        INTERNAL_SERVER,
      );
    }
  }

  async createSavingsTransactionForCategory(req, res) {
    const userId = req.user.id;
    const { id: categoryId } = req.params;
    const {
      amount,
      type,
      status = TransactionStatus.SUCCESS,
      description,
      reference,
      quotaUsed = 0,
    } = req.body;

    const amountNum = Number(amount);
    if (!amount || !Number.isFinite(amountNum) || amountNum <= 0) {
      return errorResponse(
        res,
        { message: "Valid amount and type are required" },
        BAD_REQUEST,
      );
    }
    if (!type || !Object.values(SavingTransactionType).includes(type)) {
      return errorResponse(
        res,
        { message: "Invalid transaction type" },
        BAD_REQUEST,
      );
    }
    if (!Object.values(TransactionStatus).includes(status)) {
      return errorResponse(res, { message: "Invalid status" }, BAD_REQUEST);
    }

    try {
      const category = await SavingsCategory.findOne({
        where: { id: categoryId, userId },
      });
      if (!category) {
        return errorResponse(res, { message: "Category not found" }, NOT_FOUND);
      }

      const ref =
        reference ||
        `TX-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

      const row = await SavingsTransaction.create({
        userId,
        savingsCategoryId: categoryId,
        amount: amountNum,
        type,
        status,
        description: description ?? null,
        reference: ref,
        quotaUsed: Number(quotaUsed) || 0,
      });

      return successResponse(res, { transaction: row }, CREATED);
    } catch (error) {
      logger.error(`createSavingsTransactionForCategory: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to create transaction" },
        INTERNAL_SERVER,
      );
    }
  }

  async listMySavingsTransactions(req, res) {
    const userId = req.user.id;
    const { categoryId } = req.query;
    try {
      const where = { userId };
      if (categoryId) {
        const cat = await SavingsCategory.findOne({
          where: { id: categoryId, userId },
        });
        if (!cat) {
          return errorResponse(
            res,
            { message: "Category not found" },
            NOT_FOUND,
          );
        }
        where.savingsCategoryId = categoryId;
      }
      const transactions = await SavingsTransaction.findAll({
        where,
        order: [["createdAt", "DESC"]],
      });
      return successResponse(res, { transactions }, OK);
    } catch (error) {
      logger.error(`listMySavingsTransactions: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to list transactions" },
        INTERNAL_SERVER,
      );
    }
  }

  async getSavingsTransactionById(req, res) {
    const userId = req.user.id;
    const { transactionId } = req.params;
    try {
      const row = await SavingsTransaction.findOne({
        where: { id: transactionId, userId },
      });
      if (!row) {
        return errorResponse(
          res,
          { message: "Transaction not found" },
          NOT_FOUND,
        );
      }
      return successResponse(res, { transaction: row }, OK);
    } catch (error) {
      logger.error(`getSavingsTransactionById: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to fetch transaction" },
        INTERNAL_SERVER,
      );
    }
  }

  async updateSavingsTransaction(req, res) {
    const userId = req.user.id;
    const { transactionId } = req.params;
    const body = req.body || {};
    const patch = {};
    for (const key of [
      "amount",
      "description",
      "status",
      "type",
      "reference",
      "quotaUsed",
    ]) {
      if (body[key] !== undefined) patch[key] = body[key];
    }
    try {
      const row = await SavingsTransaction.findOne({
        where: { id: transactionId, userId },
      });
      if (!row) {
        return errorResponse(
          res,
          { message: "Transaction not found" },
          NOT_FOUND,
        );
      }
      if (Object.keys(patch).length === 0) {
        return errorResponse(
          res,
          { message: "No allowed fields to update" },
          BAD_REQUEST,
        );
      }
      if (
        patch.status != null &&
        !Object.values(TransactionStatus).includes(patch.status)
      ) {
        return errorResponse(res, { message: "Invalid status" }, BAD_REQUEST);
      }
      if (
        patch.type != null &&
        !Object.values(SavingTransactionType).includes(patch.type)
      ) {
        return errorResponse(res, { message: "Invalid type" }, BAD_REQUEST);
      }
      if (patch.amount != null) {
        const n = Number(patch.amount);
        if (!Number.isFinite(n) || n <= 0) {
          return errorResponse(res, { message: "Invalid amount" }, BAD_REQUEST);
        }
        patch.amount = n;
      }
      if (patch.quotaUsed != null) {
        patch.quotaUsed = Number(patch.quotaUsed) || 0;
      }
      await row.update(patch);
      await row.reload();
      return successResponse(res, { transaction: row }, OK);
    } catch (error) {
      logger.error(`updateSavingsTransaction: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to update transaction" },
        INTERNAL_SERVER,
      );
    }
  }

  async deleteSavingsTransaction(req, res) {
    const userId = req.user.id;
    const { transactionId } = req.params;
    try {
      const row = await SavingsTransaction.findOne({
        where: { id: transactionId, userId },
      });
      if (!row) {
        return errorResponse(
          res,
          { message: "Transaction not found" },
          NOT_FOUND,
        );
      }
      await row.destroy();
      return successResponse(
        res,
        { message: "Transaction deleted successfully" },
        OK,
      );
    } catch (error) {
      logger.error(`deleteSavingsTransaction: ${error}`);
      return errorResponse(
        res,
        { message: "Failed to delete transaction" },
        INTERNAL_SERVER,
      );
    }
  }
}

module.exports = {
  savingsController: new SavingsController(),
};
