# Development Setup

## Prerequisites
- Node.js 20+
- npm 10+
- Git

## Installation

### Clone Repository
```bash
git clone <repository-url>
cd uncan
```

### Setup Worktrees
Each worktree is a separate development environment:

```bash
# The worktrees should already exist, but if creating new ones:
git worktree add worktrees/[name] [branch-name]
```

### Install Dependencies
For each worktree you want to work with:

```bash
cd worktrees/[worktree-name]
npm install
npm run dev
```

The development server typically starts at http://localhost:5173

## Configuration Files

### vite.config.ts
```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true
  }
});
```

### tsconfig.json
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "lib": ["ES2020", "DOM"],
    "jsx": "react-jsx",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "moduleResolution": "node",
    "resolveJsonModule": true
  }
}
```

## Key Dependencies

### Core Libraries
- `@dimforge/rapier2d-compat`: 0.19.0 - 2D physics engine
- `pixi.js`: 8.12.0 - WebGL rendering
- `react`: 19.0.0-rc - UI framework
- `typescript`: 5.2.2 - Type safety
- `vite`: 5.2.0 - Build tool

### Visualization
- `pixi-viewport`: 6.0.3 - Camera controls
- `three`: 0.180.0 - 3D graphics (experimental)
- `@react-three/fiber`: 9.3.0 - React Three.js

### State Management
- `zustand`: 5.0.8 - Global state
- `zod`: 4.1.5 - Schema validation

### File System
- `chokidar`: 4.0.0 - File watching

### Development Tools
- `vitest`: 1.6.0 - Testing framework
- `tsx`: 4.20.5 - TypeScript execution

## Environment Variables
Create a `.env` file in each worktree root:

```bash
# Development
VITE_DEV_MODE=true
VITE_PHYSICS_DEBUG=false
VITE_RENDER_STATS=true

# Performance
VITE_TARGET_FPS=60
VITE_MAX_AGENTS=100
```

## Common Commands

### Development
```bash
npm run dev        # Start dev server with HMR
npm run build      # Production build
npm run preview    # Preview production build
```

### Testing
```bash
npm test           # Run tests
npm run test:watch # Watch mode
```

### Type Checking
```bash
npx tsc            # Type check
npx tsc --watch    # Watch mode
```

## Troubleshooting

### Port Already in Use
If port 5173 is busy, Vite will automatically try the next available port.

### Module Resolution Issues
Clear node_modules and reinstall:
```bash
rm -rf node_modules package-lock.json
npm install
```

### TypeScript Errors
Ensure all dependencies are installed and types are available:
```bash
npm install --save-dev @types/node
```

### Performance Issues
- Reduce number of active agents
- Disable visual effects
- Check browser console for errors
- Use Chrome DevTools Performance tab

## Browser Requirements
- Chrome 90+ (recommended)
- Firefox 88+
- Safari 14+
- Edge 90+

WebGL 2.0 support required for rendering.