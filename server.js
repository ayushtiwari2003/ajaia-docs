'use strict';
const http = require('http');
const { handler } = require('./lib/app');
const port = process.env.PORT || 3000;
http.createServer(handler).listen(port, () =>
  console.log(`Ajaia Docs running at http://localhost:${port}`));
