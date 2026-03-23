const {
  INTERNAL_SERVER,
  CREATED,
  OK,
  BAD_REQUEST,
} = require("../enums/http_status_codes");
const {
  Users,
  UserEmailOtp,
  UserBounsCredits,
  UserSettings,
  BonusCredits,
  Wallets,
} = require("../model/assoication");
const { errorResponse, successResponse } = require("../utils/response_handler");
const { logger } = require("../utils/logger");
const { createEmailService } = require("../service/email_service");


const { UserSettingsService } = require("../service/user_settings");
const { Countries } = require("../enums/eunms_permission");
const ejs = require("ejs");
const path = require("path");
const argon2 = require("argon2");
const { generateToken, generateOtp } = require("../utils/helpers");
const { OAuth2Client } = require("google-auth-library");
const crypto = require("crypto"); // for state
const emailService = createEmailService();



const SIGNUP_BONUS_REASON = "Signup Bonus";
const EXCLUDESUSER = ["password", "googleId"];
const EXCLUDESUSERSETTING = [
  "email_notification_key",
  "sms_notification_phonenumber",
  "push_notification_key",
  "two_factor_secret_key",
];

const USERINCLUDEATTRIBUTE = [
  {
    model: UserBounsCredits,
    as: "givenBonusCredits", // ← important!
    include: [
      {
        model: Users,
        as: "recipient", // only if you need who referred
        attributes: { exclude: EXCLUDESUSER },
      },
    ],
  },
  {
    model: UserSettings,
    attributes: { exclude: EXCLUDESUSERSETTING },
  },
  {
    model: Wallets,
  }
  
];
async function loginObject(user, res) {
  // let user2FAEnabled = await UserSettingsService.is2FAEnabled(user.id);

  const token = generateToken(user);
  return successResponse(
    res,
    {
      token,
      // is2FAEnabled: user2FAEnabled ? true : false,
      role: user.role,
      message: "Login successful",
    },
    OK,
  );
}
class AuthController {
  // googleCallback handler (GET /auth/google/callback)

 

  async sendOtpForSignUp(req, res) {
    const { email } = req.body;
    // 1. Basic input validation
    if (
      !email ||
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return errorResponse(
        res,
        { message: "Valid email address is required" },
        BAD_REQUEST,
      );
    }
    try {
      const existingUser = await Users.findOne({ where: { email } });
      if (existingUser) {
        // You can decide: allow re-verification, or return different message
        return errorResponse(
          res,
          { message: "Something went wrong" },
          BAD_REQUEST,
        );
      }
      const otp = generateOtp();
      const templatePath = path.join(
        __dirname,
        "../../smtp_mail/otp_signup_mail.html",
      );
      const htmlContent = await ejs.renderFile(templatePath, {
        generateOtp: otp,
      });
      
      emailService
        .send({
          email,
          title: "Ziel - Verify Your Email",
          html: htmlContent,
        })
        .catch((err) => {
          // Optionally notify yourself/Slack – but don't fail the request
        });
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      await UserEmailOtp.upsert(
        {
          email,
          otp,
          expiresAt,
        },
        {
          // On conflict, update these fields
          conflictFields: ["email"],
        },
      );

      return successResponse(res, { message: "OTP sent successfully" }, OK);
    } catch (error) {
      return errorResponse(
        res,
        { message: `Error  + ${error}` },
        INTERNAL_SERVER,
      );
    }
  }

  async sendOtp(req, res) {
    const { email } = req.body;
    // 1. Basic input validation
    if (
      !email ||
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return errorResponse(
        res,
        { message: "Valid email address is required" },
        BAD_REQUEST,
      );
    }
    try {
      const otp = generateOtp();
      const templatePath = path.join(
        __dirname,
        "../../smtp_mail/otp_sending_forgetpassword.html",
      );
      const htmlContent = await ejs.renderFile(templatePath, {
        generateOtp: otp,
      });
      emailService
        .send({
          email,
          title: "SPIN - OTP",
          html: htmlContent,
        })
        .catch((err) => {
          // Optionally notify yourself/Slack – but don't fail the request
        });
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      await UserEmailOtp.upsert(
        {
          email,
          otp,
          expiresAt,
        },
        {
          // On conflict, update these fields
          conflictFields: ["email"],
        },
      );

      return successResponse(res, { message: "OTP sent successfully" }, OK);
    } catch (error) {
      return errorResponse(
        res,
        { message: `Error + ${error}` },
        INTERNAL_SERVER,
      );
    }
  }

