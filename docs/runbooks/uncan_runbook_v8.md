# Uncan.AI V8 Development Runbook

## Mission Statement

Building a post-command-line development environment where code is a living, breathing universe governed by intuitive physics. This is not an IDE improvement - it's a new interaction paradigm for the "vibe coding" generation raised on games and spatial interfaces.

## Strategic Build Approach

Build V8's full vision through progressive milestones, each delivering immediate value while de-risking the complex physics implementation.

## Sandbox Environment Setup

**IMPORTANT**: All testing uses the controlled sandbox at `/Users/grey/War/projects/uncan/sandbox`

### Initial Sandbox Population

Before starting Milestone 1, populate the sandbox with realistic test data:

```bash
# From project root
cd /Users/grey/War/projects/uncan/sandbox

# Clear existing dummy content
rm -rf *

# Create realistic project structure
mkdir -p src/{components,utils,services,hooks}
mkdir -p tests/{unit,integration}
mkdir -p docs config public

# Generate varied file sizes for mass testing
echo 'export class AppController {' > src/main.ts
for i in {1..50}; do echo "  method$i() { return 'data'; }" >> src/main.ts; done
echo '}' >> src/main.ts

# Create components with different "masses"
for comp in Button Card Modal Table Form; do
  echo "export const $comp = () => <div>$comp</div>" > src/components/$comp.tsx
  # Add varying content for different masses
  for ((i=1; i<=$RANDOM%20+5; i++)); do
    echo "// Additional logic line $i" >> src/components/$comp.tsx
  done
done

# Create a "heavy" node_modules simulation
mkdir -p node_modules/{react,typescript,webpack}
for lib in react typescript webpack; do
  for ((i=1; i<=20; i++)); do
    echo "module.exports = { /* $lib code */ }" > node_modules/$lib/index$i.js
  done
done

# Create test files for activity simulation
for ((i=1; i<=10; i++)); do
  echo "test('test $i', () => expect(true).toBe(true))" > tests/unit/test$i.spec.ts
done

# Create documentation
echo '# Project Documentation' > docs/README.md
echo '## Architecture' > docs/architecture.md
echo '## API Reference' > docs/api.md

# Create config files of varying importance
echo '{"name": "sandbox-project", "version": "1.0.0"}' > package.json
echo 'module.exports = { preset: "ts-jest" }' > jest.config.js
echo '{ "compilerOptions": { "target": "es2020" } }' > tsconfig.json
```

### Activity Simulation Scripts

Create `sandbox-activity.sh` to simulate realistic file activity:

```bash
#!/bin/bash
# sandbox-activity.sh - Simulates realistic development activity

SANDBOX="/Users/grey/War/projects/uncan/sandbox"

# Simulate code editing
edit_files() {
  echo "// Edit at $(date)" >> "$SANDBOX/src/main.ts"
  echo "// Update at $(date)" >> "$SANDBOX/src/components/Button.tsx"
  sleep 1
}

# Simulate test runs
run_tests() {
  for test in $SANDBOX/tests/unit/*.spec.ts; do
    echo "// Test run at $(date)" >> "$test"
    sleep 0.1
  done
}

# Simulate build process
build_project() {
  echo "Building..." > "$SANDBOX/dist/bundle.js"
  for file in $SANDBOX/src/**/*.ts; do
    echo "// Processed $(basename $file)" >> "$SANDBOX/dist/bundle.js"
    sleep 0.05
  done
}

# Main activity loop
while true; do
  edit_files
  sleep 2
  run_tests
  sleep 3
  build_project
  sleep 5
done
```

---

## Milestone 1: The Living Filesystem (Week 1)
**Goal**: Prove the core value of a living, breathing code interface

### Turn 1.1: Project Setup (2 hours)
```bash
# From project root
npm create vite@latest uncan-v8 -- --template react-ts
cd uncan-v8
npm install pixi.js@8.5.0 chokidar@4.0.0
npm install -D @types/node
```

