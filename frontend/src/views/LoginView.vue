<template>
  <v-container fluid class="fill-height pa-4 d-flex flex-column">
    <!-- Main content (centered) -->
    <div class="flex-grow-1 d-flex flex-column align-center justify-center w-100">
      <!-- Hero image -->
      <v-img
        src="/images/start.png"
        max-height="400"
        width="300"
        contain
        class="mx-auto mb-6 flex-grow-0"
      />

      <h1 class="text-h4 font-weight-bold text-primary mb-6">
        Wer übt heute?
      </h1>

      <!-- User cards -->
      <v-row justify="center" class="mb-6 w-100">
        <v-col
          v-for="user in users"
          :key="user.id"
          cols="6"
          sm="4"
          md="3"
        >
          <v-card
            class="user-card pa-4"
            :color="selectedUser?.id === user.id ? 'primary' : 'white'"
            @click="selectUser(user)"
            hover
          >
            <v-avatar size="80" class="mb-2">
              <v-img
                v-if="getAvatarUrl(user.name)"
                :src="getAvatarUrl(user.name)"
                cover
              />
              <v-icon v-else size="60" color="secondary">
                mdi-account-circle
              </v-icon>
            </v-avatar>
            <div
              class="text-h6 font-weight-bold"
              :class="selectedUser?.id === user.id ? 'text-white' : 'text-primary'"
            >
              {{ user.name }}
            </div>
          </v-card>
        </v-col>
      </v-row>
    </div>

    <!-- Add user button (pinned to bottom) -->
    <div class="text-center pb-4">
      <v-btn
        variant="outlined"
        color="secondary"
        size="large"
        prepend-icon="mdi-plus"
        @click="showAddUser = true"
      >
        Neuer Spieler
      </v-btn>
    </div>

    <!-- Add user dialog -->
    <v-dialog v-model="showAddUser" max-width="400">
      <v-card class="pa-4">
        <v-card-title class="text-h5 text-center">
          Neuer Spieler
        </v-card-title>

        <v-card-text>
          <v-text-field
            v-model="newUserName"
            label="Name"
            variant="outlined"
            autofocus
            class="mb-4"
          />
          <v-text-field
            v-model="newUserPin"
            label="PIN (optional)"
            variant="outlined"
            :type="showPin ? 'text' : 'password'"
            hint="Für Einstellungen"
            :append-inner-icon="showPin ? 'mdi-eye-off' : 'mdi-eye'"
            @click:append-inner="showPin = !showPin"
          />
        </v-card-text>

        <v-card-actions class="justify-center">
          <v-btn
            class="user-add-button"
            color="grey"
            variant="text"
            @click="showAddUser = false"
          >
            Abbrechen
          </v-btn>
          <v-btn
          class="user-add-button"
            color="primary"
            variant="elevated"
            :loading="creating"
            @click="createUser"
          >
            Erstellen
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
import { getAvatarUrl } from '../composables/useAvatar'
import api from '../services/api'

const router = useRouter()
const userStore = useUserStore()

const users = ref([])
const selectedUser = ref(null)
const showAddUser = ref(false)
const newUserName = ref('')
const newUserPin = ref('')
const showPin = ref(false)
const creating = ref(false)

onMounted(async () => {
  await loadUsers()
})

async function loadUsers() {
  users.value = await api.getUsers()
}

async function selectUser(user) {
  selectedUser.value = user
  await userStore.selectUser(user)
  router.push('/home')
}

async function createUser() {
  if (!newUserName.value.trim()) return

  creating.value = true
  try {
    const user = await api.createUser({
      name: newUserName.value.trim(),
      pin: newUserPin.value || null
    })
    await loadUsers()
    showAddUser.value = false
    newUserName.value = ''
    newUserPin.value = ''
    showPin.value = false
    // Auto-select the new user
    await selectUser(user)
  } finally {
    creating.value = false
  }
}
</script>

<style scoped>
.user-card {
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.user-card:hover {
  transform: translateY(-4px);
}

.user-add-button {
  padding-left: 20px;
  padding-right: 20px;
  margin-left: 5px;
  margin-right: 5px;
}
</style>
