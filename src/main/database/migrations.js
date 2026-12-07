'use strict';

/**
 * Versioned Database Migration Runner.
 * Runs safely on every startup; preserves all existing user data.
 */
const MIGRATIONS = [
  {
    version: 1,
    name: 'phase_a_schema_evolution',
    up(db) {
      // 1. Inspect existing columns on `books`
      const cols = db.prepare('PRAGMA table_info(books)').all().map(c => c.name);
      const addColumnIfMissing = (name, definition) => {
        if (!cols.includes(name)) {
          db.exec(`ALTER TABLE books ADD COLUMN ${name} ${definition};`);
        }
      };

      addColumnIfMissing('author', "TEXT DEFAULT ''");
      addColumnIfMissing('description', "TEXT DEFAULT ''");
      addColumnIfMissing('file_size', 'INTEGER DEFAULT 0');
      addColumnIfMissing('file_hash', 'TEXT');
      addColumnIfMissing('cover_path', 'TEXT');
      addColumnIfMissing('is_favorite', 'INTEGER DEFAULT 0');
      addColumnIfMissing('is_managed', 'INTEGER DEFAULT 0');
      addColumnIfMissing('original_path', 'TEXT');

      // 2. Collections & Book-Collections mapping
      db.exec(`
        CREATE TABLE IF NOT EXISTS collections (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          icon TEXT DEFAULT '📁',
          color TEXT DEFAULT '#6366f1',
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS book_collections (
          book_id TEXT NOT NULL,
          collection_id TEXT NOT NULL,
          added_at INTEGER NOT NULL,
          PRIMARY KEY (book_id, collection_id),
          FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
          FOREIGN KEY (collection_id) REFERENCES collections(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS reading_goals (
          id TEXT PRIMARY KEY,
          type TEXT NOT NULL UNIQUE,
          target_minutes INTEGER DEFAULT 0,
          target_pages INTEGER DEFAULT 0,
          is_active INTEGER DEFAULT 1,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_books_file_hash ON books(file_hash);
        CREATE INDEX IF NOT EXISTS idx_books_favorite ON books(is_favorite);
        CREATE INDEX IF NOT EXISTS idx_book_collections_col ON book_collections(collection_id);
      `);

      // 3. Seed default daily reading goal if missing
      const now = Date.now();
      db.prepare(`
        INSERT OR IGNORE INTO reading_goals (id, type, target_minutes, target_pages, is_active, created_at, updated_at)
        VALUES ('goal-daily', 'daily', 30, 20, 1, ?, ?)
      `).run(now, now);
    },
  },
];

function runMigrations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at INTEGER NOT NULL
    );
  `);

  const applied = new Set(
    db.prepare('SELECT version FROM schema_migrations').all().map(r => r.version)
  );

  for (const m of MIGRATIONS) {
    if (applied.has(m.version)) continue;
    const tx = db.transaction(() => {
      m.up(db);
      db.prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)')
        .run(m.version, m.name, Date.now());
    });
    tx();
    console.log(`[DB] Applied migration v${m.version}: ${m.name}`);
  }
}

module.exports = { runMigrations };
