[![CI](https://github.com/War-Against-Work/uncan-ai.v2/actions/workflows/ci.yml/badge.svg)](https://github.com/War-Against-Work/uncan-ai.v2/actions/workflows/ci.yml)

# Uncan.AI UI Frontend

Beautiful, modern terminal UI built with React, TypeScript, and xterm.js.

## Features

- **Multi-tab terminal interface** - Open multiple terminal sessions
- **AI agent indicators** - Visual status for M3, Light, and Dark agents
- **Modern design** - Inspired by Warp and iTerm2
- **GPU-accelerated rendering** - Using xterm.js WebGL addon
- **Responsive and fast** - Optimized for performance

## Tech Stack

- React 18.2 with TypeScript
- xterm.js for terminal emulation
- Tailwind CSS for styling
- Framer Motion for animations
- Zustand for state management
- Vite for fast builds

## Getting Started

1. Install dependencies:
```bash
npm install
```

2. Run development server:
```bash
npm run dev
```

3. Build for production:
```bash
npm run build
```

## Project Structure

```
src/
├── components/          # React components
│   ├── Terminal/       # xterm.js terminal component
│   ├── TabBar/         # Tab management
│   ├── AgentIndicator/ # AI agent status indicators
│   ├── AgentPanel/     # Agent control panel
│   ├── TitleBar/       # Window controls
│   └── StatusBar/      # Status information
├── store/              # Zustand state management
├── types/              # TypeScript type definitions
├── styles/             # Global styles and Tailwind
└── main.tsx           # Application entry point
```

## Integration with Tauri

This UI is designed to work with the Tauri desktop framework. The components use `@tauri-apps/api` for window controls and will integrate with the Rust backend for terminal functionality.