**File Structure**:
```
uncan-v8/
├── src/
│   ├── core/
│   │   └── heatmap.ts
│   ├── renderer/
│   │   └── heat-layer.ts
│   └── main.tsx
```

### Turn 1.2: Basic Heatmap Implementation (4 hours)

Create `src/core/heatmap.ts`:
```typescript
import { watch } from 'chokidar';
import { EventEmitter } from 'events';

export interface HeatPoint {
  path: string;
  x: number;
  y: number;
  intensity: number;
  timestamp: number;
}

export class FilesystemHeatmap extends EventEmitter {
  private heat: Map<string, HeatPoint> = new Map();
  private watcher: FSWatcher;
  private decayRate = 0.95;
  private sandboxPath = '/Users/grey/War/projects/uncan/sandbox';
  
  constructor(rootPath: string = this.sandboxPath) {
    super();
    
    console.log(`Monitoring sandbox: ${rootPath}`);
    
    // Watch filesystem
    this.watcher = watch(rootPath, {
      persistent: true,
      ignoreInitial: true,
      ignored: /(^|[\/\\])\../, // Ignore dotfiles
    });
    
    this.watcher
      .on('add', path => this.addHeat(path, 0.5))
      .on('change', path => this.addHeat(path, 1.0))
      .on('unlink', path => this.removeHeat(path));
    
    // Decay loop
    setInterval(() => this.decay(), 100);
  }
  
  private addHeat(path: string, intensity: number) {
    const point: HeatPoint = {
      path,
      x: this.pathToX(path),
      y: this.pathToY(path),
      intensity,
      timestamp: Date.now()
    };
    
    this.heat.set(path, point);
    this.emit('heat', point);
  }
  
  private decay() {
    let hasChanges = false;
    
    this.heat.forEach((point, path) => {
      point.intensity *= this.decayRate;
      if (point.intensity < 0.01) {
        this.heat.delete(path);
      }
      hasChanges = true;
    });
    
    if (hasChanges) {
      this.emit('decay', Array.from(this.heat.values()));
    }
  }
  
  // Simple spatial mapping (replace with treemap later)
  private pathToX(path: string): number {
    const depth = path.split('/').length;
    const hash = path.split('').reduce((a, b) => a + b.charCodeAt(0), 0);
    return (hash % 100) * 10;
  }
  
  private pathToY(path: string): number {
    const depth = path.split('/').length;
    return depth * 100;
  }
}
```

### Turn 1.3: PIXI Renderer Integration (4 hours)

Create `src/renderer/heat-layer.ts`:
```typescript
import * as PIXI from 'pixi.js';
import { HeatPoint } from '../core/heatmap';

export class HeatmapLayer extends PIXI.Container {
  private heatSprites: Map<string, PIXI.Graphics> = new Map();
  private colorGradient = [0x000000, 0xFF0000, 0xFFFF00, 0xFFFFFF];
  
  updateHeat(points: HeatPoint[]) {
    // Clear old sprites with intensity < 0.01
    this.heatSprites.forEach((sprite, path) => {
      const point = points.find(p => p.path === path);
      if (!point || point.intensity < 0.01) {
        this.removeChild(sprite);
        this.heatSprites.delete(path);
      }
    });
    
    // Update or create sprites
    points.forEach(point => {
      let sprite = this.heatSprites.get(point.path);
      
      if (!sprite) {
        sprite = new PIXI.Graphics();
        this.addChild(sprite);
        this.heatSprites.set(point.path, sprite);
      }
      
      sprite.clear();
      
      // Draw heat circle with gradient
      const radius = 20 + point.intensity * 30;
      const color = this.intensityToColor(point.intensity);
      
      sprite.beginFill(color, point.intensity * 0.7);
      sprite.drawCircle(0, 0, radius);
      sprite.endFill();
      
      // Add glow effect
      sprite.filters = [new PIXI.BlurFilter(8)];
      
      sprite.position.set(point.x, point.y);
    });
  }
  
  private intensityToColor(intensity: number): number {
    // Map intensity to color gradient
    if (intensity < 0.33) return 0x440000;
    if (intensity < 0.66) return 0xFF4400;
    if (intensity < 0.90) return 0xFFFF00;
    return 0xFFFFFF;
  }
}
```

