-- Users table
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  avatar TEXT,
  pin TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- User settings (per user)
CREATE TABLE IF NOT EXISTS user_settings (
  user_id INTEGER PRIMARY KEY,
  chords_per_session INTEGER DEFAULT 25,
  max_replays INTEGER DEFAULT 3,
  sessions_per_day INTEGER DEFAULT 4,
  available_chords INTEGER DEFAULT 2,
  feedback_duration INTEGER DEFAULT 4000,
  last_chord_added_date DATE,
  reminders TEXT DEFAULT '["11:00","15:00","20:00"]',
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Training sessions
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  status TEXT DEFAULT 'in_progress',
  chords TEXT NOT NULL,
  progress TEXT DEFAULT '[]',
  current_index INTEGER DEFAULT 0,
  replays_used INTEGER DEFAULT 0,
  started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Push subscriptions
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  endpoint TEXT NOT NULL UNIQUE,
  keys TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Create trigger to automatically create settings when user is created
CREATE TRIGGER IF NOT EXISTS create_user_settings
AFTER INSERT ON users
BEGIN
  INSERT INTO user_settings (user_id) VALUES (NEW.id);
END;