  async signup(req, res) {
    const { email, name, password, country, bonus_id } = req.body;
    if (!email || !name || !password) {
      return errorResponse(
        res,
        { message: "Email, OTP, name, and password are required" },
        BAD_REQUEST,
      );
    }
    try {
      const userExists = await Users.findOne({ where: { email } });
      if (userExists) {
        // if (userExists.googleId) {
        //   return errorResponse(
        //     res,
        //     {
        //       message:
        //         "This email is linked to a Google account. Please sign in with Google.",
        //     },
        //     BAD_REQUEST,
        //   );
        // }
        return errorResponse(
          res,
          { message: "User with this email already exists" },
          BAD_REQUEST,
        );
      }

      const newUser = await Users.create({
        name,
        email,
        password,
      });
     

     Wallets.findOrCreate({
        where: {
          userId: newUser.id,
          currency: Countries.NIGERIA,
        },
        defaults: {
          balance: 0,
          defaultAccount: true,
        },
      });
       Wallets.findOrCreate({
        where: {
          userId: newUser.id,
          currency: Countries.USA,
        },
        defaults: {
          balance: 0,
        },
      });

      return loginObject(newUser, res);
    } catch (error) {
      return errorResponse(
        res,
        { message: `${error}` },
        INTERNAL_SERVER,
      );
    }
  }

