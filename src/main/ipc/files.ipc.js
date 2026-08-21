'use strict';
const { ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');

module.exports = function registerFilesIpc(getWindow) {
  /** Open file picker and return selected PDF path */
  ipcMain.handle('files:selectPdf', async () => {
    const result = await dialog.showOpenDialog(getWindow(), {
      title: 'Select PDF Book',
      filters: [{ name: 'PDF Files', extensions: ['pdf'] }],
      properties: ['openFile'],
    });
    if (result.canceled || !result.filePaths.length) return null;
    const filePath = result.filePaths[0];
    return {
      filePath,
      fileName: path.basename(filePath),
      title: path.basename(filePath, '.pdf'),
    };
  });

  /** Check if a file exists */
  ipcMain.handle('files:exists', (_e, filePath) => {
    try { return fs.existsSync(filePath); } catch { return false; }
  });

  /** Read PDF file as Buffer (for PDF.js) */
  ipcMain.handle('files:readPdf', (_e, filePath) => {
    try {
      if (!fs.existsSync(filePath)) return null;
      return fs.readFileSync(filePath);
    } catch (err) {
      console.error('Error reading PDF:', err);
      return null;
    }
  });

  /** Show file in explorer */
  ipcMain.handle('files:showInExplorer', (_e, filePath) => {
    shell.showItemInFolder(filePath);
  });

  /** Select new path for a missing file */
  ipcMain.handle('files:relocate', async () => {
    const result = await dialog.showOpenDialog(getWindow(), {
      title: 'Locate PDF File',
      filters: [{ name: 'PDF Files', extensions: ['pdf'] }],
      properties: ['openFile'],
    });
    if (result.canceled || !result.filePaths.length) return null;
    return result.filePaths[0];
  });

  /** Export data as JSON */
  ipcMain.handle('files:exportData', async (_e, data) => {
    const result = await dialog.showSaveDialog(getWindow(), {
      title: 'Export Library Data',
      defaultPath: `personal-library-backup-${new Date().toISOString().slice(0,10)}.json`,
      filters: [{ name: 'JSON Files', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePath) return false;
    fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2), 'utf8');
    return true;
  });

  /** Import data from JSON */
  ipcMain.handle('files:importData', async () => {
    const result = await dialog.showOpenDialog(getWindow(), {
      title: 'Import Library Data',
      filters: [{ name: 'JSON Files', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (result.canceled || !result.filePaths.length) return null;
    try {
      const raw = fs.readFileSync(result.filePaths[0], 'utf8');
      return JSON.parse(raw);
    } catch {
      return null;
    }
  });

  /** Get storage info */
  ipcMain.handle('files:getStorageInfo', (_e, dbPath) => {
    try {
      const stat = fs.statSync(dbPath);
      return { size: stat.size };
    } catch { return { size: 0 }; }
  });
};