### Turn 1.4: Main Application (2 hours)

Update `src/main.tsx`:
```typescript
import { useEffect, useRef } from 'react';
import * as PIXI from 'pixi.js';
import { FilesystemHeatmap } from './core/heatmap';
import { HeatmapLayer } from './renderer/heat-layer';

function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (!containerRef.current) return;
    
    // Initialize PIXI
    const app = new PIXI.Application({
      width: window.innerWidth,
      height: window.innerHeight,
      background: 0x0a0a0a,
      antialias: true
    });
    
    containerRef.current.appendChild(app.view as HTMLCanvasElement);
    
    // Create heatmap layer
    const heatLayer = new HeatmapLayer();
    app.stage.addChild(heatLayer);
    
    // Start filesystem monitoring on SANDBOX
    const heatmap = new FilesystemHeatmap('/Users/grey/War/projects/uncan/sandbox');
    
    heatmap.on('decay', (points) => {
      heatLayer.updateHeat(points);
    });
    
    // Add instructions overlay
    const text = new PIXI.Text(
      'Modify files in src/ to see heat',
      { fill: 0x00FF00, fontSize: 14 }
    );
    text.position.set(10, 10);
    app.stage.addChild(text);
    
    return () => app.destroy();
  }, []);
  
  return <div ref={containerRef} style={{ width: '100vw', height: '100vh' }} />;
}

export default App;
```

### Success Criteria
- [ ] File modifications create visible heat splats
- [ ] Heat decays smoothly over time
- [ ] Multiple simultaneous file changes visible
- [ ] Performance: 60 FPS with 50+ heat points

### Command for Claude Code
```bash
# Setup sandbox first
bash sandbox-activity.sh &  # Run in background to generate activity
SACTIVITY_PID=$!

# After Turn 1.4
npm run dev

# The sandbox activity script will continuously modify files
# You should see heat bursts appearing across the visualization

# To stop activity simulation
kill $SACTIVITY_PID
```

---

## Milestone 2: The Laws of Physics (Week 2)
**Goal**: Add mass topology and basic gravitational attraction

### Turn 2.1: Filesystem Mass Calculator (4 hours)

Create `src/core/mass-mapper.ts`:
```typescript
import { statSync, readdirSync } from 'fs';
import { join } from 'path';

export interface MassPoint {
  path: string;
  x: number;
  y: number;
  mass: number;
  radius: number;
}

export class FilesystemMassMapper {
  private massMap: Map<string, MassPoint> = new Map();
  
  async scan(rootPath: string = '/Users/grey/War/projects/uncan/sandbox'): Promise<MassPoint[]> {
    this.scanRecursive(rootPath, 0, 0, 1000, 1000);
    return Array.from(this.massMap.values());
  }
  
  private scanRecursive(
    path: string,
    x: number,
    y: number,
    width: number,
    height: number,
    depth: number = 0
  ) {
    try {
      const stats = statSync(path);
      
      if (stats.isDirectory()) {
        const entries = readdirSync(path);
        const mass = this.calculateDirMass(path, stats, entries.length);
        
        this.massMap.set(path, {
          path,
          x: x + width/2,
          y: y + height/2,
          mass,
          radius: Math.sqrt(mass) * 10
        });
        
        // Subdivide space for children (simple grid)
        const cols = Math.ceil(Math.sqrt(entries.length));
        const rows = Math.ceil(entries.length / cols);
        const cellW = width / cols;
        const cellH = height / rows;
        
        entries.forEach((entry, i) => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          this.scanRecursive(
            join(path, entry),
            x + col * cellW,
            y + row * cellH,
            cellW,
            cellH,
            depth + 1
          );
        });
      } else {
        const mass = stats.size / (1024 * 1024); // MB
        this.massMap.set(path, {
          path,
          x,
          y,
          mass,
          radius: Math.sqrt(mass) * 5
        });
      }
    } catch (e) {
      // Skip inaccessible paths
    }
  }
  
  private calculateDirMass(path: string, stats: any, fileCount: number): number {
    // Simple heuristic: size + file count + recency
    const sizeMB = stats.size / (1024 * 1024);
    const ageDays = (Date.now() - stats.mtimeMs) / (1000 * 60 * 60 * 24);
    const recencyBoost = Math.exp(-ageDays / 30);
    
    return sizeMB + fileCount * 0.5 + recencyBoost * 2;
  }
}
```

