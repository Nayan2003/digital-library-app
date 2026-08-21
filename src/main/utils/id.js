'use strict';
const { randomUUID } = require('crypto');

/**
 * Generate a cryptographically random UUID v4
 * @returns {string}
 */
function generateId() {
  return randomUUID();
}

module.exports = { generateId };
