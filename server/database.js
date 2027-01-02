const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

if (process.env.REQUIRE_POSTGRES === 'true' && !process.env.DATABASE_URL?.trim()) {
  throw new Error('DATABASE_URL is required for PostgreSQL deployment.');
}

if (process.env.DATABASE_URL) {
  module.exports = require('./database.pg');
} else {
  module.exports = require('./database.sqlite.js');
}
