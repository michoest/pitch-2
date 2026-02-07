import { Router } from 'express';
import webpush from 'web-push';
import db from '../db/database.js';

const router = Router();

// Configure web-push with VAPID keys
// Generate keys with: npx web-push generate-vapid-keys
const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || 'BDummyPublicKeyForDevelopmentPurposesOnly12345678901234567890';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || 'dummyPrivateKeyForDevelopmentOnly1234567890';

try {
  webpush.setVapidDetails(
    'mailto:pitch@example.com',
    VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY
  );
} catch (e) {
  console.warn('Invalid VAPID keys, push notifications disabled');
}

// Get VAPID public key
router.get('/vapid-public-key', (req, res) => {
  res.json({ publicKey: VAPID_PUBLIC_KEY });
});

// Subscribe to push notifications
router.post('/users/:userId/push-subscription', (req, res) => {
  const { endpoint, keys } = req.body;
  const userId = req.params.userId;

  if (!endpoint || !keys) {
    return res.status(400).json({ error: 'Invalid subscription' });
  }

  // Remove existing subscription for this endpoint
  db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);

  // Add new subscription
  db.prepare(`
    INSERT INTO push_subscriptions (user_id, endpoint, keys)
    VALUES (?, ?, ?)
  `).run(userId, endpoint, JSON.stringify(keys));

  res.status(201).json({ success: true });
});

// Unsubscribe from push notifications
router.delete('/users/:userId/push-subscription', (req, res) => {
  const { endpoint } = req.body;

  if (endpoint) {
    db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
  } else {
    db.prepare('DELETE FROM push_subscriptions WHERE user_id = ?').run(req.params.userId);
  }

  res.json({ success: true });
});

// Send reminder to user (internal use)
export async function sendReminder(userId, message) {
  const subscriptions = db.prepare(
    'SELECT * FROM push_subscriptions WHERE user_id = ?'
  ).all(userId);

  const payload = JSON.stringify({
    title: 'Pitch Training',
    body: message,
    icon: '/images/start.png'
  });

  const results = await Promise.allSettled(
    subscriptions.map(sub => {
      const pushSubscription = {
        endpoint: sub.endpoint,
        keys: JSON.parse(sub.keys)
      };
      return webpush.sendNotification(pushSubscription, payload);
    })
  );

  // Clean up invalid subscriptions
  results.forEach((result, index) => {
    if (result.status === 'rejected' && result.reason?.statusCode === 410) {
      db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(subscriptions[index].id);
    }
  });

  return results.filter(r => r.status === 'fulfilled').length;
}

// Check reminders (called by cron job or manually)
router.post('/check-reminders', async (req, res) => {
  const now = new Date();
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  // Get all users with their settings
  const users = db.prepare(`
    SELECT u.id, u.name, us.reminders, us.sessions_per_day
    FROM users u
    JOIN user_settings us ON u.id = us.user_id
  `).all();

  let notificationsSent = 0;

  for (const user of users) {
    const reminders = JSON.parse(user.reminders || '[]');

    // Check if current time matches any reminder
    const matchingReminder = reminders.find(r => {
      const reminderTime = r.split(':');
      return parseInt(reminderTime[0]) === now.getHours() &&
             Math.abs(parseInt(reminderTime[1]) - now.getMinutes()) < 15;
    });

    if (matchingReminder) {
      // Check sessions completed today
      const sessionsToday = db.prepare(`
        SELECT COUNT(*) as count FROM sessions
        WHERE user_id = ? AND status = 'completed'
        AND date(started_at) = date('now', 'localtime')
      `).get(user.id);

      if (sessionsToday.count < user.sessions_per_day) {
        const remaining = user.sessions_per_day - sessionsToday.count;
        const sent = await sendReminder(
          user.id,
          `Hey ${user.name}! Du hast noch ${remaining} Übung${remaining > 1 ? 'en' : ''} übrig!`
        );
        notificationsSent += sent;
      }
    }
  }

  res.json({ notificationsSent });
});

export default router;
