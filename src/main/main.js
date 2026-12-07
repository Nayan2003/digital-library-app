'use strict';
const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');

// Database
const { initDb, closeDb, getDbPath } = require('./database/db');
const { startAppSession, endAppSession } = require('./database/sessions');

// IPC Handlers
const registerSectionsIpc = require('./ipc/sections.ipc');
const registerBooksIpc = require('./ipc/books.ipc');
const registerSessionsIpc = require('./ipc/sessions.ipc');
const registerAnalyticsIpc = require('./ipc/analytics.ipc');
const registerActivityIpc = require('./ipc/activity.ipc');
const registerSettingsIpc = require('./ipc/settings.ipc');
const registerFilesIpc = require('./ipc/files.ipc');
const registerCollectionsIpc = require('./ipc/collections.ipc');
const registerGoalsIpc = require('./ipc/goals.ipc');

let mainWindow = null;
let appSessionId = null;

async function createWindow() {
  // Initialize DB before creating window
  await initDb();
  appSessionId = startAppSession();

  // Register all IPC handlers
  registerSectionsIpc();
  registerBooksIpc();
  registerSessionsIpc();
  registerAnalyticsIpc();
  registerActivityIpc();
  registerSettingsIpc();
  registerFilesIpc(() => mainWindow); // pass getter so window is available
  registerCollectionsIpc();
  registerGoalsIpc();

  const iconPath = path.join(__dirname, '../../assets/icon.png');

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    frame: true,
    show: false,
    icon: iconPath,
    backgroundColor: '#0f1117',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  Menu.setApplicationMenu(null);

  const indexPath = path.join(__dirname, '../../src/renderer/index.html');
  mainWindow.loadFile(indexPath);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.setAppUserModelId('com.nayan.personallibrary');

app.whenReady().then(createWindow).catch(err => {
  console.error('Startup error:', err);
});

app.on('before-quit', () => {
  if (appSessionId) {
    endAppSession(appSessionId);
  }
  closeDb();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
