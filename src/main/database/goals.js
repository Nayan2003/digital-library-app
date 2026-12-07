'use strict';
const { getDb } = require('./db');
const { generateId } = require('../utils/id');

function getAllGoals() {
  return getDb().prepare('SELECT * FROM reading_goals ORDER BY created_at ASC').all();
}

function upsertGoal({ type, targetMinutes = 0, targetPages = 0, isActive = 1 }) {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM reading_goals WHERE type = ?').get(type);
  const now = Date.now();
  if (existing) {
    db.prepare(`
      UPDATE reading_goals
      SET target_minutes = ?, target_pages = ?, is_active = ?, updated_at = ?
      WHERE type = ?
    `).run(targetMinutes, targetPages, isActive ? 1 : 0, now, type);
    return db.prepare('SELECT * FROM reading_goals WHERE type = ?').get(type);
  }
  const id = generateId();
  db.prepare(`
    INSERT INTO reading_goals (id, type, target_minutes, target_pages, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, type, targetMinutes, targetPages, isActive ? 1 : 0, now, now);
  return db.prepare('SELECT * FROM reading_goals WHERE id = ?').get(id);
}

function getPeriodCutoff(type) {
  const now = new Date();
  if (type === 'weekly') {
    const day = now.getDay(); // 0 = Sun
    const start = new Date(now);
    start.setDate(now.getDate() - day);
    start.setHours(0, 0, 0, 0);
    return start.getTime();
  }
  if (type === 'monthly') {
    return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  }
  // daily default
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return start.getTime();
}

function getGoalsProgress() {
  const db = getDb();
  const goals = getAllGoals();
  return goals.map(goal => {
    const cutoff = getPeriodCutoff(goal.type);
    const stats = db.prepare(`
      SELECT COALESCE(SUM(duration), 0) as seconds, COALESCE(SUM(pages_read), 0) as pages
      FROM reading_sessions
      WHERE started_at >= ? AND ended_at IS NOT NULL
    `).get(cutoff);

    const minutesDone = Math.round((stats?.seconds || 0) / 60);
    const pagesDone = stats?.pages || 0;
    const minPct = goal.target_minutes > 0 ? Math.min(100, Math.round((minutesDone / goal.target_minutes) * 100)) : 0;
    const pagePct = goal.target_pages > 0 ? Math.min(100, Math.round((pagesDone / goal.target_pages) * 100)) : 0;

    return {
      ...goal,
      minutesDone,
      pagesDone,
      minutesPercent: minPct,
      pagesPercent: pagePct,
    };
  });
}

module.exports = { getAllGoals, upsertGoal, getGoalsProgress };
