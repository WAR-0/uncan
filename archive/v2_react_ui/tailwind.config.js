/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Deep space theme colors
        'bg-primary': '#0a0e1a',      // Deep space blue-black
        'bg-secondary': '#0f1726',    // Slightly lighter charcoal
        'bg-tertiary': '#1a2332',     // Subtle panel background
        'bg-chat': '#0d1420',         // Chat background
        'text-primary': '#e8eaed',    // Bright white-gray
        'text-secondary': '#9ca3af',  // Muted gray
        'text-muted': '#6b7280',      // Dimmed text
        'border': '#1f2937',          // Soft border
        'border-subtle': '#161e2e',   // Very subtle border
        // Agent colors (keeping original highlights)
        'm3': '#f38ba8',
        'light': '#89dceb',
        'dark': '#89b4fa',
        'accent': '#cba6f7',
        'success': '#a6e3a1',
        'warning': '#f9e2af',
        'error': '#f38ba8',
        // UI accents
        'focus': '#3b82f6',           // Focus blue
        'hover': '#1e293b',           // Hover state
      },
      fontFamily: {
        'mono': ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'breathing': 'breathing 4s ease-in-out infinite',
        'flash': 'flash 0.5s ease-in-out',
      },
      keyframes: {
        breathing: {
          '0%, 100%': { opacity: '0.7', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.05)' },
        },
        flash: {
          '0%, 100%': { opacity: '0.7' },
          '50%': { opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}