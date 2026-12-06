import { createApp } from 'vue'
import { createPinia } from 'pinia'
import Root from './Root.vue'
// Polices de l'ATH (embarquées : pas de dépendance réseau en salle).
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/600.css'
import '@fontsource/ibm-plex-mono/700.css'
import '@fontsource/chakra-petch/600.css'
import '@fontsource/chakra-petch/700.css'
import './styles/theme.css'
import './styles/ath.css'
import './styles/lobby.css'

createApp(Root).use(createPinia()).mount('#app')
