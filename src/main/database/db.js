'use strict';
const path = require('path');
const fs = require('fs');
const { app } = require('electron');

let _db = null;        // compat wrapper (exposed to domain modules)
let _rawDb = null;     // native sql.js Database (used for export/close)
let _dbPath = null;
let _SQL = null;
let _saveTimer = null;
let _initPromise = null;

/** Persist the in-memory database to disk. */
function saveDb() {
  if (!_rawDb || !_dbPath) return;
  try {
    const data = _rawDb.export();
    fs.writeFileSync(_dbPath, Buffer.from(data));
  } catch (err) {
    console.error('[DB] Save failed:', err);
  }
}

/** Debounced save — avoids excessive disk writes. */
function scheduleSave() {
  if (_saveTimer) clearTimeout(_saveTimer);
  _saveTimer = setTimeout(saveDb, 300);
}

/**
 * A compatibility shim that wraps sql.js to look like better-sqlite3.
 * Supports: .prepare(sql).run(...), .prepare(sql).get(...), .prepare(sql).all(...)
 */
function createCompat(db) {
  return {
    prepare(sql) {
      return {
        run(...params) {
          db.run(sql, params);
          scheduleSave();
          return { changes: db.getRowsModified() };
        },
        get(...params) {
          const stmt = db.prepare(sql);
          stmt.bind(params);
          if (stmt.step()) {
            const cols = stmt.getColumnNames();
            const vals = stmt.get();
            stmt.free();
            const row = {};
            cols.forEach((c, i) => { row[c] = vals[i]; });
            return row;
          }
          stmt.free();
          return undefined;
        },
        all(...params) {
          const rows = [];
          const stmt = db.prepare(sql);
          stmt.bind(params);
          while (stmt.step()) {
            const cols = stmt.getColumnNames();
            const vals = stmt.get();
            const row = {};
            cols.forEach((c, i) => { row[c] = vals[i]; });
            rows.push(row);
          }
          stmt.free();
          return rows;
        },
      };
    },
    exec(sql) {
      db.run(sql);
      scheduleSave();
    },
    transaction(fn) {
      return () => {
        db.run('BEGIN');
        try {
          fn();
          db.run('COMMIT');
          scheduleSave();
        } catch (err) {
          db.run('ROLLBACK');
          throw err;
        }
      };
    },
    pragma(sql) {
      db.run(`PRAGMA ${sql}`);
    },
  };
}

/**
 * Initialize the database. Returns a promise.
 * All database modules must await this before use.
 */
function initDb() {
  if (_initPromise) return _initPromise;

  _initPromise = (async () => {
    const initSqlJs = require('sql.js');
    const SQL = await initSqlJs({
      // Locate the WASM file in node_modules
      locateFile: file => path.join(__dirname, '../../../node_modules/sql.js/dist/', file),
    });
    const userDataDir = app.getPath('userData');
    if (!fs.existsSync(userDataDir)) {
      fs.mkdirSync(userDataDir, { recursive: true });
    }
    _dbPath = path.join(userDataDir, 'library.db');

    if (fs.existsSync(_dbPath)) {
      const buf = fs.readFileSync(_dbPath);
      _rawDb = new SQL.Database(buf);
    } else {
      _rawDb = new SQL.Database();
    }

    _db = createCompat(_rawDb);

    // Performance pragmas
    _db.pragma('journal_mode = WAL');
    _db.pragma('synchronous = NORMAL');
    _db.pragma('foreign_keys = ON');

    const { initSchema } = require('./schema');
    const { runMigrations } = require('./migrations');
    initSchema(_db);
    runMigrations(_db);
    saveDb(); // save initial schema & migrations
    return _db;
  })();

  return _initPromise;
}

/** Get the compat-wrapped database synchronously (must call initDb first). */
function getDb() {
  if (!_db) throw new Error('Database not initialized. Call initDb() first.');
  return _db;
}

/** Close the database cleanly. */
function closeDb() {
  if (_saveTimer) clearTimeout(_saveTimer);
  saveDb();
  if (_rawDb) { try { _rawDb.close(); } catch {} }
  _db = null;
  _rawDb = null;
  _initPromise = null;
}

/** Return the path to the database file. */
function getDbPath() {
  return _dbPath;
}

module.exports = { initDb, getDb, closeDb, saveDb, scheduleSave, getDbPath };
