const express = require('express');
const routerAuth = require('./src_v1/route/auth_route');
const routerSavings = require('./src_v1/route/saving_route');

const appV1 = express();
const endpoint = "/";


appV1.use(endpoint, routerAuth);
appV1.use(endpoint, routerSavings);

module.exports = appV1;
