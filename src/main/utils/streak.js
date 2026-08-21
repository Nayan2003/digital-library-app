'use strict';

/**
 * Calculate current and longest streaks from an array of date strings (YYYY-MM-DD)
 * @param {string[]} readingDays - Array of unique dates when reading happened
 * @param {string} today - Today's date string YYYY-MM-DD
 * @returns {{ currentStreak: number, longestStreak: number, lastReadDate: string|null }}
 */
function calculateStreaks(readingDays, today) {
  if (!readingDays || readingDays.length === 0) {
    return { currentStreak: 0, longestStreak: 0, lastReadDate: null };
  }

  // Sort ascending
  const sorted = [...new Set(readingDays)].sort();
  const last = sorted[sorted.length - 1];

  // Compute longest streak
  let longest = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i - 1]);
    const curr = new Date(sorted[i]);
    const diff = (curr - prev) / (1000 * 60 * 60 * 24);
    if (diff === 1) {
      current++;
      if (current > longest) longest = current;
    } else {
      current = 1;
    }
  }

  // Compute current streak (must include today or yesterday)
  const todayDate = new Date(today);
  const lastDate = new Date(last);
  const diffToToday = Math.round((todayDate - lastDate) / (1000 * 60 * 60 * 24));

  let currentStreak = 0;
  if (diffToToday <= 1) {
    // Walk backward from last date
    currentStreak = 1;
    for (let i = sorted.length - 2; i >= 0; i--) {
      const d1 = new Date(sorted[i + 1]);
      const d0 = new Date(sorted[i]);
      const diff = Math.round((d1 - d0) / (1000 * 60 * 60 * 24));
      if (diff === 1) {
        currentStreak++;
      } else {
        break;
      }
    }
  }

  return {
    currentStreak,
    longestStreak: Math.max(longest, currentStreak),
    lastReadDate: last || null,
  };
}

module.exports = { calculateStreaks };
