'use strict';
const { ipcMain } = require('electron');
const sectionsDb = require('../database/sections');
const { logActivity, ACTIVITY_TYPES } = require('../database/activity');

module.exports = function registerSectionsIpc() {
  ipcMain.handle('sections:getAll', () => sectionsDb.getAllSections());
  ipcMain.handle('sections:getById', (_e, id) => sectionsDb.getSectionById(id));

  ipcMain.handle('sections:create', (_e, name) => {
    const section = sectionsDb.createSection(name);
    logActivity({
      type: ACTIVITY_TYPES.SECTION_CREATED,
      description: `Created section "${section.name}"`,
      sectionId: section.id,
    });
    return section;
  });

  ipcMain.handle('sections:update', (_e, id, name) => sectionsDb.updateSection(id, name));

  ipcMain.handle('sections:delete', (_e, id, deleteBooks) => {
    const section = sectionsDb.getSectionById(id);
    if (section) {
      logActivity({
        type: ACTIVITY_TYPES.SECTION_DELETED,
        description: `Deleted section "${section.name}"`,
        sectionId: id,
      });
    }
    sectionsDb.deleteSection(id, deleteBooks);
    return { success: true };
  });
};
