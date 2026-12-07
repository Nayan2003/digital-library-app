'use strict';
const { ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const storage = require('../utils/storage');
const { generateId } = require('../utils/id');
const booksDb = require('../database/books');
const { logActivity, ACTIVITY_TYPES } = require('../database/activity');

async function importPdfPathsIntoVault(filePaths, sectionId) {
  const imported = [];
  const duplicates = [];
  const invalid = [];

  for (const srcPath of filePaths) {
    if (!srcPath || typeof srcPath !== 'string') continue;
    try {
      if (!storage.isValidPdfFile(srcPath)) {
        invalid.push({ path: srcPath, reason: 'Invalid or corrupted PDF' });
        continue;
      }

      const fileHash = await storage.computeFileHash(srcPath);
      const existing = booksDb.findBookByHash(fileHash);
      if (existing) {
        duplicates.push({ path: srcPath, existingBook: existing });
        continue;
      }

      const id = generateId();
      const copied = await storage.copyPdfToVault(srcPath, id);
      const book = booksDb.createBook({
        id,
        sectionId,
        title: copied.title,
        filePath: copied.vaultPath,
        fileName: copied.fileName,
        fileSize: copied.fileSize,
        fileHash: copied.fileHash,
        isManaged: 1,
        originalPath: copied.originalPath,
      });

      logActivity({
        type: ACTIVITY_TYPES.BOOK_ADDED,
        description: `Imported "${book.title}" into library vault`,
        sectionId: book.section_id,
        bookId: book.id,
      });

      imported.push(book);
    } catch (err) {
      invalid.push({ path: srcPath, reason: err.message || 'Import error' });
    }
  }

  return { imported, duplicates, invalid };
}

module.exports = function registerFilesIpc(getWindow) {
  /** Open file picker and return selected PDF path (legacy single select) */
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

  /** Multi-PDF picker + copy directly into managed app vault */
  ipcMain.handle('files:importPdfs', async (_e, sectionId) => {
    const result = await dialog.showOpenDialog(getWindow(), {
      title: 'Import PDF Books',
      filters: [{ name: 'PDF Files', extensions: ['pdf'] }],
      properties: ['openFile', 'multiSelections'],
    });
    if (result.canceled || !result.filePaths.length) {
      return { canceled: true, imported: [], duplicates: [], invalid: [] };
    }
    const summary = await importPdfPathsIntoVault(result.filePaths, sectionId);
    return { canceled: false, ...summary };
  });

  /** Import specific file paths (used for drag-and-drop) into managed app vault */
  ipcMain.handle('files:importPaths', async (_e, filePaths, sectionId) => {
    if (!Array.isArray(filePaths) || !sectionId) {
      return { imported: [], duplicates: [], invalid: [] };
    }
    return importPdfPathsIntoVault(filePaths, sectionId);
  });

  /** Folder picker -> recursive PDF scan -> import into managed app vault */
  ipcMain.handle('files:importFolder', async (_e, sectionId) => {
    const result = await dialog.showOpenDialog(getWindow(), {
      title: 'Select Folder Containing PDFs',
      properties: ['openDirectory'],
    });
    if (result.canceled || !result.filePaths.length) {
      return { canceled: true, imported: [], duplicates: [], invalid: [] };
    }
    const pdfPaths = storage.scanFolderForPdfs(result.filePaths[0]);
    const summary = await importPdfPathsIntoVault(pdfPaths, sectionId);
    return { canceled: false, totalFound: pdfPaths.length, ...summary };
  });

  /** Migrate an existing external-path book into the app's managed vault */
  ipcMain.handle('files:migrateToVault', async (_e, bookId) => {
    const book = booksDb.getBookById(bookId);
    if (!book) throw new Error('Book not found');
    if (book.is_managed) return book;
    if (!fs.existsSync(book.file_path)) throw new Error('Source PDF not found on disk');

    const copied = await storage.copyPdfToVault(book.file_path, book.id);
    return booksDb.updateBook(book.id, {
      file_path: copied.vaultPath,
      file_name: copied.fileName,
      file_size: copied.fileSize,
      file_hash: copied.fileHash,
      is_managed: 1,
      original_path: book.file_path,
    });
  });

  /** Persist a rendered cover thumbnail image into library_covers/ */
  ipcMain.handle('files:saveCover', (_e, bookId, dataUrl) => {
    const coverPath = storage.saveCoverImage(bookId, dataUrl);
    if (coverPath) {
      booksDb.updateBook(bookId, { cover_path: coverPath });
    }
    return coverPath;
  });

  /** Return vault paths & disk usage stats */
  ipcMain.handle('files:getVaultStats', () => storage.getVaultStats());

  /** Open the managed books folder in OS file explorer */
  ipcMain.handle('files:openVaultFolder', () => {
    storage.ensureVaultDirs();
    return shell.openPath(storage.getBooksDir());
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
      defaultPath: `personal-library-backup-${new Date().toISOString().slice(0, 10)}.json`,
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
