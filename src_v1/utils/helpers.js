const jwt = require("jsonwebtoken");
const { JWT_SECRET, TOKENDATE } = require("../utils/env");


const generateToken = (user) => {
  return jwt.sign(
    {
      email: user.email,
      id: user.id,
      status: user.status,
      role: user.role,
      //   isSuperAdmin: true,
    },
    JWT_SECRET,
    { expiresIn: TOKENDATE },
  );
};

const generateOtp = () => String(1000 + Math.floor(Math.random() * 9000));

module.exports = {
    generateToken,
    generateOtp
}