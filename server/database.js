const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

if (process.env.DATABASE_URL) {
  module.exports = require('./database.pg');
} else {
  module.exports = require('./database.sqlite');
}
