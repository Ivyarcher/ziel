const {
  Wallets,
  TransactionHistory,
  updateWalletBalance,
} = require("../model/wallet_db");
const {
  Users,

} = require("../model/assoication");
const {
  INTERNAL_SERVER,
  CREATED,
  OK,
  BAD_REQUEST,
} = require("../enums/http_status_codes");
const { errorResponse, successResponse } = require("../utils/response_handler");
const { logger } = require("../utils/logger");
const { USERINCLUDEATTRIBUTE, EXCLUDESUSER } = require("./auth_controller");
const {
  TransactionType,
  Countries,
  TransactionSource,
} = require("../enums/eunms_permission");

class WalletController {
  async getCurrentUserWallet(req, res) {
    const userId = req.user.id;
    const WALLETUSERINCLUDEATTRIBUTE = [
      {
        model: Users,
        include: USERINCLUDEATTRIBUTE,
        attributes: { exclude: EXCLUDESUSER },
      },
    ];

    try {
      const [wallet, transactionHistory] = await Promise.all([
        Wallets.findAll({
          where: { userId },
          include: WALLETUSERINCLUDEATTRIBUTE,
        }),
        TransactionHistory.findAll({
          where: { userId },
          //   include: WALLETUSERINCLUDEATTRIBUTE,
        }),
      ]);

      return successResponse(res, { wallet, transactionHistory }, OK);
    } catch (error) {
      return errorResponse(
        res,
        { message: `Error fetching wallet data: ${error}` },
        INTERNAL_SERVER,
      );
    }
  }

  async getCurrentUserTransactions(req, res) {
    const userId = req.user.id;

    try {
      const transactionType = TransactionType;
      const transactionHistory = await TransactionHistory.findAll({
        where: { userId },
        //   include: WALLETUSERINCLUDEATTRIBUTE,
      });

      return successResponse(res, { transactionType, transactionHistory }, OK);
    } catch (error) {
      return errorResponse(
        res,
        { message: `Error fetching transactions history data: ${error}` },
        INTERNAL_SERVER,
      );
    }
  }
  async paymentWebhook(req, res) {
    // const userId = req.user.id;
    const event = req.body.event;
    const data = req.body.data || {};

    try {
      if (event === "charge.success") {
        const transactionRef = data.reference;
        const amountInNaira = data.amount / 100; // Convert kobo → Naira
        const feesInNaira = data.fees ? data.fees / 100 : 0;
        const netAmount = amountInNaira - feesInNaira;
        const isRecurring = data.metadata?.custom_filters?.recurring === "true";
        const user = await Users.findOne({
          where: { email: data.customer.email },
        });

        updateWalletBalance({
          userId: user.id,
          currency: data.currency == "NGN" ? Countries.NIGERIA : Countries.USA,
          amount: netAmount,
          netAmount: amountInNaira,
          type: TransactionType.CREDIT,
          source: TransactionSource.MOBILE,
          narration: "You funded your wallet",
          reference: transactionRef,
          transactionFee: feesInNaira,
        });
      }

      return successResponse(res, "", OK);
    } catch (error) {
      return errorResponse(
        res,
        { message: `Error fetching transactions history data: ${error}` },
        INTERNAL_SERVER,
      );
    }
  }
}

// updateWalletBalance({
//     userId: "SPIN72126",
//     currency: "USA",
//     amount: 10,
//     type: "debit",
//     source: "card",
//     narration: "Test debit",
//     reference: "TEST123",
//   })

module.exports = {
  walletController: new WalletController(), // ← main thing people usually want
};
