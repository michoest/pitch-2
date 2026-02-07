<template>
  <v-container fluid class="fill-height pa-4 d-flex flex-column">
    <!-- Top bar with back, stats, settings -->
    <div class="d-flex justify-space-between align-center w-100 pt-2 pb-2">
      <v-btn
        icon
        variant="tonal"
        color="primary"
        rounded="circle"
        @click="logout()"
      >
        <v-icon>mdi-arrow-left</v-icon>
      </v-btn>
      <div>
        <v-btn
          icon
          variant="tonal"
          color="secondary"
          rounded="circle"
          class="mr-3"
          @click="goToStats"
        >
          <v-icon>mdi-chart-line</v-icon>
        </v-btn>
        <v-btn
          icon
          variant="tonal"
          color="secondary"
          rounded="circle"
          @click="goToSettings"
        >
          <v-icon>mdi-cog</v-icon>
        </v-btn>
      </div>
    </div>

    <!-- Main content (centered) -->
    <div class="flex-grow-1 d-flex flex-column align-center justify-center w-100 text-center" style="min-height: 0">
      <v-avatar v-if="getAvatarUrl(userStore.currentUser?.name)" size="100" class="mb-4">
        <v-img :src="getAvatarUrl(userStore.currentUser?.name)" cover />
      </v-avatar>

      <h2 class="text-h3 font-weight-bold text-primary mb-4">
        Hallo, {{ userStore.currentUser?.name }}!
      </h2>

      <!-- Hero image -->
      <v-img
        src="/images/start.png"
        max-height="250"
        contain
        class="mx-auto mb-6 flex-grow-0"
      />

      <!-- Progress indicator -->
      <v-card class="mb-6 pa-4 w-100" color="white">
        <div class="text-body-1 mb-2">Heute geschafft:</div>
        <div class="d-flex justify-center align-center ga-2">
          <v-icon
            v-for="i in userStore.todayProgress.required"
            :key="i"
            :color="i <= userStore.todayProgress.completed ? 'success' : 'grey-lighten-2'"
            size="40"
          >
            {{ i <= userStore.todayProgress.completed ? 'mdi-star' : 'mdi-star-outline' }}
          </v-icon>
        </div>
        <div class="text-body-2 text-grey mt-2">
          {{ userStore.todayProgress.completed }} von {{ userStore.todayProgress.required }} Übungen
        </div>
      </v-card>

      <!-- Resume active/paused session -->
      <v-btn
        v-if="userStore.todayProgress.hasActiveSession"
        color="warning"
        size="x-large"
        class="start-btn flex-grow-0"
        block
        prepend-icon="mdi-play"
        @click="resumeSession"
      >
        Übung fortsetzen
      </v-btn>

      <!-- Start new session button (only if no active session) -->
      <v-btn
        v-else
        color="primary"
        size="x-large"
        class="start-btn flex-grow-0"
        block
        :disabled="loading"
        prepend-icon="mdi-music-note"
        @click="startSession"
      >
        Los geht's!
      </v-btn>
    </div>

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
  </v-container>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/user'
import { useSessionStore } from '../stores/session'
import { getAvatarUrl } from '../composables/useAvatar'

const router = useRouter()
const userStore = useUserStore()
const sessionStore = useSessionStore()

const loading = ref(false)
const showPinDialog = ref(false)
const enteredPin = ref('')
const pinError = ref(false)
const pinCallback = ref(null)

onMounted(async () => {
  await userStore.fetchTodayProgress()
})

function requirePin(action) {
  if (userStore.currentUser?.pin) {
    pinCallback.value = action
    showPinDialog.value = true
    enteredPin.value = ''
    pinError.value = false
  } else {
    action()
  }
}

async function verifyPin() {
  const valid = await userStore.verifyPin(enteredPin.value)
  if (valid) {
    showPinDialog.value = false
    if (pinCallback.value) pinCallback.value()
  } else {
    pinError.value = true
    enteredPin.value = ''
  }
}

async function startSession() {
  loading.value = true
  try {
    await sessionStore.startSession(userStore.currentUser.id)
    router.push('/session')
  } finally {
    loading.value = false
  }
}

async function resumeSession() {
  router.push(`/session/${userStore.todayProgress.activeSessionId}`)
}

function logout() {
  requirePin(() => {
    userStore.logout()
    router.push('/')
  })
}

function goToStats() {
  requirePin(() => {
    router.push('/stats')
  })
}

function goToSettings() {
  requirePin(() => {
    router.push('/settings')
  })
}
</script>

<style scoped>
.start-btn {
  font-size: 1.5rem;
  height: 80px !important;
}
</style>
