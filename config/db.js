const { Sequelize } = require('sequelize');
require('dotenv').config();

const sequelize = new Sequelize(
  process.env.DATABASE,
  process.env.DATABASEUSER, 
  process.env.DATABASEPASSWORD,
  {
    host: process.env.DATABASEHOST,
    dialect: 'mysql',
    logging: false, // Note: 'false' should not be in quotes
    port: process.env.DATABASEPORT,
  }
);
module.exports = sequelize;
