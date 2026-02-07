<template>
  <v-container fluid class="fill-height pa-0">
    <!-- Session in progress -->
    <template v-if="sessionStore.currentSession && !sessionStore.isComplete">
      <!-- Top bar -->
      <v-app-bar color="primary">
        <v-btn icon class="ma-3" @click="pauseSession">
          <v-icon>mdi-pause</v-icon>
        </v-btn>

        <v-spacer />

        <v-btn
          icon
          class="ma-3"
          :disabled="!canReplay"
          @click="replayChord"
        >
          <v-icon>mdi-replay</v-icon>
        </v-btn>

        <template #extension>
          <v-progress-linear
            :model-value="(sessionStore.currentChordIndex / sessionStore.currentSession.chords.length) * 100"
            color="secondary"
            height="8"
            absolute
            location="bottom"
          />
        </template>
      </v-app-bar>

      <!-- Image grid -->
      <v-container fluid class="pt-16 pb-4 fill-height">
        <v-row class="fill-height" align="center">
          <v-col
            v-for="(chord, index) in sessionStore.currentSession.availableChords"
            :key="chord.number"
            :cols="gridCols"
            class="pa-2"
          >
            <v-card
              class="chord-card fill-height d-flex align-center justify-center"
              :class="{ 'chord-disabled': showingFeedback }"
              @click="selectChord(index)"
            >
              <v-img
                :src="`/images/${chord.image}`"
                cover
                class="fill-height"
              />
            </v-card>
          </v-col>
        </v-row>
      </v-container>
    </template>

    <!-- Session complete -->
    <template v-else-if="showComplete">
      <v-container class="fill-height">
        <v-row align="center" justify="center">
          <v-col cols="12" class="text-center">
            <v-icon
              :color="sessionStore.sessionResults.accuracy >= 80 ? 'success' : 'warning'"
              size="120"
              class="mb-4"
            >
              {{ sessionStore.sessionResults.accuracy >= 80 ? 'mdi-trophy' : 'mdi-star' }}
            </v-icon>

            <h1 class="text-h4 font-weight-bold text-primary mb-6">
              Super gemacht!
            </h1>

            <v-card class="pa-6 mb-6" color="white">
              <div class="text-h2 font-weight-bold text-primary mb-2">
                {{ sessionStore.sessionResults.accuracy }}%
              </div>
              <div class="text-body-1 mb-4">richtig!</div>

              <v-row class="text-center">
                <v-col>
                  <div class="text-h5 text-success">{{ sessionStore.sessionResults.correct }}</div>
                  <div class="text-caption">Richtig</div>
                </v-col>
                <v-col>
                  <div class="text-h5 text-error">{{ sessionStore.sessionResults.incorrect }}</div>
                  <div class="text-caption">Falsch</div>
                </v-col>
              </v-row>
            </v-card>

            <v-btn
              color="primary"
              size="x-large"
              block
              @click="goHome"
            >
              Weiter
            </v-btn>
          </v-col>
        </v-row>
      </v-container>
    </template>

    <!-- Loading state -->
    <template v-else>
      <v-container class="fill-height">
        <v-row align="center" justify="center">
          <v-col class="text-center">
            <v-progress-circular
              indeterminate
              color="primary"
              size="80"
            />
          </v-col>
        </v-row>
      </v-container>
    </template>

    <!-- PIN dialog -->
    <v-dialog v-model="showPinDialog" max-width="300">
      <v-card class="pa-4">
        <v-card-title class="text-center">PIN eingeben</v-card-title>
        <v-card-text>
          <v-otp-input
            v-model="enteredPin"
            length="4"
            type="password"
            @finish="verifyPin"
          />
          <div v-if="pinError" class="text-error text-center mt-2">
            Falscher PIN
          </div>
        </v-card-text>
        <v-card-actions class="justify-center">
          <v-btn variant="text" @click="showPinDialog = false">
            Abbrechen
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Feedback overlay -->
    <v-overlay
      v-model="showingFeedback"
      class="align-center justify-center"
      :scrim="feedbackCorrect ? 'success' : 'error'"
    >
      <div class="text-center">
        <v-img
          :src="feedbackCorrect ? '/images/correct.png' : '/images/incorrect.png'"
          min-width="300"
          max-width="350"
          contain
          class="mx-auto"
          :class="feedbackCorrect ? 'bounce' : 'shake'"
        />
        <h1 class="text-h2 text-white mt-4">
          {{ feedbackCorrect ? 'Richtig!' : 'Falsch!' }}
        </h1>
      </div>
    </v-overlay>
  </v-container>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSessionStore } from '../stores/session'
