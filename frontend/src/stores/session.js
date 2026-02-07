import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '../services/api'

export const useSessionStore = defineStore('session', () => {
  const currentSession = ref(null)
  const replaysUsedThisChord = ref(0)
  const isPlaying = ref(false)

  const currentChordIndex = computed(() => currentSession.value?.current_index || 0)

  const currentChord = computed(() => {
    if (!currentSession.value) return null
    const chordIndex = currentSession.value.chords[currentChordIndex.value]
    return currentSession.value.availableChords[chordIndex]
  })

  const progress = computed(() => ({
    current: currentChordIndex.value + 1,
    total: currentSession.value?.chords.length || 0
  }))

  const isComplete = computed(() => currentSession.value?.status === 'completed')

  const sessionResults = computed(() => {
    if (!currentSession.value) return null
    const progress = currentSession.value.progress || []
    const correct = progress.filter(p => p.correct).length
    return {
      total: progress.length,
      correct,
      incorrect: progress.length - correct,
      accuracy: progress.length > 0 ? Math.round((correct / progress.length) * 100) : 0
    }
  })

  async function startSession(userId) {
    currentSession.value = await api.startSession(userId)
    replaysUsedThisChord.value = 0
    return currentSession.value
  }

  async function resumeSession(sessionId) {
    currentSession.value = await api.getSession(sessionId)
    replaysUsedThisChord.value = 0
    return currentSession.value
  }

  async function submitAnswer(selectedChordIndex) {
    if (!currentSession.value) return

    const result = await api.updateSession(currentSession.value.id, {
      action: 'answer',
      selectedChord: selectedChordIndex,
      replaysUsed: replaysUsedThisChord.value
    })

    currentSession.value = result
    replaysUsedThisChord.value = 0
    return result
  }

  async function pauseSession() {
    if (!currentSession.value) return

    const result = await api.updateSession(currentSession.value.id, {
      action: 'pause'
    })

    currentSession.value = result
    return result
  }

  function incrementReplay() {
    replaysUsedThisChord.value++
  }

  function clearSession() {
    currentSession.value = null
    replaysUsedThisChord.value = 0
  }

  return {
    currentSession,
    replaysUsedThisChord,
    isPlaying,
    currentChordIndex,
    currentChord,
    progress,
    isComplete,
    sessionResults,
    startSession,
    resumeSession,
    submitAnswer,
    pauseSession,
    incrementReplay,
    clearSession
  }
})
