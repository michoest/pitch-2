import express from 'express';
import cors from 'cors';
import usersRouter from './routes/users.js';
import sessionsRouter from './routes/sessions.js';
import notificationsRouter from './routes/notifications.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: [
    'https://pitch.michoest.com',
    'http://localhost:5173'
  ]
}));
app.use(express.json());

// Routes
app.use('/api/users', usersRouter);
app.use('/api', sessionsRouter);
app.use('/api/notifications', notificationsRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
