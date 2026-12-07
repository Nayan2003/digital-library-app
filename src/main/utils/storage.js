'use strict';
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { app } = require('electron');

function getVaultRoot() {
  return app.getPath('userData');
}

function getBooksDir() {
  return path.join(getVaultRoot(), 'library_books');
}

function getCoversDir() {
  return path.join(getVaultRoot(), 'library_covers');
}

/** Ensure vault directories exist. */
function ensureVaultDirs() {
  for (const dir of [getBooksDir(), getCoversDir()]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

/** Check whether a file has a valid PDF magic header (%PDF-). */
function isValidPdfFile(filePath) {
  try {
    if (!fs.existsSync(filePath)) return false;
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size < 5) return false;
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(5);
    fs.readSync(fd, buf, 0, 5, 0);
    fs.closeSync(fd);
    return buf.toString('ascii') === '%PDF-';
  } catch {
    return false;
  }
}

/** Compute SHA-256 hash of a file without loading it all into memory. */
function computeFileHash(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function sanitizeFileName(name) {
  return name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();
}

/**
 * Copy a PDF into the app's managed `library_books/` vault.
 * Returns metadata needed for DB storage.
 */
async function copyPdfToVault(sourcePath, bookId) {
  ensureVaultDirs();
  if (!isValidPdfFile(sourcePath)) {
    throw new Error('Invalid or corrupted PDF file');
  }

  const stat = fs.statSync(sourcePath);
  const fileHash = await computeFileHash(sourcePath);
  const baseName = sanitizeFileName(path.basename(sourcePath, path.extname(sourcePath))) || 'book';
  const storedName = `${bookId}_${baseName}.pdf`;
  const destPath = path.join(getBooksDir(), storedName);

  fs.copyFileSync(sourcePath, destPath);

  return {
    vaultPath: destPath,
    fileName: path.basename(sourcePath),
    title: baseName,
    fileSize: stat.size,
    fileHash,
    originalPath: sourcePath,
  };
}

/** Safely remove a managed PDF only if it lives inside `library_books/`. */
function deleteManagedPdf(filePath) {
  if (!filePath) return false;
  try {
    const booksDir = path.resolve(getBooksDir());
    const target = path.resolve(filePath);
    if (target.startsWith(booksDir + path.sep) && fs.existsSync(target)) {
      fs.unlinkSync(target);
      return true;
    }
  } catch (err) {
    console.warn('[Storage] Failed to delete managed PDF:', err);
  }
  return false;
}

/** Persist a rendered PDF cover data URL (JPEG/PNG) into `library_covers/`. */
function saveCoverImage(bookId, dataUrl) {
  if (!bookId || !dataUrl || typeof dataUrl !== 'string') return null;
  ensureVaultDirs();
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
  if (!match) return null;
  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const dest = path.join(getCoversDir(), `${bookId}.${ext}`);
  fs.writeFileSync(dest, Buffer.from(match[2], 'base64'));
  return dest;
}

function deleteCoverImage(coverPath) {
  if (!coverPath) return;
  try {
    const coversDir = path.resolve(getCoversDir());
    const target = path.resolve(coverPath);
    if (target.startsWith(coversDir + path.sep) && fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
  } catch {}
}

/** Recursively find all .pdf files inside a directory. */
function scanFolderForPdfs(dirPath, results = []) {
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        scanFolderForPdfs(full, results);
      } else if (entry.isFile() && path.extname(entry.name).toLowerCase() === '.pdf') {
        results.push(full);
      }
    }
  } catch {}
  return results;
}

/** Get vault path and total disk space used by managed PDFs. */
function getVaultStats() {
  ensureVaultDirs();
  let totalBytes = 0;
  let fileCount = 0;
  try {
    for (const f of fs.readdirSync(getBooksDir())) {
      const p = path.join(getBooksDir(), f);
      const st = fs.statSync(p);
      if (st.isFile()) {
        totalBytes += st.size;
        fileCount += 1;
      }
    }
  } catch {}
  return {
    booksDir: getBooksDir(),
    coversDir: getCoversDir(),
    fileCount,
    totalBytes,
  };
}

module.exports = {
  getBooksDir,
  getCoversDir,
  ensureVaultDirs,
  isValidPdfFile,
  computeFileHash,
  copyPdfToVault,
  deleteManagedPdf,
  saveCoverImage,
  deleteCoverImage,
  scanFolderForPdfs,
  getVaultStats,
};
