const API_BASE = import.meta.env.VITE_API_URL || '/api'

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    ...options
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }))
    throw new Error(error.error || 'Request failed')
  }

  return response.json()
}

export default {
  // Users
  getUsers: () => request('/users'),
  getUser: (id) => request(`/users/${id}`),
  createUser: (data) => request('/users', { method: 'POST', body: JSON.stringify(data) }),
  updateUser: (id, data) => request(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  verifyPin: (id, pin) => request(`/users/${id}/verify-pin`, { method: 'POST', body: JSON.stringify({ pin }) }),

  // Settings
  getSettings: (userId) => request(`/users/${userId}/settings`),
  updateSettings: (userId, data) => request(`/users/${userId}/settings`, { method: 'PUT', body: JSON.stringify(data) }),

  // Sessions
  startSession: (userId) => request(`/users/${userId}/sessions`, { method: 'POST' }),
  getSessions: (userId) => request(`/users/${userId}/sessions`),
  getSession: (id) => request(`/sessions/${id}`),
  updateSession: (id, data) => request(`/sessions/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  // Data
  resetUserData: (userId) => request(`/users/${userId}/data`, { method: 'DELETE' }),

  // Stats
  getStats: (userId, period) => request(`/users/${userId}/stats?period=${period || 'all'}`),
  getTodayProgress: (userId) => request(`/users/${userId}/today`),

  // Chords
  getChords: () => request('/chords'),

  // Push notifications
  getVapidPublicKey: () => request('/notifications/vapid-public-key'),
  subscribePush: (userId, subscription) => request(`/notifications/users/${userId}/push-subscription`, {
    method: 'POST',
    body: JSON.stringify(subscription)
  }),
  unsubscribePush: (userId, endpoint) => request(`/notifications/users/${userId}/push-subscription`, {
    method: 'DELETE',
    body: JSON.stringify({ endpoint })
  })
}
