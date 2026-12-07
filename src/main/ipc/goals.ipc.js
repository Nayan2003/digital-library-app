'use strict';
const { ipcMain } = require('electron');
const goalsDb = require('../database/goals');

module.exports = function registerGoalsIpc() {
  ipcMain.handle('goals:getAll', () => goalsDb.getAllGoals());
  ipcMain.handle('goals:upsert', (_e, data) => goalsDb.upsertGoal(data));
  ipcMain.handle('goals:getProgress', () => goalsDb.getGoalsProgress());
};
