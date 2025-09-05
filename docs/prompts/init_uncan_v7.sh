#!/bin/bash

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}Initializing Uncan.AI V7...${NC}"

# Create project structure
mkdir -p /Users/grey/War/projects/uncan/{src,docs,worktrees}
mkdir -p /Users/grey/War/projects/uncan/src/{physics,renderer,communication,interface,agents}
mkdir -p /Users/grey/War/projects/uncan/src/test

# Navigate to project root
cd /Users/grey/War/projects/uncan

# Initialize git repository
echo -e "${YELLOW}Initializing Git repository...${NC}"
git init

# Create .gitignore
cat > .gitignore << 'EOL'
# Dependencies
node_modules/
.pnp
.pnp.js

# Testing
coverage/
*.log

# Production
build/
dist/
target/

# Environment
.env
.env.local
.env.*.local

# IDE
.vscode/
.idea/
*.swp
*.swo
.DS_Store

# Tauri
src-tauri/target/
src-tauri/WixTools/

# Debug
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# Temporary
*.tmp
temp/
tmp/
EOL

# Create package.json with correct dependencies
cat > package.json << 'EOL'
{
  "name": "uncan-ai-v7",
  "version": "7.0.0",
  "description": "EVE Online-inspired development universe",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview",
    "test:physics": "node src/test/physics-canvas.js",
    "tauri": "tauri",
    "tauri:dev": "tauri dev"
  },
  "dependencies": {
    "@dimforge/rapier2d-compat": "^0.12.0",
    "@tauri-apps/api": "^2.0.0",
    "pixi.js": "^8.5.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@tauri-apps/cli": "^2.0.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@vitejs/plugin-react": "^4.3.0",
    "typescript": "^5.5.0",
    "vite": "^5.4.0"
  }
}
EOL

# Create README.md
cat > README.md << 'EOL'
# Uncan.AI V7 - Visual Development Universe

## What This Is

An EVE Online-inspired development environment where AI agents navigate and modify code in a visual universe.

## What This Is NOT

- NOT a multi-agent orchestration platform
- NOT separate development tools
- NOT external coordination systems

Everything happens INSIDE the application.

## Quick Start

```bash
npm install
npm run dev
```

## Controls

- Left Click: Select agent
- Right Click: Command
- Drag: Multi-select
- Scroll: Zoom

## Architecture

```
Physics Engine (Truth)
    ↓
State Changes
    ↓
Visual Universe (PixiJS)
```

## Development

See `docs/` for complete documentation.
EOL

# Create initial physics test harness
cat > src/test/physics-canvas.html << 'EOL'
<!DOCTYPE html>
<html>
<head>
    <title>Physics Test Harness</title>
    <style>
        body { margin: 0; overflow: hidden; background: #000; }
        canvas { display: block; }
        #metrics {
            position: fixed;
            top: 10px;
            right: 10px;
            color: #0f0;
            font-family: monospace;
            font-size: 14px;
        }
    </style>
</head>
<body>
    <canvas id="canvas"></canvas>
    <div id="metrics">
        FPS: <span id="fps">0</span><br>
        Agents: <span id="agents">0</span>
    </div>
    <script src="physics-canvas.js"></script>
</body>
</html>
EOL

# Create vite config
cat > vite.config.ts << 'EOL'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: false,
  },
  clearScreen: false,
  envPrefix: ['VITE_', 'TAURI_'],
})
EOL

# Create TypeScript config
cat > tsconfig.json << 'EOL'
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["src"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
EOL

# Create initial git commit
git add .gitignore README.md package.json
git commit -m "Initial commit: Uncan.AI V7 - Clean start"

echo -e "${GREEN}✅ Uncan.AI V7 initialized successfully!${NC}"
echo ""
echo "Next steps:"
echo "1. cd /Users/grey/War/projects/uncan"
echo "2. npm install"
echo "3. Create documentation in docs/"
echo "4. Start development with npm run dev"
echo ""
echo "Remember: Everything happens IN the application. No external tools!"