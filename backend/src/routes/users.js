import { Router } from 'express';
import db from '../db/database.js';

const router = Router();

// Get all users
router.get('/', (req, res) => {
  const users = db.prepare(`
    SELECT u.id, u.name, u.avatar, u.created_at,
           us.available_chords, us.sessions_per_day
    FROM users u
    LEFT JOIN user_settings us ON u.id = us.user_id
    ORDER BY u.name
  `).all();
  res.json(users);
});

// Create new user
router.post('/', (req, res) => {
  const { name, avatar, pin } = req.body;

  if (!name) {
    return res.status(400).json({ error: 'Name is required' });
  }

  const result = db.prepare(
    'INSERT INTO users (name, avatar, pin) VALUES (?, ?, ?)'
  ).run(name, avatar || null, pin || null);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(user);
});

// Get single user
router.get('/:id', (req, res) => {
  const user = db.prepare(`
    SELECT u.*, us.chords_per_session, us.max_replays, us.sessions_per_day,
           us.available_chords, us.feedback_duration, us.reminders, us.last_chord_added_date
    FROM users u
    LEFT JOIN user_settings us ON u.id = us.user_id
    WHERE u.id = ?
  `).get(req.params.id);

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  // Parse reminders JSON
  if (user.reminders) {
    user.reminders = JSON.parse(user.reminders);
  }

  res.json(user);
});

// Update user
router.put('/:id', (req, res) => {
  const { name, avatar } = req.body;

  db.prepare(
    'UPDATE users SET name = COALESCE(?, name), avatar = COALESCE(?, avatar) WHERE id = ?'
  ).run(name, avatar, req.params.id);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  res.json(user);
});

// Verify PIN
router.post('/:id/verify-pin', (req, res) => {
  const { pin } = req.body;
  const user = db.prepare('SELECT pin FROM users WHERE id = ?').get(req.params.id);

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  // If no PIN is set, allow access
  if (!user.pin) {
    return res.json({ valid: true });
  }

  res.json({ valid: user.pin === pin });
});

// Get user settings
router.get('/:id/settings', (req, res) => {
  const settings = db.prepare(
    'SELECT * FROM user_settings WHERE user_id = ?'
  ).get(req.params.id);

  if (!settings) {
    return res.status(404).json({ error: 'Settings not found' });
  }

  settings.reminders = JSON.parse(settings.reminders || '[]');
  res.json(settings);
});

// Update user settings
router.put('/:id/settings', (req, res) => {
  const { chords_per_session, max_replays, sessions_per_day, available_chords, feedback_duration, reminders, pin } = req.body;

  // Update settings
  db.prepare(`
    UPDATE user_settings SET
      chords_per_session = COALESCE(?, chords_per_session),
      max_replays = COALESCE(?, max_replays),
      sessions_per_day = COALESCE(?, sessions_per_day),
      available_chords = COALESCE(?, available_chords),
      feedback_duration = COALESCE(?, feedback_duration),
      reminders = COALESCE(?, reminders)
    WHERE user_id = ?
  `).run(
    chords_per_session,
    max_replays,
    sessions_per_day,
    available_chords,
    feedback_duration,
    reminders ? JSON.stringify(reminders) : null,
    req.params.id
  );

  // Update PIN if provided
  if (pin !== undefined) {
    db.prepare('UPDATE users SET pin = ? WHERE id = ?').run(pin || null, req.params.id);
  }

  const settings = db.prepare('SELECT * FROM user_settings WHERE user_id = ?').get(req.params.id);
  settings.reminders = JSON.parse(settings.reminders || '[]');
  res.json(settings);
});

// Get user stats
router.get('/:id/stats', (req, res) => {
  const { period } = req.query; // today, 3days, month, since_last_chord, all
  const userId = req.params.id;

  let dateFilter = '';
  const now = new Date();

  switch (period) {
    case 'today':
      dateFilter = `AND date(started_at) = date('now', 'localtime')`;
      break;
    case '3days':
      dateFilter = `AND started_at >= datetime('now', '-3 days', 'localtime')`;
      break;
    case 'month':
      dateFilter = `AND started_at >= datetime('now', '-1 month', 'localtime')`;
      break;
    case 'since_last_chord':
      const settings = db.prepare('SELECT last_chord_added_date FROM user_settings WHERE user_id = ?').get(userId);
      if (settings?.last_chord_added_date) {
        dateFilter = `AND started_at >= '${settings.last_chord_added_date}'`;
      }
      break;
    default:
      dateFilter = '';
  }

  // Get sessions with stats
  const sessions = db.prepare(`
    SELECT id, status, progress, started_at, completed_at, available_chords
    FROM sessions
    WHERE user_id = ? AND status = 'completed' ${dateFilter}
    ORDER BY started_at DESC
  `).all(userId);

  // Calculate stats
  let totalChords = 0;
  let correctChords = 0;
  const sessionStats = sessions.map(s => {
    const progress = JSON.parse(s.progress || '[]');
    const correct = progress.filter(p => p.correct).length;
    totalChords += progress.length;
    correctChords += correct;
    return {
      id: s.id,
      date: s.started_at,
      total: progress.length,
      correct,
      accuracy: progress.length > 0 ? (correct / progress.length * 100).toFixed(1) : 0,
      availableChords: s.available_chords || null
    };
  });

  // Get chord progression data
  const chordHistory = db.prepare(`
    SELECT available_chords, last_chord_added_date
    FROM user_settings WHERE user_id = ?
  `).get(userId);

  res.json({
    totalSessions: sessions.length,
    totalChords,
    correctChords,
    accuracy: totalChords > 0 ? (correctChords / totalChords * 100).toFixed(1) : 0,
    sessions: sessionStats,
    currentChords: chordHistory?.available_chords || 2
  });
});

// Reset user data (delete sessions, reset settings to defaults)
router.delete('/:id/data', (req, res) => {
  const userId = req.params.id;

  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
  db.prepare(`
    UPDATE user_settings SET
      chords_per_session = 25,
      max_replays = 3,
      sessions_per_day = 4,
      available_chords = 2,
      feedback_duration = 4000,
      last_chord_added_date = NULL,
      reminders = '["11:00","15:00","20:00"]'
    WHERE user_id = ?
  `).run(userId);

  res.json({ success: true });
});

// Get today's progress
router.get('/:id/today', (req, res) => {
  const userId = req.params.id;

  const settings = db.prepare('SELECT sessions_per_day FROM user_settings WHERE user_id = ?').get(userId);
  const sessionsToday = db.prepare(`
    SELECT COUNT(*) as count FROM sessions
    WHERE user_id = ? AND status = 'completed'
    AND date(started_at) = date('now', 'localtime')
  `).get(userId);

  const activeSession = db.prepare(`
    SELECT id FROM sessions
    WHERE user_id = ? AND status IN ('paused', 'in_progress')
    ORDER BY started_at DESC LIMIT 1
  `).get(userId);

  res.json({
    completed: sessionsToday?.count || 0,
    required: settings?.sessions_per_day || 4,
    hasActiveSession: !!activeSession,
    activeSessionId: activeSession?.id
  });
});

export default router;
