import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const db = new Database(join(__dirname, '../../data.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize schema
const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf-8');
db.exec(schema);

// Migrations for existing databases
try {
  db.exec('ALTER TABLE user_settings ADD COLUMN feedback_duration INTEGER DEFAULT 4000');
} catch (e) {
  // Column already exists
}

try {
  db.exec('ALTER TABLE sessions ADD COLUMN available_chords INTEGER');
} catch (e) {
  // Column already exists
}

export default db;
