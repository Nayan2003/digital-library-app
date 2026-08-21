'use strict';
const { ipcMain } = require('electron');
const { getSetting, setSetting, getAllSettings } = require('../database/settings');

module.exports = function registerSettingsIpc() {
  ipcMain.handle('settings:get', (_e, key) => getSetting(key));
  ipcMain.handle('settings:set', (_e, key, value) => { setSetting(key, value); return { success: true }; });
  ipcMain.handle('settings:getAll', () => getAllSettings());
};