import { useUserStore } from '../stores/user'
import { playChord, stopAudio } from '../services/audio'

const route = useRoute()
const router = useRouter()
const sessionStore = useSessionStore()
const userStore = useUserStore()

const showingFeedback = ref(false)
const feedbackCorrect = ref(false)
const showComplete = ref(false)
const maxReplays = ref(3)
const feedbackDuration = ref(4000)
const showPinDialog = ref(false)
const enteredPin = ref('')
const pinError = ref(false)

const remainingReplays = computed(() => {
  return Math.max(0, maxReplays.value - sessionStore.replaysUsedThisChord)
})

const canReplay = computed(() => remainingReplays.value > 0)

const gridCols = computed(() => {
  const count = sessionStore.currentSession?.availableChords?.length || 2
  if (count <= 2) return 6
  if (count <= 4) return 6
  if (count <= 6) return 4
  return 4
})

onMounted(async () => {
  // Get max replays from settings
  if (userStore.currentUser) {
    maxReplays.value = userStore.currentUser.max_replays || 3
    feedbackDuration.value = userStore.currentUser.feedback_duration || 4000
  }

  // Resume or start session
  if (route.params.id) {
    await sessionStore.resumeSession(route.params.id)
  } else if (!sessionStore.currentSession) {
    await sessionStore.startSession(userStore.currentUser.id)
  }

  // Show complete screen if session was already completed
  if (sessionStore.isComplete) {
    showComplete.value = true
  } else if (sessionStore.currentChord) {
    // Play first chord
    await playCurrentChord()
  }
})

onUnmounted(() => {
  stopAudio()
})

// Watch for chord changes to auto-play
watch(() => sessionStore.currentChord, async (newChord) => {
  if (newChord && !showingFeedback.value && !sessionStore.isComplete) {
    await playCurrentChord()
  }
})

async function playCurrentChord() {
  if (sessionStore.currentChord) {
    try {
      await playChord(sessionStore.currentChord.audio)
    } catch (e) {
      console.error('Failed to play chord:', e)
    }
  }
}

async function replayChord() {
  if (!canReplay.value) return
  sessionStore.incrementReplay()
  await playCurrentChord()
}

async function selectChord(index) {
  if (showingFeedback.value) return

  // Determine if correct
  const currentChordIndex = sessionStore.currentSession.chords[sessionStore.currentChordIndex]
  feedbackCorrect.value = index === currentChordIndex

  // Show feedback
  showingFeedback.value = true

  // Submit answer
  await sessionStore.submitAnswer(index)

  // Wait for feedback duration
  setTimeout(async () => {
    showingFeedback.value = false

    // If session is complete, show the results screen now
    if (sessionStore.isComplete) {
      showComplete.value = true
    } else {
      await playCurrentChord()
    }
  }, feedbackDuration.value)
}

function pauseSession() {
  if (userStore.currentUser?.pin) {
    showPinDialog.value = true
    enteredPin.value = ''
    pinError.value = false
  } else {
    doPause()
  }
}

async function verifyPin() {
  const valid = await userStore.verifyPin(enteredPin.value)
  if (valid) {
    showPinDialog.value = false
    doPause()
  } else {
    pinError.value = true
    enteredPin.value = ''
  }
}

async function doPause() {
  await sessionStore.pauseSession()
  router.push('/home')
}

function goHome() {
  sessionStore.clearSession()
  userStore.fetchTodayProgress()
  router.push('/home')
}
</script>

<style scoped>
.chord-card {
  cursor: pointer;
  transition: transform 0.2s;
  min-height: 150px;
  overflow: hidden;
}

.chord-card:hover:not(.chord-disabled) {
  transform: scale(1.02);
}

.chord-disabled {
  pointer-events: none;
  opacity: 0.7;
}

.v-overlay {
  backdrop-filter: blur(4px);
}
</style>
