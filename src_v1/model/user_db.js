const { DataTypes } = require("sequelize");
const argon2 = require("argon2");
const sequelize = require("../../config/db");
const { UserRole, Status, Countries } = require("../enums/eunms_permission");

const DEFAULT_PROFILE_PIC =
  "https://res.cloudinary.com/ducx7nije/image/upload/v1726317886/145857007_307ce493-b254-4b2d-8ba4-d12c080d6651_kqpuao.jpg";

const Users = sequelize.define(
  "users",
  {
    id: {
      type: DataTypes.STRING,
      primaryKey: true,
      allowNull: false,
      defaultValue: () => {
        const timestamp = Date.now().toString();
        const lastFive = timestamp.slice(-5);
        return `ZIEL${lastFive}`;
      },
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    password: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    latitude: {
      type: DataTypes.FLOAT(10, 6),
      allowNull: true,
    },
    longitude: {
      type: DataTypes.FLOAT(10, 6),
      allowNull: true,
    },
    googleId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    appleId: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    phoneNumber: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    state: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    city: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    address: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    bonus_credits: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 0,
    },
    role: {
      type: DataTypes.ENUM,
      values: Object.values(UserRole),
      defaultValue: UserRole.USER,
    },
    profilePicture: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: DEFAULT_PROFILE_PIC,
    },
    pushToken: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM,
      values: Object.values(Status),
      defaultValue: Status.INACTIVE,
    },
  },
  {
    indexes: [
      {
        unique: true,
        fields: ["email"],
      },
    ],
    paranoid: true, // Enables soft deletes
    timestamps: true, // Ensures createdAt and updatedAt are added
  },
);

// Hash password before creating the school record and set default subscription
Users.beforeCreate(async (school) => {
  // Hash the password
  
  if (school.password) {
    school.password = await argon2.hash(school.password);
  }
});



const UserEmailOtp = sequelize.define(
  "user_email_otp",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,

      primaryKey: true,
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    otp: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    expiresAt: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  },
  {
    indexes: [
      {
        unique: false,
        fields: ["email"],
      },
      { fields: ["expiresAt"] }, // for cleanup
    ],
    paranoid: true, // Enables soft deletes
    timestamps: true, // Ensures createdAt and updatedAt are added
  },
);

const UserBounsCredits = sequelize.define(
  "user_bonus_credits",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,

      primaryKey: true,
      allowNull: false,
    },

    credits: {
      type: DataTypes.DOUBLE,
      allowNull: false,
      defaultValue: 0,
    },
    reason: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    country: {
      type: DataTypes.ENUM,
      values: Object.values(Countries),
      defaultValue: Countries.NIGERIA,
    },
    status: {
      type: DataTypes.ENUM,
      values: Object.values(Status),
      defaultValue: Status.INACTIVE,
    },
  },
  {
    paranoid: true, // Enables soft deletes
    timestamps: true, // Ensures createdAt and updatedAt are added
  },
);

const UserSettings = sequelize.define(
  "user_setting",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,

      primaryKey: true,
      allowNull: false,
    },

    biometric_auth_allow: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false,
    },
    two_factor_auth_allow: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false,
    },
    push_notification_allow: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false,
    },
    email_notification_key: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    email_notification_allow: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false,
    },
    sms_notification_phonenumber: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    sms_notification_allow: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false,
    },
    push_notification_key: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    two_factor_secret_key: {
      type: DataTypes.STRING,
      allowNull: true,
    },
  },
  {
    paranoid: true, // Enables soft deletes
    timestamps: true, // Ensures createdAt and updatedAt are added
  },
);
module.exports = { Users, UserEmailOtp, UserBounsCredits, UserSettings };