### Turn 2.2: Topology Visualization Layer (4 hours)

Create `src/renderer/topology-layer.ts`:
```typescript
import * as PIXI from 'pixi.js';
import { MassPoint } from '../core/mass-mapper';

export class TopologyLayer extends PIXI.Container {
  private massSprites: PIXI.Graphics[] = [];
  
  renderMassField(points: MassPoint[]) {
    // Clear previous
    this.removeChildren();
    this.massSprites = [];
    
    // Sort by mass (render big ones first)
    points.sort((a, b) => b.mass - a.mass);
    
    points.forEach(point => {
      const graphics = new PIXI.Graphics();
      
      // Draw gravitational well as concentric circles
      const levels = 3;
      for (let i = levels; i > 0; i--) {
        const radius = point.radius * (i / levels) * 2;
        const alpha = 0.1 * (1 / i);
        
        graphics.lineStyle(1, 0x0088FF, alpha);
        graphics.beginFill(0x0044AA, alpha * 0.5);
        graphics.drawCircle(point.x, point.y, radius);
        graphics.endFill();
      }
      
      // Apply blur for smooth contours
      graphics.filters = [new PIXI.BlurFilter(4)];
      
      this.addChild(graphics);
      this.massSprites.push(graphics);
    });
  }
}
```

### Turn 2.3: Simple Agent with Gravity (4 hours)

Create `src/agents/simple-agent.ts`:
```typescript
import * as PIXI from 'pixi.js';
import { MassPoint } from '../core/mass-mapper';

export class SimpleAgent extends PIXI.Container {
  private velocity = { x: 0, y: 0 };
  private sprite: PIXI.Graphics;
  
  constructor(public id: string, x: number, y: number) {
    super();
    
    this.sprite = new PIXI.Graphics();
    this.sprite.beginFill(0x00FF00);
    this.sprite.drawCircle(0, 0, 5);
    this.sprite.endFill();
    
    // Add glow
    this.sprite.filters = [new PIXI.BlurFilter(2)];
    
    this.addChild(this.sprite);
    this.position.set(x, y);
  }
  
  applyGravity(masses: MassPoint[]) {
    // Simple N-body gravity (good enough for < 100 masses)
    let fx = 0, fy = 0;
    
    masses.forEach(mass => {
      const dx = mass.x - this.x;
      const dy = mass.y - this.y;
      const dist = Math.sqrt(dx*dx + dy*dy);
      
      if (dist > 10 && dist < 500) { // Cutoff for performance
        const force = (mass.mass * 10) / (dist * dist);
        fx += (dx / dist) * force;
        fy += (dy / dist) * force;
      }
    });
    
    // Apply force
    this.velocity.x += fx * 0.01;
    this.velocity.y += fy * 0.01;
    
    // Damping
    this.velocity.x *= 0.98;
    this.velocity.y *= 0.98;
    
    // Update position
    this.x += this.velocity.x;
    this.y += this.velocity.y;
  }
}
```

### Success Criteria
- [ ] Filesystem structure visible as blue gravitational wells
- [ ] Larger directories show stronger gravity
- [ ] Agents drift toward mass concentrations
- [ ] 60 FPS with 10 agents and full filesystem scan

---

## Milestone 3: The GPU Physics Engine (Week 3-4)
**Goal**: Replace CPU physics with full WebGPU field solver

### Turn 3.1: WebGPU Device Setup (4 hours)

