'use strict';
const { ipcMain } = require('electron');
const { getRecentActivity, clearActivity } = require('../database/activity');

module.exports = function registerActivityIpc() {
  ipcMain.handle('activity:getRecent', (_e, limit) => getRecentActivity(limit || 100));
  ipcMain.handle('activity:clear', () => { clearActivity(); return { success: true }; });
};
