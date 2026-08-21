'use strict';
const { contextBridge, ipcRenderer } = require('electron');

// Expose a secure, typed API to the renderer process
contextBridge.exposeInMainWorld('api', {
  // ─── Sections ──────────────────────────────────────────────────────
  sections: {
    getAll: () => ipcRenderer.invoke('sections:getAll'),
    getById: (id) => ipcRenderer.invoke('sections:getById', id),
    create: (name) => ipcRenderer.invoke('sections:create', name),
    update: (id, name) => ipcRenderer.invoke('sections:update', id, name),
    delete: (id, deleteBooks) => ipcRenderer.invoke('sections:delete', id, deleteBooks),
  },

  // ─── Books ─────────────────────────────────────────────────────────
  books: {
    getBySection: (sectionId) => ipcRenderer.invoke('books:getBySection', sectionId),
    getById: (id) => ipcRenderer.invoke('books:getById', id),
    getAll: () => ipcRenderer.invoke('books:getAll'),
    search: (query) => ipcRenderer.invoke('books:search', query),
    create: (data) => ipcRenderer.invoke('books:create', data),
    update: (id, fields) => ipcRenderer.invoke('books:update', id, fields),
    updateProgress: (id, currentPage, totalPages) => ipcRenderer.invoke('books:updateProgress', id, currentPage, totalPages),
    recordOpened: (id) => ipcRenderer.invoke('books:recordOpened', id),
    addReadingTime: (id, seconds) => ipcRenderer.invoke('books:addReadingTime', id, seconds),
    markCompleted: (id, completed) => ipcRenderer.invoke('books:markCompleted', id, completed),
    delete: (id) => ipcRenderer.invoke('books:delete', id),
    addBookmark: (bookId, page, note) => ipcRenderer.invoke('books:addBookmark', bookId, page, note),
    getBookmarks: (bookId) => ipcRenderer.invoke('books:getBookmarks', bookId),
    deleteBookmark: (id) => ipcRenderer.invoke('books:deleteBookmark', id),
  },

  // ─── Sessions ──────────────────────────────────────────────────────
  sessions: {
    startReading: (bookId, startingPage) => ipcRenderer.invoke('sessions:startReading', bookId, startingPage),
    endReading: (sessionId, endingPage) => ipcRenderer.invoke('sessions:endReading', sessionId, endingPage),
    updatePage: (sessionId, page) => ipcRenderer.invoke('sessions:updatePage', sessionId, page),
    getDailyReadingTime: (days) => ipcRenderer.invoke('sessions:getDailyReadingTime', days),
    getDailyAppUsage: (days) => ipcRenderer.invoke('sessions:getDailyAppUsage', days),
    getDayActivity: (dateStr) => ipcRenderer.invoke('sessions:getDayActivity', dateStr),
    getReadingDays: () => ipcRenderer.invoke('sessions:getReadingDays'),
    getForBook: (bookId) => ipcRenderer.invoke('sessions:getForBook', bookId),
  },

  // ─── Analytics ─────────────────────────────────────────────────────
  analytics: {
    getDashboardStats: () => ipcRenderer.invoke('analytics:getDashboardStats'),
    getChartData: (days) => ipcRenderer.invoke('analytics:getChartData', days),
    getMostReadSections: (limit) => ipcRenderer.invoke('analytics:getMostReadSections', limit),
    getMostReadBooks: (limit) => ipcRenderer.invoke('analytics:getMostReadBooks', limit),
    getActivityCalendar: () => ipcRenderer.invoke('analytics:getActivityCalendar'),
    refreshStreak: () => ipcRenderer.invoke('analytics:refreshStreak'),
  },

  // ─── Activity ──────────────────────────────────────────────────────
  activity: {
    getRecent: (limit) => ipcRenderer.invoke('activity:getRecent', limit),
    clear: () => ipcRenderer.invoke('activity:clear'),
  },

  // ─── Settings ──────────────────────────────────────────────────────
  settings: {
    get: (key) => ipcRenderer.invoke('settings:get', key),
    set: (key, value) => ipcRenderer.invoke('settings:set', key, value),
    getAll: () => ipcRenderer.invoke('settings:getAll'),
  },

  // ─── Files ─────────────────────────────────────────────────────────
  files: {
    selectPdf: () => ipcRenderer.invoke('files:selectPdf'),
    exists: (filePath) => ipcRenderer.invoke('files:exists', filePath),
    readPdf: (filePath) => ipcRenderer.invoke('files:readPdf', filePath),
    showInExplorer: (filePath) => ipcRenderer.invoke('files:showInExplorer', filePath),
    relocate: () => ipcRenderer.invoke('files:relocate'),
    exportData: (data) => ipcRenderer.invoke('files:exportData', data),
    importData: () => ipcRenderer.invoke('files:importData'),
    getStorageInfo: (dbPath) => ipcRenderer.invoke('files:getStorageInfo', dbPath),
  },
});
