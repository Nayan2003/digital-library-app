'use strict';
const { getDb } = require('./db');
const { generateId } = require('../utils/id');
const { deleteManagedPdf, deleteCoverImage } = require('../utils/storage');

/** @param {string} sectionId */
function getBooksBySection(sectionId) {
  return getDb().prepare(`
    SELECT * FROM books WHERE section_id = ? ORDER BY created_at DESC
  `).all(sectionId);
}

/** @param {string} id */
function getBookById(id) {
  return getDb().prepare('SELECT * FROM books WHERE id = ?').get(id);
}

/** @param {string} fileHash */
function findBookByHash(fileHash) {
  if (!fileHash) return null;
  return getDb().prepare('SELECT * FROM books WHERE file_hash = ? LIMIT 1').get(fileHash);
}

/** @returns {object[]} All books */
function getAllBooks() {
  return getDb().prepare('SELECT * FROM books ORDER BY last_opened_at DESC').all();
}

/** @returns {object[]} Favorite books */
function getFavoriteBooks() {
  return getDb().prepare('SELECT * FROM books WHERE is_favorite = 1 ORDER BY updated_at DESC').all();
}

/**
 * Create a new book entry.
 * @param {object} data
 */
function createBook({
  id = generateId(),
  sectionId,
  title,
  author = '',
  description = '',
  filePath,
  fileName,
  fileSize = 0,
  fileHash = null,
  coverPath = null,
  totalPages = 0,
  isFavorite = 0,
  isManaged = 1,
  originalPath = null,
}) {
  const db = getDb();
  const now = Date.now();
  db.prepare(`
    INSERT INTO books (
      id, section_id, title, author, description,
      file_path, file_name, file_size, file_hash, cover_path,
      created_at, updated_at, last_opened_at,
      total_pages, current_page, progress, completed, total_reading_time,
      is_favorite, is_managed, original_path
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, 1, 0.0, 0, 0, ?, ?, ?)
  `).run(
    id, sectionId, title.trim(), author.trim(), description.trim(),
    filePath, fileName, fileSize, fileHash, coverPath,
    now, now, totalPages, isFavorite ? 1 : 0, isManaged ? 1 : 0, originalPath
  );
  return getBookById(id);
}

/**
 * Update book metadata (title, author, section, cover, etc.)
 */
function updateBook(id, fields) {
  const db = getDb();
  const book = getBookById(id);
  if (!book) return null;
  const updated = { ...book, ...fields, updated_at: Date.now() };
  db.prepare(`
    UPDATE books SET
      section_id = ?, title = ?, author = ?, description = ?,
      file_path = ?, file_name = ?, file_size = ?, file_hash = ?, cover_path = ?,
      updated_at = ?, last_opened_at = ?,
      total_pages = ?, current_page = ?, progress = ?,
      completed = ?, total_reading_time = ?,
      is_favorite = ?, is_managed = ?, original_path = ?
    WHERE id = ?
  `).run(
    updated.section_id, updated.title, updated.author || '', updated.description || '',
    updated.file_path, updated.file_name, updated.file_size || 0, updated.file_hash || null, updated.cover_path || null,
    updated.updated_at, updated.last_opened_at,
    updated.total_pages, updated.current_page, updated.progress,
    updated.completed, updated.total_reading_time,
    updated.is_favorite ? 1 : 0, updated.is_managed ? 1 : 0, updated.original_path || null,
    id
  );
  return getBookById(id);
}

/** Toggle favorite flag for a book. */
function toggleFavorite(id) {
  const book = getBookById(id);
  if (!book) return null;
  const next = book.is_favorite ? 0 : 1;
  getDb().prepare('UPDATE books SET is_favorite = ?, updated_at = ? WHERE id = ?').run(next, Date.now(), id);
  return getBookById(id);
}

/** Update reading progress for a book. */
function updateProgress(id, currentPage, totalPages) {
  const progress = totalPages > 0 ? Math.round((currentPage / totalPages) * 100) / 100 : 0;
  const completed = currentPage >= totalPages && totalPages > 0 ? 1 : 0;
  const now = Date.now();
  getDb().prepare(`
    UPDATE books SET current_page = ?, total_pages = ?, progress = ?,
      completed = ?, updated_at = ?
    WHERE id = ?
  `).run(currentPage, totalPages, progress, completed, now, id);
  return getBookById(id);
}

/** Record a book being opened. */
function recordOpened(id) {
  const now = Date.now();
  getDb().prepare('UPDATE books SET last_opened_at = ?, updated_at = ? WHERE id = ?').run(now, now, id);
}

/** Add reading time (in seconds) to a book. */
function addReadingTime(id, seconds) {
  getDb().prepare('UPDATE books SET total_reading_time = total_reading_time + ? WHERE id = ?').run(seconds, id);
}

/** Mark a book as completed. */
function markCompleted(id, completed = true) {
  const now = Date.now();
  getDb().prepare('UPDATE books SET completed = ?, updated_at = ? WHERE id = ?').run(completed ? 1 : 0, now, id);
  return getBookById(id);
}

/** Delete a book, its associated data, and its managed vault copy (if any). */
function deleteBook(id) {
  const db = getDb();
  const book = getBookById(id);
  const del = db.transaction(() => {
    db.prepare('DELETE FROM reading_sessions WHERE book_id = ?').run(id);
    db.prepare('DELETE FROM bookmarks WHERE book_id = ?').run(id);
    db.prepare('DELETE FROM book_collections WHERE book_id = ?').run(id);
    db.prepare('DELETE FROM books WHERE id = ?').run(id);
  });
  del();

  if (book) {
    if (book.is_managed) deleteManagedPdf(book.file_path);
    if (book.cover_path) deleteCoverImage(book.cover_path);
  }
}

/** Full-text search across book title, author, and file name. */
function searchBooks(query) {
  const q = `%${query}%`;
  return getDb().prepare(`
    SELECT b.*, s.name as section_name
    FROM books b
    LEFT JOIN sections s ON s.id = b.section_id
    WHERE b.title LIKE ? OR b.author LIKE ? OR b.file_name LIKE ?
    ORDER BY b.last_opened_at DESC
    LIMIT 25
  `).all(q, q, q);
}

/** Bookmarks */
function addBookmark(bookId, page, note = '') {
  const db = getDb();
  const id = generateId();
  const now = Date.now();
  db.prepare('INSERT INTO bookmarks (id, book_id, page, note, created_at) VALUES (?, ?, ?, ?, ?)').run(id, bookId, page, note, now);
  return { id, bookId, page, note, created_at: now };
}

function getBookmarks(bookId) {
  return getDb().prepare('SELECT * FROM bookmarks WHERE book_id = ? ORDER BY page ASC').all(bookId);
}

function deleteBookmark(id) {
  getDb().prepare('DELETE FROM bookmarks WHERE id = ?').run(id);
}

module.exports = {
  getBooksBySection, getBookById, findBookByHash, getAllBooks, getFavoriteBooks,
  createBook, updateBook, toggleFavorite,
  updateProgress, recordOpened, addReadingTime, markCompleted, deleteBook,
  searchBooks, addBookmark, getBookmarks, deleteBookmark,
};