  async verifyOtp(req, res) {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return errorResponse(
        res,
        { message: "Email and OTP are required" },
        BAD_REQUEST,
      );
    }
    try {
      const userEmail = await UserEmailOtp.findOne({
        where: {
          email,
        },
      });
      if (!userEmail) {
        return errorResponse(
          res,
          { message: "Invalid email or OTP" },
          BAD_REQUEST,
        );
      }

      if (userEmail.expiresAt < new Date()) {
        return errorResponse(res, { message: "OTP has expired" }, BAD_REQUEST);
      }
      if (userEmail.otp !== otp) {
        return errorResponse(
          res,
          { message: "Invalid email or OTP" },
          BAD_REQUEST,
        );
      }
      userEmail.destroy({ force: true });

      return successResponse(
        res,
        {
          message: "OTP verified successfully",
        },
        OK,
      );
    } catch (error) {
      return errorResponse(
        res,
        { message: `Error  + ${error}` },
        INTERNAL_SERVER,
      );
    }
  }

  async loginUser(req, res) {
    const { email, password } = req.body;
    if (!email || !password) {
      return errorResponse(
        res,
        { message: "Email and password are required" },
        BAD_REQUEST,
      );
    }
    try {
      const user = await Users.findOne({ where: { email } });
      if (!user) {
        return errorResponse(
          res,
          { message: "Invalid email or password" },
          BAD_REQUEST,
        );
      }
      if (user.googleId) {
        return errorResponse(
          res,
          {
            message:
              "This email is linked to a Google account. Please sign in with Google.",
          },
          BAD_REQUEST,
        );
      }
      const isPasswordValid = await argon2.verify(user.password, password);
      if (!isPasswordValid) {
        return errorResponse(
          res,
          { message: "Invalid email or password" },
          BAD_REQUEST,
        );
      }

      return loginObject(user, res);
    } catch (error) {
      return errorResponse(
        res,
        { message: `Error + ${error}` },
        INTERNAL_SERVER,
      );
    }
  }

  async getCurrentUser(req, res) {
    const userId = req.user.id;
    try {
      const user = await Users.findByPk(userId, {
        attributes: { exclude: EXCLUDESUSER },
        include: USERINCLUDEATTRIBUTE,
      });
      if (!user) {
        return errorResponse(res, { message: "User not found" }, NOT_FOUND);
      }
      let boundPrice = 0;
      let boundCurrency = Countries.USA;
      const bonus = await BonusCredits.findOne({
        where: { country: Countries.USA },
        // Optional: lock: true  if you're in a transaction
      });
      if (bonus) {
        boundPrice = bonus.credits;
        boundCurrency = bonus.country;
      }
      let totalCredits = 0;
      if (user.givenBonusCredits && user.givenBonusCredits.length > 0) {
        user.givenBonusCredits.forEach((element) => {
          totalCredits += element.credits;
        });
      }
      const userData = user.toJSON();
      userData.totalCredits = totalCredits;
      userData.boundDetails = { boundPrice, boundCurrency };

      return successResponse(res, userData, OK);
    } catch (error) {
      return errorResponse(
        res,
        { message: `Error fetching user data: ${error}` },
        INTERNAL_SERVER,
      );
    }
  }

  async getAllUser(req, res) {
    try {
      const users = await Users.findAll({
        attributes: { exclude: EXCLUDESUSER },
        include: USERINCLUDEATTRIBUTE,
      });
      if (!users || users.length === 0) {
        return errorResponse(res, { message: "No users found" }, NOT_FOUND);
      }
      return successResponse(res, users, OK);
    } catch (error) {
      return errorResponse(
        res,
        { message: `Error fetching user data: ${error}` },
        INTERNAL_SERVER,
      );
    }
  }
  async getUserById(req, res) {
    const userId = req.params.id;
    try {
      const user = await Users.findByPk(userId, {
        attributes: { exclude: EXCLUDESUSER },
        include: USERINCLUDEATTRIBUTE,
      });
      if (!user) {
        return errorResponse(res, { message: "User not found" }, NOT_FOUND);
      }
      return successResponse(res, user, OK);
    } catch (error) {
      return errorResponse(
        res,
        { message: `Error fetching user data: ${error}` },
        INTERNAL_SERVER,
      );
    }
  }

  async updateCurrentUser(req, res) {
    const userId = req.user.id;
    const updates = req.body;

    try {
      const user = await Users.findByPk(userId);
      delete updates.password;
      delete updates.email;
      if (!user) {
        return errorResponse(res, { message: "User not found" }, NOT_FOUND);
      }
      if (Object.keys(updates).length === 0) {
        return errorResponse(res, "No fields to update", NOT_FOUND);
      }
      const [updated] = await Users.update(updates, {
        where: {
          id: userId,
        },
      });

      // Update user logic here
      if (updated) {
        return successResponse(
          res,
          { message: "User updated successfully" },
          OK,
        );
      }
    } catch (error) {
      return errorResponse(
        res,
        { message: `Error fetching user data: ${error}` },
        INTERNAL_SERVER,
      );
    }
  }

  async updateUserPassword(req, res) {
    const { password, email } = req.body;

    if (!email || !password) {
      return errorResponse(
        res,
        { message: "Email and password are required" },
        BAD_REQUEST,
      );
    }

    try {
      const user = await Users.findOne({
        where: {
          email,
        },
      });
      if (!user) {
        return errorResponse(res, { message: "User not found" }, NOT_FOUND);
      }
      let hashedPassword = await argon2.hash(password);
      const [updated] = await Users.update(
        { password: hashedPassword },
        {
          where: {
            email,
          },
        },
      );

      // Update user logic here
      if (updated) {
        return successResponse(
          res,
          { message: "User password changed successfully" },
          OK,
        );
      }
    } catch (error) {
      return errorResponse(
        res,
        { message: `Error fetching user data: ${error}` },
        INTERNAL_SERVER,
      );
    }
  }
  async updateUserById(req, res) {
    const userId = req.params.id;
    const updates = req.body;

    try {
      const user = await Users.findByPk(userId);
      delete updates.password;
      delete updates.email;
      if (!user) {
        return errorResponse(res, { message: "User not found" }, NOT_FOUND);
      }
      if (Object.keys(updates).length === 0) {
        return errorResponse(res, "No fields to update", NOT_FOUND);
      }
      const [updated] = await Users.update(updates, {
        where: {
          id: userId,
        },
      });

      // Update user logic here
      if (updated) {
        return successResponse(
          res,
          { message: "User updated successfully" },
          OK,
        );
      }
    } catch (error) {
      return errorResponse(
        res,
        { message: `Error fetching user data: ${error}` },
        INTERNAL_SERVER,
      );
    }
  }

  async enable2FA(req, res) {
    const userId = req.user.id;
    try {
      const user = await Users.findByPk(userId);
      if (!user) {
        return errorResponse(res, { message: "User not found" }, NOT_FOUND);
      }
      const { otpauth_url, qr_code_data_url, secret } =
        await generateGoogleAuthQRCode(user.email, "SPIN");
      // Store the secret in the user's record (you should encrypt it in production)
      UserSettingsService.enable2FA(userId, false, secret);
      logger.info(`2FA setup initiated for user ${secret}`);
      return successResponse(
        res,
        {
          otpauth_url,
          qr_code_data_url,
        },
        OK,
      );
    } catch (error) {
      return errorResponse(
        res,
        { message: `Error setting up 2FA: ${error}` },
        INTERNAL_SERVER,
      );
    }
  }
  async verify2FA(req, res) {
    const userId = req.user.id;
    const { token } = req.body;
    try {
      const user = await Users.findByPk(userId);
      if (!user) {
        return errorResponse(res, { message: "User not found" }, NOT_FOUND);
      }

      let is2FAEnabled = await UserSettingsService.is2FAEnabled(userId);
      if (is2FAEnabled) {
        return errorResponse(
          res,
          { message: "2FA is already enabled" },
          BAD_REQUEST,
        );
      }
      let get2FA = await UserSettingsService.get2FASecret(userId);
      if (!get2FA) {
        return errorResponse(
          res,
          { message: "2FA secret not found. Please setup 2FA first." },
          BAD_REQUEST,
        );
      }

      const isTokenValid = await verify2FACode(get2FA, token);
      if (!isTokenValid) {
        return errorResponse(
          res,
          { message: "Invalid 2FA token" },
          BAD_REQUEST,
        );
      }
      await UserSettingsService.enable2FA(userId, true, get2FA);
      return successResponse(
        res,
        {
          message: "2FA has been enabled successfully",
        },
        OK,
      );
    } catch (error) {
      return errorResponse(
        res,
        { message: `Error setting up 2FA: ${error}` },
        INTERNAL_SERVER,
      );
    }
  }

  async disable2FA(req, res) {
    const userId = req.user.id;
    const { token } = req.body;
    try {
      const user = await Users.findByPk(userId);
      if (!user) {
        return errorResponse(res, { message: "User not found" }, NOT_FOUND);
      }

      let is2FAEnabled = await UserSettingsService.is2FAEnabled(userId);
      if (!is2FAEnabled) {
        return errorResponse(
          res,
          { message: "2FA is not enabled" },
          BAD_REQUEST,
        );
      }
      let get2FA = await UserSettingsService.get2FASecret(userId);
      if (!get2FA) {
        return errorResponse(
          res,
          { message: "2FA secret not found. Please setup 2FA first." },
          BAD_REQUEST,
        );
      }

      const isTokenValid = await verify2FACode(get2FA, token);
      if (!isTokenValid) {
        return errorResponse(
          res,
          { message: "Invalid 2FA token" },
          BAD_REQUEST,
        );
      }
      await UserSettingsService.disable2FA(userId);
      return successResponse(
        res,
        {
          message: "2FA has been disabled successfully",
        },
        OK,
      );
    } catch (error) {
      return errorResponse(
        res,
        { message: `Error setting up 2FA: ${error}` },
        INTERNAL_SERVER,
      );
    }
  }
}
module.exports = {
  authController: new AuthController(), // ← main thing people usually want
  EXCLUDESUSER,
  USERINCLUDEATTRIBUTE,
  SIGNUP_BONUS_REASON,
  EXCLUDESUSERSETTING,
};

// feat(auth): implement email OTP signup flow and password-based login

// - Add AuthController class with sendOtpForSignUp, verifyOtp, loginUser methods
// - Introduce OTP generation + 10-minute expiry with UserEmailOtp upsert
// - Send verification email using ejs template (non-blocking)
// - Add basic email format validation
// - Prevent duplicate signups (including google-linked accounts)
// - Issue JWT on successful registration and login
// - Use argon2 for password verification during login
// - Move generateOtp & generateToken to shared utils/helpers
