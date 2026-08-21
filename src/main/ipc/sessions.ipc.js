'use strict';
const { ipcMain } = require('electron');
const sessionsDb = require('../database/sessions');

module.exports = function registerSessionsIpc() {
  // App sessions
  ipcMain.handle('sessions:startApp', (_e, id) => { /* started from main.js */ });
  ipcMain.handle('sessions:endApp', (_e, id) => sessionsDb.endAppSession(id));

  // Reading sessions
  ipcMain.handle('sessions:startReading', (_e, bookId, startingPage) => {
    return sessionsDb.startReadingSession(bookId, startingPage);
  });
  ipcMain.handle('sessions:endReading', (_e, sessionId, endingPage) => {
    return sessionsDb.endReadingSession(sessionId, endingPage);
  });
  ipcMain.handle('sessions:updatePage', (_e, sessionId, page) => {
    sessionsDb.updateReadingSessionPage(sessionId, page);
    return { success: true };
  });

  // Analytics data
  ipcMain.handle('sessions:getDailyReadingTime', (_e, days) => sessionsDb.getDailyReadingTime(days));
  ipcMain.handle('sessions:getDailyAppUsage', (_e, days) => sessionsDb.getDailyAppUsage(days));
  ipcMain.handle('sessions:getDayActivity', (_e, dateStr) => sessionsDb.getDayActivity(dateStr));
  ipcMain.handle('sessions:getReadingDays', () => sessionsDb.getReadingDays());
  ipcMain.handle('sessions:getForBook', (_e, bookId) => sessionsDb.getReadingSessionsForBook(bookId));
};