Create `src/physics/gpu/device-manager.ts`:
```typescript
export class GPUDeviceManager {
  private device: GPUDevice | null = null;
  
  async initialize(): Promise<GPUDevice> {
    if (!navigator.gpu) {
      throw new Error('WebGPU not supported. Use Chrome 113+');
    }
    
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      throw new Error('No GPU adapter found');
    }
    
    this.device = await adapter.requestDevice();
    
    // Log capabilities
    console.log('GPU initialized:', {
      vendor: adapter.info?.vendor,
      architecture: adapter.info?.architecture,
      device: adapter.info?.device
    });
    
    return this.device;
  }
  
  getDevice(): GPUDevice {
    if (!this.device) throw new Error('GPU not initialized');
    return this.device;
  }
}
```

### Turn 3.2: Field Solver Implementation (8 hours)

Implement the full solver from `uncan_physics_v8.md`:
- Particle deposition
- FFT forward transform
- Spectral division (with sign fix)
- FFT inverse transform
- Gradient computation

### Turn 3.3: Integration & Testing (4 hours)

Replace CPU gravity with GPU field forces.

### Success Criteria
- [ ] WebGPU device acquired
- [ ] Field solver produces smooth potential
- [ ] Agents follow field gradients
- [ ] 14ms compute time per physics frame

---

## Milestone 4: The Wave Dynamics (Week 5)
**Goal**: Add wave propagation for file activity

### Turn 4.1: Wave Equation Solver (6 hours)

Implement FDTD solver from documentation.

### Turn 4.2: Energy Injection System (4 hours)

Connect file changes to wave sources.

### Success Criteria
- [ ] File changes create visible waves
- [ ] Waves propagate at variable speed
- [ ] Agents react to wave fronts

---

## Milestone 5: Intention & Intelligence (Week 6-7)
**Goal**: Full intention system and AI integration

### Turn 5.1: Intention System (6 hours)

Port the complete intention system from documentation.

### Turn 5.2: AI Brain Integration (6 hours)

Implement LLM-based decision making.

### Turn 5.3: Control Modes (4 hours)

Implement Direct/Hybrid/Gardener modes.

### Success Criteria
- [ ] Agents exhibit emergent behavior
- [ ] Gardener mode fully autonomous
- [ ] Hybrid mode blends control

---

## Testing Protocol

### After Each Milestone
```bash
# Performance test
npm run build
npm run preview
# Monitor GPU: chrome://gpu
# Check FPS counter
# Test with actual project files
```

### Continuous Validation
```bash
# Run in project root
npm test -- --watch
# Keep test coverage > 80% for core systems
```

---

## Risk Mitigation

### If GPU Fails
- Milestone 1-2 still deliver value
- Can ship "Physics Lite" version
- Community might contribute GPU solver

### If Performance Issues
- Reduce grid to 128x128
- Limit agent count
- Disable wave equation

### If Burnout Risk
- Each milestone is shippable
- Take breaks between milestones
- Share early, get feedback

---

## Claude Code CLI Commands

For each turn, use these commands:

```bash
# Start of project - create app adjacent to sandbox
cd /Users/grey/War/projects/uncan
mkdir uncan-v8 && cd uncan-v8
npm init vite@latest . -- --template react-ts

# The sandbox is at ../sandbox relative to the app

# After each file creation
npm run dev  # Test immediately

# For testing with sandbox files
cd /Users/grey/War/projects/uncan/sandbox
# Run the sandbox activity script to generate heat
bash ../uncan-v8/sandbox-activity.sh &

# Monitor performance
open chrome://gpu  # Check GPU status
open chrome://tracing  # Profile performance
```

---

## Definition of Done

V8 is complete when:
1. Developers prefer it over traditional IDEs for exploration
2. The physics metaphor feels natural, not forced
3. "Playing the game of work" is genuinely more enjoyable
4. The system remains stable with real-world codebases
5. Others start building on top of your universe

---

## Remember

You're not building a better VS Code. You're building the first development environment designed for humans who think in physics, not text. Every compromise weakens the metaphor. Every shortcut delays the paradigm shift.

The command line had 45 years. Give physics a chance.
