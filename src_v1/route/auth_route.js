const express = require("express");
const { authController } = require("../controller/auth_controller");
const { verifyToken } = require("../middleware/jwt_validator");
const { Status } = require("../enums/eunms_permission");

const routerAuth = express.Router();

routerAuth.post("/send-otp", authController.sendOtpForSignUp);
routerAuth.post("/send-otp-forgetpassword", authController.sendOtp);
routerAuth.post("/otp-verification", authController.verifyOtp);
routerAuth.post("/change-password", authController.updateUserPassword);

routerAuth.get(
  "/user",
  verifyToken([Status.ACTIVE, Status.INACTIVE]),
  authController.getCurrentUser,
);
// routerAuth.get(
//   "/user",
//   verifyToken([Status.ACTIVE]),
//   authController.getCurrentUser,
// );
routerAuth.post(
  "/enable2FA",
  verifyToken([Status.ACTIVE]),
  authController.enable2FA,
);
routerAuth.post(
  "/disable2FA",
  verifyToken([Status.ACTIVE]),
  authController.disable2FA,
);
routerAuth.post(
  "/verify2FA",
  verifyToken([Status.ACTIVE]),
  authController.verify2FA,
);

routerAuth.patch(
  "/user",
  verifyToken([Status.ACTIVE, Status.INACTIVE]),
  authController.updateCurrentUser,
);
routerAuth.get(
  "/users",
  verifyToken([Status.ACTIVE]),
  authController.getAllUser,
);
routerAuth.patch(
  "/users/:id",
  verifyToken([Status.ACTIVE]),
  authController.updateUserById,
);
routerAuth.get(
  "/users/:id",
  verifyToken([Status.ACTIVE]),
  authController.getUserById,
);
routerAuth.post("/signup", authController.signup);
routerAuth.post("/login", authController.loginUser);

module.exports = routerAuth;
