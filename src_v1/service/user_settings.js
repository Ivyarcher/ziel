const { UserSettings } = require("../model/assoication");
const { Op } = require("sequelize");
const speakeasy = require("speakeasy");

class UserSettingsService {
  /**
   * Get full settings record for a user
   * @param {string} userId
   * @returns {Promise<UserSettings | null>}
   */
  static async getSettings(userId) {
    return UserSettings.findOne({
      where: { userId },
    });
  }

  /**
   * Get a single setting value
   * @param {string} userId
   * @param {string} key
   * @returns {Promise<any>}
   */
  static async getSetting(userId, key) {
    const settings = await this.getSettings(userId);
    if (!settings) return null;
    return settings[key];
  }

  /**
   * Update one or multiple settings.
   * Creates the record if it doesn't exist.
   * @param {string} userId
   * @param {Object} updates
   * @returns {Promise<UserSettings>}
   */
  static async updateSettings(userId, updates) {
    let settings = await UserSettings.findOne({ where: { userId } });

    if (!settings) {
      settings = await UserSettings.create({
        userId,
        ...updates,
      });
    } else {
      await settings.update(updates);
    }

    return settings;
  }

  // ────────────────────────────────────────────────
  // Convenience getters
  // ────────────────────────────────────────────────

  static async isBiometricAllowed(userId) {
    return !!(await this.getSetting(userId, "biometric_auth_allow"));
  }

  static async is2FAEnabled(userId) {
    return !!(await this.getSetting(userId, "two_factor_auth_allow"));
  }

  static async isPushNotificationsAllowed(userId) {
    return !!(await this.getSetting(userId, "push_notification_allow"));
  }

  static async isEmailNotificationsAllowed(userId) {
    return !!(await this.getSetting(userId, "email_notification_allow"));
  }

  static async get2FASecret(userId) {
    return await this.getSetting(userId, "two_factor_secret_key");
  }


  static async getPushNotificationKey(userId) {
    return await this.getSetting(userId, "push_notification_key");
  }

  // ────────────────────────────────────────────────
  // 2FA Specific Methods
  // ────────────────────────────────────────────────

  /**
   * Enable or disable 2FA and manage the secret key
   * @param {string} userId
   * @param {boolean} enable
   * @param {string | null} [secret=null] - base32 secret (required when enabling)
   * @returns {Promise<UserSettings>}
   * @throws {Error} if enabling without providing secret
   */

 static async set2FA(userId, enable, secret = null) {
  const updates = {
    two_factor_auth_allow: !!enable,   // force boolean
  };

  // Always include secret in updates if it's explicitly passed (even null/undefined)
  // This allows intentional clearing of the secret if desired
  if (secret !== undefined) {
    // Optional: add extra validation if you want to reject invalid formats
    if (secret !== null && (typeof secret !== 'string' || secret.trim() === '')) {
      throw new Error('2FA secret must be a non-empty string or null');
    }
    updates.two_factor_secret_key = secret;
  }

  // When enabling 2FA, enforce that a valid secret is provided
  if (enable) {
    // Check current updates + make sure secret is present and looks valid
    const finalSecret = updates.two_factor_secret_key ?? null;

    if (!finalSecret || typeof finalSecret !== 'string' || finalSecret.length < 16) {
      throw new Error(
        'A valid 2FA secret (base32 string, min 16 chars) is required when enabling 2FA'
      );
    }
  }

  return this.updateSettings(userId, updates);
}

  /**
   * Enable 2FA and store the secret (convenience wrapper)
   * @param {string} userId
   * @param {string} secret - base32 encoded secret
   */
  static async enable2FA(userId, enable, secret) {
    return this.set2FA(userId, enable, secret);
  }

  /**
   * Disable 2FA and clear the secret (convenience wrapper)
   * @param {string} userId
   */
  static async disable2FA(userId) {
    return this.set2FA(userId, false);
  }

  /**
   * Verify a 2FA token (TOTP code) for the given user
   * @param {string} userId
   * @param {string} token - 6-digit code from authenticator app
   * @returns {Promise<boolean>}
   */
  static async verify2FACode(userId, token) {
    if (!token || typeof token !== "string") {
      return false;
    }

    const secret = await this.get2FASecret(userId);
    if (!secret) {
      return false; // 2FA not configured
    }

    try {
      const isValid = speakeasy.totp.verify({
        secret: secret,
        encoding: "base32",
        token: token.trim().replace(/\s/g, ""), // remove spaces
        window: 1, // allow one step before/after (30s drift tolerance)
        // step: 30,    // default
        // digits: 6,   // default (Google Auth standard)
      });

      return isValid;
    } catch (err) {
      console.error(`2FA verification error for user ${userId}:`, err.message);
      return false;
    }
  }

  /**
   * Check if 2FA is both enabled AND has a valid-looking secret
   * More reliable than just checking the boolean flag
   * @param {string} userId
   * @returns {Promise<boolean>}
   */
  static async is2FAFullyConfigured(userId) {
    const settings = await this.getSettings(userId);
    if (!settings) return false;

    return (
      settings.two_factor_auth_allow === true &&
      typeof settings.two_factor_secret_key === "string" &&
      settings.two_factor_secret_key.length >= 16 // minimal valid base32 length
    );
  }

  /**
   * Update multiple notification preferences at once
   * @param {string} userId
   * @param {Object} prefs
   * @returns {Promise<UserSettings>}
   */
  static async updateNotificationPreferences(userId, prefs) {
    const updates = {
      push_notification_allow: !!prefs.push,
      email_notification_allow: !!prefs.email,
      sms_notification_allow: !!prefs.sms,
      sms_notification_phonenumber: prefs.smsPhone || null,
      push_notification_key: prefs.pushKey || null,
    };

    return this.updateSettings(userId, updates);
  }

  /**
   * Reset all 2FA-related fields (useful for admin or account recovery)
   * @param {string} userId
   */
  static async reset2FA(userId) {
    return this.updateSettings(userId, {
      two_factor_auth_allow: false,
      two_factor_secret_key: null,
    });
  }
}

module.exports = {
  UserSettingsService,
};
