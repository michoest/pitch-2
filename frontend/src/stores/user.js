import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '../services/api'

export const useUserStore = defineStore('user', () => {
  const currentUser = ref(JSON.parse(localStorage.getItem('currentUser') || 'null'))
  const users = ref([])
  const todayProgress = ref({ completed: 0, required: 4, hasPausedSession: false })

  const isLoggedIn = computed(() => !!currentUser.value)

  async function fetchUsers() {
    users.value = await api.getUsers()
  }

  async function selectUser(user) {
    // Fetch full user details (including pin, settings)
    const fullUser = await api.getUser(user.id)
    currentUser.value = fullUser
    localStorage.setItem('currentUser', JSON.stringify(fullUser))
    await fetchTodayProgress()
  }

  function logout() {
    currentUser.value = null
    localStorage.removeItem('currentUser')
  }

  async function fetchTodayProgress() {
    if (currentUser.value) {
      todayProgress.value = await api.getTodayProgress(currentUser.value.id)
    }
  }

  async function verifyPin(pin) {
    if (!currentUser.value) return false
    const result = await api.verifyPin(currentUser.value.id, pin)
    return result.valid
  }

  async function updateSettings(settings) {
    if (!currentUser.value) return
    await api.updateSettings(currentUser.value.id, settings)
    // Refresh user data
    const updatedUser = await api.getUser(currentUser.value.id)
    currentUser.value = updatedUser
    localStorage.setItem('currentUser', JSON.stringify(updatedUser))
  }

  return {
    currentUser,
    users,
    todayProgress,
    isLoggedIn,
    fetchUsers,
    selectUser,
    logout,
    fetchTodayProgress,
    verifyPin,
    updateSettings
  }
})
