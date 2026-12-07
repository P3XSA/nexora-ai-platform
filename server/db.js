const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const SQLITE_DB_PATH = path.join(__dirname, '..', 'database', 'runtime_local.sqlite');
const SQLITE_SEED_PATH = path.join(__dirname, '..', 'database', 'sqlite_mirror.sql');

class DualDatabase {
  constructor() {
    this.engine = null; // 'mysql' | 'sqlite'
    this.mysqlPool = null;
    this.sqliteDb = null;
    this.initNote = '';
  }

  async init() {
    const mode = (process.env.DB_MODE || 'auto').toLowerCase();
    const connUrl = process.env.MYSQL_URL || process.env.DATABASE_URL || '';
    const hasMysqlConfig = Boolean(connUrl || (process.env.DB_HOST && process.env.DB_USER && process.env.DB_NAME));

    if (mode === 'mysql' || (mode === 'auto' && hasMysqlConfig && process.env.DB_PASSWORD !== 'your_mysql_password_here')) {
      try {
        if (connUrl) {
          this.mysqlPool = mysql.createPool({
            uri: connUrl,
            waitForConnections: true,
            connectionLimit: 10,
            multipleStatements: false,
            decimalNumbers: true,
            ...(process.env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {})
          });
        } else {
          this.mysqlPool = mysql.createPool({
            host: process.env.DB_HOST || '127.0.0.1',
            port: Number(process.env.DB_PORT || 3306),
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'nexora_ai_platform',
            waitForConnections: true,
            connectionLimit: 10,
            multipleStatements: false,
            decimalNumbers: true,
            ...(process.env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {})
          });
        }
        await this.mysqlPool.query('SELECT 1');
        this.engine = 'mysql';
        this.initNote = connUrl
          ? 'Connected to MySQL via connection URL'
          : `Connected to MySQL (${process.env.DB_HOST || '127.0.0.1'}/${process.env.DB_NAME || 'nexora_ai_platform'})`;
        return this;
      } catch (err) {
        if (mode === 'mysql') {
          throw new Error(`MySQL connection failed in DB_MODE=mysql: ${err.message}`);
        }
        this.initNote = `MySQL unavailable (${err.code || err.message}); running on SQLite mirror.`;
      }
    } else {
      this.initNote = 'Running on zero-config local SQLite mirror (configure .env for MySQL 8+/9.x).';
    }

    this.initSqlite();
    return this;
  }

  initSqlite(forceReset = false) {
    const { DatabaseSync } = require('node:sqlite');
    if (forceReset && this.sqliteDb) {
      this.sqliteDb.close();
      this.sqliteDb = null;
    }
    const needsSeed = forceReset || !fs.existsSync(SQLITE_DB_PATH);
    if (forceReset && fs.existsSync(SQLITE_DB_PATH)) {
      fs.unlinkSync(SQLITE_DB_PATH);
    }
    this.sqliteDb = new DatabaseSync(SQLITE_DB_PATH);
    this.sqliteDb.exec('PRAGMA foreign_keys = ON;');
    if (needsSeed) {
      const sql = fs.readFileSync(SQLITE_SEED_PATH, 'utf8');
      this.sqliteDb.exec(sql);
    }
    this.engine = 'sqlite';
  }

  async query(sql, params = []) {
    if (this.engine === 'mysql') {
      const [rows] = await this.mysqlPool.query(sql, params);
      return rows;
    }
    const stmt = this.sqliteDb.prepare(sql);
    return stmt.all(...params);
  }

  async execute(sql, params = []) {
    if (this.engine === 'mysql') {
      const [result] = await this.mysqlPool.execute(sql, params);
      return {
        insertId: result.insertId,
        affectedRows: result.affectedRows
      };
    }
    const stmt = this.sqliteDb.prepare(sql);
    const info = stmt.run(...params);
    return {
      insertId: Number(info.lastInsertRowid),
      affectedRows: info.changes
    };
  }

  async callProcedure(callSql, params = [], outSelectSql = null) {
    if (this.engine !== 'mysql') {
      throw new Error('Stored procedures are only directly invoked on MySQL engine.');
    }
    const conn = await this.mysqlPool.getConnection();
    try {
      const [resultSets] = await conn.query(callSql, params);
      let outRow = null;
      if (outSelectSql) {
        const [rows] = await conn.query(outSelectSql);
        outRow = rows[0] || null;
      }
      return { resultSets, outRow };
    } finally {
      conn.release();
    }
  }

  runSqliteTransaction(fn) {
    this.sqliteDb.exec('BEGIN IMMEDIATE;');
    try {
      const res = fn(this.sqliteDb);
      this.sqliteDb.exec('COMMIT;');
      return res;
    } catch (err) {
      this.sqliteDb.exec('ROLLBACK;');
      throw err;
    }
  }
}

module.exports = new DualDatabase();
