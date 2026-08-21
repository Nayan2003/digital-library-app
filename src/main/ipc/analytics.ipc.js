'use strict';
const { ipcMain } = require('electron');
const analyticsDb = require('../database/analytics');
const { getReadingDays } = require('../database/sessions');
const { calculateStreaks } = require('../utils/streak');

module.exports = function registerAnalyticsIpc() {
  ipcMain.handle('analytics:getDashboardStats', () => analyticsDb.getDashboardStats());
  ipcMain.handle('analytics:getChartData', (_e, days) => analyticsDb.getReadingChartData(days));
  ipcMain.handle('analytics:getMostReadSections', (_e, limit) => analyticsDb.getMostReadSections(limit));
  ipcMain.handle('analytics:getMostReadBooks', (_e, limit) => analyticsDb.getMostReadBooks(limit));
  ipcMain.handle('analytics:getActivityCalendar', () => analyticsDb.getActivityCalendar());

  ipcMain.handle('analytics:refreshStreak', () => {
    const days = getReadingDays();
    const today = new Date().toISOString().slice(0, 10);
    const streakData = calculateStreaks(days, today);
    analyticsDb.updateStreak(streakData.currentStreak, streakData.longestStreak, streakData.lastReadDate);
    return streakData;
  });
};
