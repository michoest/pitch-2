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
        Statistik
      </h1>
    </div>

    <!-- Period selector -->
    <v-btn-toggle
      v-model="selectedPeriod"
      mandatory
      color="primary"
      class="mb-6"
      divided
    >
      <v-btn value="today" size="small">Heute</v-btn>
      <v-btn value="3days" size="small">3 Tage</v-btn>
      <v-btn value="month" size="small">Monat</v-btn>
      <v-btn value="all" size="small">Alle</v-btn>
    </v-btn-toggle>

    <!-- Loading state -->
    <template v-if="loading">
      <div class="text-center py-8">
        <v-progress-circular indeterminate color="primary" />
      </div>
    </template>

    <!-- Stats -->
    <template v-else>
      <!-- Summary cards -->
      <v-row class="mb-4">
        <v-col cols="6">
          <v-card class="pa-4 text-center" color="primary" variant="tonal">
            <div class="text-h4 font-weight-bold">{{ stats.totalSessions }}</div>
            <div class="text-caption">Übungen</div>
          </v-card>
        </v-col>
        <v-col cols="6">
          <v-card class="pa-4 text-center" color="success" variant="tonal">
            <div class="text-h4 font-weight-bold">{{ stats.accuracy }}%</div>
            <div class="text-caption">Richtig</div>
          </v-card>
        </v-col>
      </v-row>

      <!-- Current chords -->
      <v-card class="mb-4 pa-4">
        <div class="d-flex justify-space-between align-center">
          <div>
            <div class="text-body-2 text-grey">Aktive Akkorde</div>
            <div class="text-h4 font-weight-bold text-primary">
              {{ stats.currentChords }} / 14
            </div>
          </div>
          <v-progress-circular
            :model-value="(stats.currentChords / 14) * 100"
            :size="60"
            :width="8"
            color="secondary"
          >
            {{ stats.currentChords }}
          </v-progress-circular>
        </div>
      </v-card>

      <!-- Accuracy chart -->
      <v-card class="mb-4 pa-4">
        <h3 class="text-h6 mb-4">Trefferquote</h3>
        <div style="height: 200px">
          <Line
            v-if="chartData"
            :data="chartData"
            :options="chartOptions"
          />
        </div>
      </v-card>

      <!-- Recent sessions -->
      <v-card class="pa-4">
        <h3 class="text-h6 mb-4">Letzte Übungen</h3>
        <v-list v-if="stats.sessions?.length">
          <v-list-item
            v-for="session in stats.sessions.slice(0, 10)"
            :key="session.id"
            class="px-0"
          >
            <template #prepend>
              <v-icon
                :color="session.accuracy >= 80 ? 'success' : session.accuracy >= 50 ? 'warning' : 'error'"
              >
                {{ session.accuracy >= 80 ? 'mdi-check-circle' : 'mdi-alert-circle' }}
              </v-icon>
            </template>
            <v-list-item-title>
              {{ formatDate(session.date) }}
            </v-list-item-title>
            <v-list-item-subtitle>
              {{ session.correct }}/{{ session.total }} richtig
            </v-list-item-subtitle>
            <template #append>
              <span class="text-h6 font-weight-bold">{{ session.accuracy }}%</span>
            </template>
          </v-list-item>
        </v-list>
        <div v-else class="text-center text-grey py-4">
          Noch keine Übungen
        </div>
      </v-card>
    </template>
  </v-container>
</template>

<script setup>
import { ref, watch, onMounted } from 'vue'
import { Line } from 'vue-chartjs'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js'
import { useUserStore } from '../stores/user'
import api from '../services/api'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
)

const userStore = useUserStore()

const selectedPeriod = ref('today')
const loading = ref(true)
const stats = ref({
  totalSessions: 0,
  totalChords: 0,
  correctChords: 0,
  accuracy: 0,
  sessions: [],
  currentChords: 2
})

const chartData = ref(null)
const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      display: true,
      position: 'bottom'
    }
  },
  scales: {
    y: {
      position: 'left',
      min: 0,
      max: 100,
      ticks: {
        callback: (value) => value + '%'
      }
    },
    y1: {
      position: 'right',
      min: 0,
      max: 14,
      ticks: {
        stepSize: 1
      },
      grid: {
        drawOnChartArea: false
      }
    }
  }
}

onMounted(() => {
  loadStats()
})

watch(selectedPeriod, () => {
  loadStats()
})

async function loadStats() {
  loading.value = true
  try {
    stats.value = await api.getStats(userStore.currentUser.id, selectedPeriod.value)

    // Build chart data
    if (stats.value.sessions?.length) {
      const sessions = [...stats.value.sessions].reverse().slice(-10)
      chartData.value = {
        labels: sessions.map(s => formatShortDate(s.date)),
        datasets: [
          {
            label: 'Trefferquote',
            data: sessions.map(s => parseFloat(s.accuracy)),
            borderColor: '#FF6B6B',
            backgroundColor: 'rgba(255, 107, 107, 0.1)',
            fill: true,
            tension: 0.3,
            yAxisID: 'y'
          },
          {
            label: 'Aktive Akkorde',
            data: sessions.map(s => s.availableChords),
            borderColor: '#42A5F5',
            backgroundColor: 'rgba(66, 165, 245, 0.1)',
            fill: false,
            tension: 0.3,
            yAxisID: 'y1',
            borderDash: [5, 5]
          }
        ]
      }
    } else {
      chartData.value = null
    }
  } finally {
    loading.value = false
  }
}

function formatDate(dateStr) {
  const date = new Date(dateStr)
  return date.toLocaleDateString('de-DE', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function formatShortDate(dateStr) {
  const date = new Date(dateStr)
  return date.toLocaleDateString('de-DE', {
    day: 'numeric',
    month: 'short'
  })
}
</script>
