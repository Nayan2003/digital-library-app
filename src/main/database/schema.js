'use strict';

/**
 * Initialize all database tables and indexes.
 * @param db - compat-wrapped sql.js database
 */
function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sections (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS books (
      id TEXT PRIMARY KEY,
      section_id TEXT NOT NULL,
      title TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_name TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      last_opened_at INTEGER,
      total_pages INTEGER DEFAULT 0,
      current_page INTEGER DEFAULT 1,
      progress REAL DEFAULT 0.0,
      completed INTEGER DEFAULT 0,
      total_reading_time INTEGER DEFAULT 0,
      FOREIGN KEY (section_id) REFERENCES sections(id)
    );

    CREATE TABLE IF NOT EXISTS reading_sessions (
      id TEXT PRIMARY KEY,
      book_id TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      ended_at INTEGER,
      duration INTEGER DEFAULT 0,
      starting_page INTEGER DEFAULT 1,
      ending_page INTEGER DEFAULT 1,
      pages_read INTEGER DEFAULT 0,
      FOREIGN KEY (book_id) REFERENCES books(id)
    );

    CREATE TABLE IF NOT EXISTS app_sessions (
      id TEXT PRIMARY KEY,
      started_at INTEGER NOT NULL,
      ended_at INTEGER,
      duration INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS activity_log (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      description TEXT NOT NULL,
      section_id TEXT,
      book_id TEXT,
      metadata TEXT
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      id TEXT PRIMARY KEY,
      book_id TEXT NOT NULL,
      page INTEGER NOT NULL,
      note TEXT,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (book_id) REFERENCES books(id)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reading_streak (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      current_streak INTEGER DEFAULT 0,
      longest_streak INTEGER DEFAULT 0,
      last_read_date TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_books_section_id ON books(section_id);
    CREATE INDEX IF NOT EXISTS idx_books_last_opened ON books(last_opened_at);
    CREATE INDEX IF NOT EXISTS idx_reading_sessions_book_id ON reading_sessions(book_id);
    CREATE INDEX IF NOT EXISTS idx_reading_sessions_started_at ON reading_sessions(started_at);
    CREATE INDEX IF NOT EXISTS idx_activity_log_timestamp ON activity_log(timestamp);
    CREATE INDEX IF NOT EXISTS idx_activity_log_type ON activity_log(type);
    CREATE INDEX IF NOT EXISTS idx_bookmarks_book_id ON bookmarks(book_id);
  `);

  // Seed default settings
  const defaults = [
    ['theme', 'booknest'],
    ['layoutTheme', 'booknest'],
    ['pageAnimation', 'true'],
    ['animationSpeed', '400'],
    ['defaultZoom', '1.0'],
    ['rememberLastPage', 'true'],
    ['fullscreenReader', 'false'],
    ['defaultSort', 'date_added'],
    ['defaultView', 'grid'],
    ['userName', 'Nayan'],
  ];
  for (const [key, val] of defaults) {
    db.prepare('INSERT OR IGNORE INTO settings(key, value) VALUES (?, ?)').run(key, val);
  }

  // Ensure streak row
  db.prepare('INSERT OR IGNORE INTO reading_streak(id, current_streak, longest_streak, last_read_date) VALUES (1, 0, 0, NULL)').run();
}

module.exports = { initSchema };
