const express = require('express');
const routerAuth = require('./src_v1/route/auth_route');

const appV1 = express();
const endpoint = "/";

appV1.use(endpoint, routerAuth);

module.exports = appV1;
