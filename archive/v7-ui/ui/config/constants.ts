export const WEBSOCKET_CONFIG = {
  URL: import.meta.env.VITE_WEBSOCKET_URL || 'ws://localhost:8080/agent-events',
  MAX_RECONNECT_ATTEMPTS: 2,
  RECONNECT_INTERVAL: 5000,
} as const

export const API_CONFIG = {
  TIMEOUT: 30000,
  RETRY_ATTEMPTS: 3,
} as const

export const VISUALIZATION_CONFIG = {
  NODE_RADIUS: 30,
  PERSPECTIVE: 500,
  ANIMATION_DURATION: 3000,
  STARFIELD_COUNT: 100,
} as const

export const REFRESH_INTERVALS = {
  AGENT_STATUS: 5000,
  THREAD_DATA: 3000,
} as const