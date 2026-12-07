'use strict';
const { ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const booksDb = require('../database/books');
const { logActivity, ACTIVITY_TYPES } = require('../database/activity');

module.exports = function registerBooksIpc() {
  ipcMain.handle('books:getBySection', (_e, sectionId) => booksDb.getBooksBySection(sectionId));
  ipcMain.handle('books:getById', (_e, id) => booksDb.getBookById(id));
  ipcMain.handle('books:getAll', () => booksDb.getAllBooks());
  ipcMain.handle('books:getFavorites', () => booksDb.getFavoriteBooks());
  ipcMain.handle('books:findByHash', (_e, hash) => booksDb.findBookByHash(hash));
  ipcMain.handle('books:search', (_e, query) => booksDb.searchBooks(query));
  ipcMain.handle('books:toggleFavorite', (_e, id) => booksDb.toggleFavorite(id));

  ipcMain.handle('books:create', (_e, data) => {
    const book = booksDb.createBook(data);
    logActivity({
      type: ACTIVITY_TYPES.BOOK_ADDED,
      description: `Added "${book.title}"`,
      sectionId: book.section_id,
      bookId: book.id,
    });
    return book;
  });

  ipcMain.handle('books:update', (_e, id, fields) => booksDb.updateBook(id, fields));
  ipcMain.handle('books:updateProgress', (_e, id, currentPage, totalPages) => {
    return booksDb.updateProgress(id, currentPage, totalPages);
  });

  ipcMain.handle('books:recordOpened', (_e, id) => {
    booksDb.recordOpened(id);
    const book = booksDb.getBookById(id);
    if (book) {
      logActivity({
        type: ACTIVITY_TYPES.BOOK_OPENED,
        description: `Opened "${book.title}" — page ${book.current_page}`,
        bookId: id,
        sectionId: book.section_id,
        metadata: { page: book.current_page },
      });
    }
    return book;
  });

  ipcMain.handle('books:addReadingTime', (_e, id, seconds) => {
    booksDb.addReadingTime(id, seconds);
    return { success: true };
  });

  ipcMain.handle('books:markCompleted', (_e, id, completed) => {
    const book = booksDb.markCompleted(id, completed);
    if (completed && book) {
      logActivity({
        type: ACTIVITY_TYPES.BOOK_COMPLETED,
        description: `Completed "${book.title}"`,
        bookId: id,
        sectionId: book.section_id,
      });
    }
    return book;
  });

  ipcMain.handle('books:delete', (_e, id) => {
    const book = booksDb.getBookById(id);
    if (book) {
      logActivity({
        type: ACTIVITY_TYPES.BOOK_DELETED,
        description: `Removed "${book.title}" from library`,
        bookId: id,
        sectionId: book.section_id,
      });
    }
    booksDb.deleteBook(id);
    return { success: true };
  });

  // Bookmarks
  ipcMain.handle('books:addBookmark', (_e, bookId, page, note) => {
    const bookmark = booksDb.addBookmark(bookId, page, note);
    const book = booksDb.getBookById(bookId);
    if (book) {
      logActivity({
        type: ACTIVITY_TYPES.BOOKMARK_ADDED,
        description: `Bookmarked page ${page} in "${book.title}"`,
        bookId,
        sectionId: book.section_id,
        metadata: { page },
      });
    }
    return bookmark;
  });
  ipcMain.handle('books:getBookmarks', (_e, bookId) => booksDb.getBookmarks(bookId));
  ipcMain.handle('books:deleteBookmark', (_e, id) => { booksDb.deleteBookmark(id); return { success: true }; });
};
