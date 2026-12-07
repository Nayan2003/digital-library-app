'use strict';
const { ipcMain } = require('electron');
const collectionsDb = require('../database/collections');

module.exports = function registerCollectionsIpc() {
  ipcMain.handle('collections:getAll', () => collectionsDb.getAllCollections());
  ipcMain.handle('collections:getById', (_e, id) => collectionsDb.getCollectionById(id));
  ipcMain.handle('collections:create', (_e, data) => collectionsDb.createCollection(data));
  ipcMain.handle('collections:update', (_e, id, fields) => collectionsDb.updateCollection(id, fields));
  ipcMain.handle('collections:delete', (_e, id) => {
    collectionsDb.deleteCollection(id);
    return { success: true };
  });
  ipcMain.handle('collections:addBook', (_e, bookId, collectionId) => {
    collectionsDb.addBookToCollection(bookId, collectionId);
    return { success: true };
  });
  ipcMain.handle('collections:removeBook', (_e, bookId, collectionId) => {
    collectionsDb.removeBookFromCollection(bookId, collectionId);
    return { success: true };
  });
  ipcMain.handle('collections:getBooks', (_e, collectionId) => collectionsDb.getBooksInCollection(collectionId));
  ipcMain.handle('collections:getForBook', (_e, bookId) => collectionsDb.getCollectionsForBook(bookId));
};
