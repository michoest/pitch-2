import { Router } from 'express';
import db from '../db/database.js';

const router = Router();

// Chord data
const CHORDS = [
  { number: 1, name: 'CEG', image: 'images_bagger.webp', audio: 'chords_c_1.mp3' },
  { number: 2, name: 'CFA', image: 'images_benjamin.webp', audio: 'chords_f_2.mp3' },
  { number: 3, name: 'HDG', image: 'images_blau.webp', audio: 'chords_g_3.mp3' },
  { number: 4, name: 'ACF', image: 'images_ei.webp', audio: 'chords_f_4.mp3' },
  { number: 5, name: 'DGH', image: 'images_katze.webp', audio: 'chords_g_5.mp3' },
  { number: 6, name: 'EGC', image: 'images_gespenst.webp', audio: 'chords_c_6.mp3' },
  { number: 7, name: 'FAC', image: 'images_hund.webp', audio: 'chords_f_7.mp3' },
  { number: 8, name: 'GHD', image: 'images_löwe.webp', audio: 'chords_g_8.mp3' },
  { number: 9, name: 'GCE', image: 'images_papagei.webp', audio: 'chords_c_9.mp3' },
  { number: 10, name: 'AC#E', image: 'images_bibi.webp', audio: 'chords_a_10.mp3' },
  { number: 11, name: 'DF#A', image: 'images_fisch.webp', audio: 'chords_d_11.mp3' },
  { number: 12, name: 'EG#H', image: 'images_eule.webp', audio: 'chords_e_12.mp3' },
  { number: 13, name: 'BDF', image: 'images_jim.webp', audio: 'chords_b_13.mp3' },
  { number: 14, name: 'EsGB', image: 'images_engel.webp', audio: 'chords_eb_14.mp3' }
];

// Get all chords info
router.get('/chords', (req, res) => {
  res.json(CHORDS);
});

// Start new session for user
router.post('/users/:userId/sessions', (req, res) => {
  const userId = req.params.userId;

  // Get user settings
  const settings = db.prepare(
    'SELECT chords_per_session, available_chords FROM user_settings WHERE user_id = ?'
  ).get(userId);

  if (!settings) {
    return res.status(404).json({ error: 'User settings not found' });
  }

  // Abandon any existing in-progress or paused sessions
  db.prepare(`
    UPDATE sessions SET status = 'abandoned'
    WHERE user_id = ? AND status IN ('in_progress', 'paused')
  `).run(userId);

  // Generate random chord sequence
  const chordSequence = [];
  for (let i = 0; i < settings.chords_per_session; i++) {
    const randomIndex = Math.floor(Math.random() * settings.available_chords);
    chordSequence.push(randomIndex);
  }

  // Create session
  const result = db.prepare(`
    INSERT INTO sessions (user_id, chords, status, available_chords)
    VALUES (?, ?, 'in_progress', ?)
  `).run(userId, JSON.stringify(chordSequence), settings.available_chords);

  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(result.lastInsertRowid);
  session.chords = JSON.parse(session.chords);
  session.progress = JSON.parse(session.progress);

  // Add chord details for the available chords
  session.availableChords = CHORDS.slice(0, settings.available_chords);

  res.status(201).json(session);
});

// Get user's sessions
router.get('/users/:userId/sessions', (req, res) => {
  const sessions = db.prepare(`
    SELECT * FROM sessions WHERE user_id = ?
    ORDER BY started_at DESC
  `).all(req.params.userId);

  sessions.forEach(s => {
    s.chords = JSON.parse(s.chords);
    s.progress = JSON.parse(s.progress);
  });

  res.json(sessions);
});

// Get single session
router.get('/sessions/:id', (req, res) => {
  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(req.params.id);

  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  session.chords = JSON.parse(session.chords);
  session.progress = JSON.parse(session.progress);

  // Get available chords for this user
  const settings = db.prepare(
    'SELECT available_chords FROM user_settings WHERE user_id = ?'
  ).get(session.user_id);

  session.availableChords = CHORDS.slice(0, settings?.available_chords || 2);

  res.json(session);
});

