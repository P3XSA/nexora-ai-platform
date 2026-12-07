const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

/**
 * Splits a MySQL script containing `DELIMITER //` blocks into executable statements.
 */
function parseMysqlScript(sqlText) {
  const lines = sqlText.split(/\r?\n/);
  let delimiter = ';';
  let buffer = [];
  const statements = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('--')) continue;

    const delimMatch = trimmed.match(/^DELIMITER\s+(\S+)$/i);
    if (delimMatch) {
      delimiter = delimMatch[1];
      continue;
    }

    buffer.push(rawLine);
    const joined = buffer.join('\n').trimEnd();
    if (joined.endsWith(delimiter)) {
      const stmt = joined.slice(0, joined.length - delimiter.length).trim();
      if (stmt) statements.push(stmt);
      buffer = [];
    }
  }

  const leftover = buffer.join('\n').trim();
  if (leftover) statements.push(leftover);
  return statements;
}

async function run() {
  const sqlFile = path.join(__dirname, '..', 'database', 'nexora_full_mysql.sql');
  const sql = fs.readFileSync(sqlFile, 'utf8');
  const statements = parseMysqlScript(sql);

  const connUrl = process.env.MYSQL_URL || process.env.DATABASE_URL || '';
  const sslOpts = process.env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {};
  const conn = connUrl
    ? await mysql.createConnection({ uri: connUrl, ...sslOpts })
    : await mysql.createConnection({
        host: process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        ...sslOpts
      });

  console.log(`Executing ${statements.length} statements from nexora_full_mysql.sql...`);
  for (const stmt of statements) {
    await conn.query(stmt);
  }
  await conn.end();
  console.log('MySQL database nexora_ai_platform initialized successfully!');
}

run().catch((err) => {
  console.error('Failed to initialize MySQL:', err.message);
  process.exit(1);
});
