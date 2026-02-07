import 'vuetify/styles'
import '@mdi/font/css/materialdesignicons.css'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'

export default createVuetify({
  components,
  directives,
  theme: {
    defaultTheme: 'light',
    themes: {
      light: {
        colors: {
          primary: '#FF6B6B',      // Playful coral red
          secondary: '#4ECDC4',    // Turquoise
          accent: '#FFE66D',       // Sunny yellow
          success: '#7BC74D',      // Cheerful green
          error: '#FF6B6B',        // Coral red
          warning: '#FFA07A',      // Light salmon
          info: '#74B9FF',         // Sky blue
          background: '#FFF9F0'    // Warm cream
        }
      }
    }
  },
  defaults: {
    VBtn: {
      rounded: 'xl',
      elevation: 4
    },
    VCard: {
      rounded: 'xl',
      elevation: 6
    }
  }
})
