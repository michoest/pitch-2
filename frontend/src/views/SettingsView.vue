<template>
  <v-container class="pa-4">
    <!-- Header -->
    <div class="d-flex align-center mb-6">
      <v-btn
        icon="mdi-arrow-left"
        variant="text"
        color="primary"
        @click="$router.push('/home')"
      />
      <h1 class="text-h5 font-weight-bold text-primary ml-2">
        Einstellungen
      </h1>
    </div>

    <!-- User section -->
    <v-card class="mb-4 pa-4">
      <h3 class="text-h6 mb-4">Profil</h3>

      <v-text-field
        v-model="settings.name"
        label="Name"
        variant="outlined"
        class="mb-4"
      />

      <v-switch
        v-model="pinEnabled"
        label="PIN"
        color="primary"
        hide-details
        class="mb-2"
      />
      <v-text-field
        v-if="pinEnabled"
        v-model="settings.pin"
        label="PIN (4 Ziffern)"
        variant="outlined"
        type="password"
        maxlength="4"
        hint="Schützt Einstellungen, Statistik und Pausieren"
        persistent-hint
      />
    </v-card>

    <!-- Training settings -->
    <v-card class="mb-4 pa-4">
      <h3 class="text-h6 mb-4">Training</h3>

      <v-text-field
        v-model.number="settings.chords_per_session"
        label="Akkorde pro Übung"
        variant="outlined"
        type="number"
        min="5"
        max="50"
        class="mb-4"
      />

      <v-text-field
        v-model.number="settings.max_replays"
        label="Maximale Wiederholungen"
        variant="outlined"
        type="number"
        min="0"
        max="10"
        class="mb-4"
      />

      <v-text-field
        v-model.number="settings.sessions_per_day"
        label="Übungen pro Tag"
        variant="outlined"
        type="number"
        min="1"
        max="10"
        class="mb-4"
      />

      <v-text-field
        v-model.number="settings.feedback_duration"
        label="Anzeigedauer Feedback (ms)"
        variant="outlined"
        type="number"
        min="500"
        max="10000"
        :step="500"
        hint="Wie lange Richtig/Falsch angezeigt wird"
        persistent-hint
      />
    </v-card>

    <!-- Training state -->
    <v-card class="mb-4 pa-4">
      <h3 class="text-h6 mb-4">Trainingsstand</h3>

      <div class="text-body-1 mb-2">
        Aktive Akkorde: {{ settings.available_chords }} von 14
      </div>

      <v-slider
        v-model="settings.available_chords"
        :min="2"
        :max="14"
        :step="1"
        thumb-label
        color="primary"
        track-color="grey-lighten-2"
      />

      <v-alert type="info" variant="tonal" density="compact" class="mt-2">
        Normalerweise wird alle 2 Wochen automatisch ein neuer Akkord hinzugefügt.
      </v-alert>
    </v-card>

    <!-- Reminder times -->
    <v-card class="mb-4 pa-4">
      <h3 class="text-h6 mb-4">Erinnerungen</h3>

      <div v-for="(time, index) in settings.reminders" :key="index" class="d-flex align-center mb-2">
        <v-text-field
          v-model="settings.reminders[index]"
          type="time"
          variant="outlined"
          density="compact"
          hide-details
          class="flex-grow-1"
        />
        <v-btn
          icon="mdi-delete"
          variant="text"
          color="error"
          size="small"
          class="ml-2"
          @click="removeReminder(index)"
        />
      </div>

      <v-btn
        variant="outlined"
        color="secondary"
        size="small"
        prepend-icon="mdi-plus"
        @click="addReminder"
      >
        Erinnerung hinzufügen
      </v-btn>
    </v-card>

    <!-- Actions -->
    <v-btn
      color="primary"
      size="large"
      block
      class="mb-4"
      :loading="saving"
      @click="saveSettings"
    >
      Speichern
    </v-btn>

    <v-btn
      color="error"
      variant="outlined"
      size="large"
      block
      class="mb-4"
      @click="showResetDialog = true"
    >
      Daten zurücksetzen
    </v-btn>

    <v-btn
      color="error"
      variant="outlined"
      size="large"
      block
      @click="logout"
    >
      Abmelden
    </v-btn>

    <!-- Reset confirmation dialog -->
    <v-dialog v-model="showResetDialog" max-width="400">
      <v-card class="pa-4">
        <v-card-title class="text-h6">Daten zurücksetzen?</v-card-title>
        <v-card-text>
          Alle Übungen und Statistiken werden gelöscht und die Einstellungen auf Standardwerte zurückgesetzt. Dies kann nicht rückgängig gemacht werden.
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn variant="text" @click="showResetDialog = false">Abbrechen</v-btn>
          <v-btn color="error" variant="flat" :loading="resetting" @click="resetData">Zurücksetzen</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Success snackbar -->
    <v-snackbar v-model="showSuccess" color="success" timeout="2000">
      Einstellungen gespeichert!
    </v-snackbar>
  </v-container>
</template>

<script setup>
import { ref, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/user'
import api from '../services/api'

const router = useRouter()
const userStore = useUserStore()

const settings = ref({
  name: '',
  pin: '',
  chords_per_session: 10,
  max_replays: 3,
  sessions_per_day: 4,
  feedback_duration: 4000,
  available_chords: 2,
  reminders: ['11:00', '15:00', '20:00']
})

const pinEnabled = ref(false)
const saving = ref(false)
const showSuccess = ref(false)
const showResetDialog = ref(false)
const resetting = ref(false)

onMounted(async () => {
  if (userStore.currentUser) {
    // Load current settings
    settings.value.name = userStore.currentUser.name
    settings.value.chords_per_session = userStore.currentUser.chords_per_session || 10
    settings.value.max_replays = userStore.currentUser.max_replays || 3
    settings.value.sessions_per_day = userStore.currentUser.sessions_per_day || 4
    settings.value.feedback_duration = userStore.currentUser.feedback_duration || 4000
    settings.value.available_chords = userStore.currentUser.available_chords || 2
    settings.value.reminders = userStore.currentUser.reminders || ['11:00', '15:00', '20:00']
    pinEnabled.value = !!userStore.currentUser.pin
  }
})

watch(pinEnabled, (enabled) => {
  if (!enabled) {
    settings.value.pin = ''
  }
})

function addReminder() {
  settings.value.reminders.push('12:00')
}

function removeReminder(index) {
  settings.value.reminders.splice(index, 1)
}

async function saveSettings() {
  saving.value = true
  try {
    // Update user name
    await api.updateUser(userStore.currentUser.id, {
      name: settings.value.name
    })

    // Update settings
    await userStore.updateSettings({
      chords_per_session: settings.value.chords_per_session,
      max_replays: settings.value.max_replays,
      sessions_per_day: settings.value.sessions_per_day,
      feedback_duration: settings.value.feedback_duration,
      available_chords: settings.value.available_chords,
      reminders: settings.value.reminders,
      pin: settings.value.pin || null
    })

    showSuccess.value = true
  } finally {
    saving.value = false
  }
}

async function resetData() {
  resetting.value = true
  try {
    await api.resetUserData(userStore.currentUser.id)
    // Re-fetch user to get reset settings
    await userStore.selectUser({ id: userStore.currentUser.id })
    showResetDialog.value = false
    router.push('/home')
  } finally {
    resetting.value = false
  }
}

function logout() {
  userStore.logout()
  router.push('/')
}
</script>