// Update session (submit answer, pause, resume)
router.put('/sessions/:id', (req, res) => {
  const { action, selectedChord, replaysUsed } = req.body;
  const sessionId = req.params.id;

  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const chords = JSON.parse(session.chords);
  let progress = JSON.parse(session.progress);
  let status = session.status;
  let currentIndex = session.current_index;
  let totalReplays = session.replays_used;

  switch (action) {
    case 'answer':
      // Record the answer
      const correctChord = chords[currentIndex];
      const isCorrect = selectedChord === correctChord;

      progress.push({
        chord: correctChord,
        selected: selectedChord,
        correct: isCorrect,
        replaysUsed: replaysUsed || 0
      });

      currentIndex++;
      totalReplays += replaysUsed || 0;

      // Check if session is complete
      if (currentIndex >= chords.length) {
        status = 'completed';
      }
      break;

    case 'pause':
      status = 'paused';
      break;

    case 'resume':
      status = 'in_progress';
      break;

    default:
      return res.status(400).json({ error: 'Invalid action' });
  }

  // Update session
  db.prepare(`
    UPDATE sessions SET
      progress = ?,
      current_index = ?,
      status = ?,
      replays_used = ?,
      completed_at = CASE WHEN ? = 'completed' THEN datetime('now') ELSE completed_at END
    WHERE id = ?
  `).run(
    JSON.stringify(progress),
    currentIndex,
    status,
    totalReplays,
    status,
    sessionId
  );

  // Check for chord progression after completing a session
  if (status === 'completed') {
    checkChordProgression(session.user_id);
  }

  const updatedSession = db.prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
  updatedSession.chords = JSON.parse(updatedSession.chords);
  updatedSession.progress = JSON.parse(updatedSession.progress);

  // Get available chords
  const settings = db.prepare(
    'SELECT available_chords FROM user_settings WHERE user_id = ?'
  ).get(session.user_id);
  updatedSession.availableChords = CHORDS.slice(0, settings?.available_chords || 2);

  res.json(updatedSession);
});

// Check if user is eligible for a new chord
function checkChordProgression(userId) {
  const settings = db.prepare(`
    SELECT available_chords, last_chord_added_date, sessions_per_day
    FROM user_settings WHERE user_id = ?
  `).get(userId);

  if (!settings || settings.available_chords >= 14) {
    return; // Already at max chords
  }

  const lastAddedDate = settings.last_chord_added_date
    ? new Date(settings.last_chord_added_date)
    : null;

  // Check if 14 days have passed since last chord was added
  if (lastAddedDate) {
    const daysSinceLastAdd = Math.floor((Date.now() - lastAddedDate.getTime()) / (1000 * 60 * 60 * 24));
    if (daysSinceLastAdd < 14) {
      return; // Not enough time has passed
    }
  }

  // Check if all sessions were completed each day for 14 days
  const sessionsCheck = db.prepare(`
    SELECT date(started_at) as day, COUNT(*) as count
    FROM sessions
    WHERE user_id = ? AND status = 'completed'
    AND started_at >= datetime('now', '-14 days')
    GROUP BY date(started_at)
  `).all(userId);

  if (sessionsCheck.length < 14) {
    return; // Not enough days with sessions
  }

  const allDaysComplete = sessionsCheck.every(day => day.count >= settings.sessions_per_day);
  if (!allDaysComplete) {
    return; // Some days didn't have enough sessions
  }

  // Check for no mistakes in the last 2 days
  const recentSessions = db.prepare(`
    SELECT progress FROM sessions
    WHERE user_id = ? AND status = 'completed'
    AND started_at >= datetime('now', '-2 days')
  `).all(userId);

  const hasRecentMistakes = recentSessions.some(s => {
    const progress = JSON.parse(s.progress);
    return progress.some(p => !p.correct);
  });

  if (hasRecentMistakes) {
    return; // Has mistakes in last 2 days
  }

  // All conditions met - add new chord!
  db.prepare(`
    UPDATE user_settings SET
      available_chords = available_chords + 1,
      last_chord_added_date = date('now')
    WHERE user_id = ?
  `).run(userId);
}

export default router;
