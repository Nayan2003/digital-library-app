'use strict';
const { getDb } = require('./db');
const { generateId } = require('../utils/id');

function getAllCollections() {
  return getDb().prepare(`
    SELECT c.*,
      (SELECT COUNT(*) FROM book_collections bc WHERE bc.collection_id = c.id) as book_count
    FROM collections c
    ORDER BY c.created_at DESC
  `).all();
}

function getCollectionById(id) {
  return getDb().prepare('SELECT * FROM collections WHERE id = ?').get(id);
}

function createCollection({ name, icon = '📁', color = '#6366f1' }) {
  const id = generateId();
  const now = Date.now();
  getDb().prepare(
    'INSERT INTO collections (id, name, icon, color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, name.trim(), icon, color, now, now);
  return getCollectionById(id);
}

function updateCollection(id, { name, icon, color }) {
  const existing = getCollectionById(id);
  if (!existing) return null;
  const now = Date.now();
  getDb().prepare(
    'UPDATE collections SET name = ?, icon = ?, color = ?, updated_at = ? WHERE id = ?'
  ).run(
    (name ?? existing.name).trim(),
    icon ?? existing.icon,
    color ?? existing.color,
    now,
    id
  );
  return getCollectionById(id);
}

function deleteCollection(id) {
  const db = getDb();
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM book_collections WHERE collection_id = ?').run(id);
    db.prepare('DELETE FROM collections WHERE id = ?').run(id);
  });
  tx();
}

function addBookToCollection(bookId, collectionId) {
  getDb().prepare(
    'INSERT OR IGNORE INTO book_collections (book_id, collection_id, added_at) VALUES (?, ?, ?)'
  ).run(bookId, collectionId, Date.now());
}

function removeBookFromCollection(bookId, collectionId) {
  getDb().prepare(
    'DELETE FROM book_collections WHERE book_id = ? AND collection_id = ?'
  ).run(bookId, collectionId);
}

function getBooksInCollection(collectionId) {
  return getDb().prepare(`
    SELECT b.*
    FROM books b
    INNER JOIN book_collections bc ON bc.book_id = b.id
    WHERE bc.collection_id = ?
    ORDER BY bc.added_at DESC
  `).all(collectionId);
}

function getCollectionsForBook(bookId) {
  return getDb().prepare(`
    SELECT c.*
    FROM collections c
    INNER JOIN book_collections bc ON bc.collection_id = c.id
    WHERE bc.book_id = ?
    ORDER BY c.name ASC
  `).all(bookId);
}

module.exports = {
  getAllCollections,
  getCollectionById,
  createCollection,
  updateCollection,
  deleteCollection,
  addBookToCollection,
  removeBookFromCollection,
  getBooksInCollection,
  getCollectionsForBook,
};
