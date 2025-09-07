# Uncan.AI V8 Architecture

## Core Philosophy

**PHYSICS GOVERNS - INTENTIONS PERSIST - EVERYTHING EMERGENT**

Uncan.AI V8 evolves from V7's direct RTS control to a sophisticated physics-governed system where agent behavior emerges from field dynamics. The application remains a single, self-contained, visual environment with zero external dependencies.

## Hybrid Physics Architecture

```
┌──────────────────────────────────────────────────────────┐
│                    GPU (WebGPU Compute)                   │
│  • Screened Poisson Solver (256x256 grid)                │
│  • Wave Equation Solver (FDTD)                           │
│  • Field Gradient Calculation                            │
│  • Particle-to-Grid Deposition (CIC)                     │
│  • Updates at 10Hz                                       │
└─────────────────────┬────────────────────────────────────┘
                      │ Field Forces
                      ↓
┌──────────────────────────────────────────────────────────┐
│                    CPU (Rapier2D)                         │
│  • Rigid Body Dynamics                                   │
│  • Collision Detection                                   │
│  • Contact Resolution                                    │
│  • Intention Execution                                   │
│  • Updates at 10Hz (synchronized)                        │
└─────────────────────┬────────────────────────────────────┘
                      │ State
                      ↓
┌──────────────────────────────────────────────────────────┐
│                 Renderer (PixiJS 8.5)                     │
│  • Layered Visualization                                 │
│  • 60 FPS Interpolation                                  │
│  • Field Topology Layer                                  │
│  • Energy Heatmap Layer                                  │
│  • Vector Field Layer                                    │
└──────────────────────────────────────────────────────────┘
```

## Temporal Decoupling

The V8 architecture operates at three distinct timescales:

```typescript
interface TemporalLayers {
  visualization: {
    frequency: 60,        // Hz
    purpose: 'smooth visual feedback',
    operations: ['rendering', 'interpolation', 'effects']
  },
  physics: {
    frequency: 10,        // Hz
    purpose: 'field dynamics and collision',
    operations: ['Poisson solve', 'wave propagation', 'rigid bodies']
  },
  cognition: {
    frequency: 0.05,      // Hz (every 20 seconds)
    purpose: 'AI decision making',
    operations: ['LLM calls', 'planning', 'intention updates']
  }
}
```

## Field Dynamics System

### GPU Compute Pipeline

```typescript
interface FieldSolver {
  // Grid configuration
  gridSize: 256;                    // 256x256 cells
  cellSize: number;                 // World units per cell
  
  // Compute passes (each frame)
  passes: [
    'ParticleDeposition',          // Agents → Mass grid
    'PoissonSolve',               // Mass → Potential field
    'GradientCompute',            // Potential → Force field
    'WaveUpdate',                 // Wave equation step
    'MetricModulation'            // Wave speed from potential
  ];
  
  // Buffers
  buffers: {
    massGrid: GPUBuffer;          // Agent masses deposited
    potential: GPUBuffer;         // Solved φ field
    gradient: GPUBuffer;          // ∇φ force field
    waveU: GPUBuffer;            // Wave amplitude
    waveV: GPUBuffer;            // Wave velocity
    metric: GPUBuffer;           // Wave speed modulation
  };
}
```

### Screened Poisson Equation

```
∇²φ - κ²φ = αρ

Where:
- φ: Gravitational-like potential
- κ: Screening parameter (falloff)
- α: Coupling strength
- ρ: Mass density (from agents/files)
```

Solved via FFT in spectral space:
```
φ̂(k) = α ρ̂(k) / (|k|² + κ²)
```

### Wave Equation with Metric Modulation

```
∂²ψ/∂t² = c²(x)∇²ψ

Where:
- ψ: Information wave amplitude
- c(x): Variable wave speed
- c(x) = c₀ * exp(-2φ/c_g²)
```

## Filesystem-Physics Mapping

### Mass Heuristics

```typescript
interface FilesystemMass {
  // Directory mass calculation
  directory(path: string): number {
    const size = getTotalSize(path);        // Bytes
    const fileCount = getFileCount(path);
    const gitActivity = getCommitCount(path, 30); // Last 30 days
    
    return (
      size / 1024 / 1024 +                  // MB contributes to mass
      fileCount * 0.5 +                      // Each file adds 0.5
      gitActivity * 2.0                      // Recent activity multiplier
    );
  }
  
  // File mass calculation
  file(path: string): number {
    const size = getFileSize(path);
    const lastModified = getLastModified(path);
    const ageDecay = Math.exp(-ageInDays(lastModified) / 30);
    
    return (size / 1024 / 1024) * (1 + ageDecay);
  }
}
```

### Energy/Heat from I/O

```typescript
interface FilesystemEnergy {
  // Real-time monitoring
  monitor: FSWatcher;                       // chokidar or native
  
  // Energy injection on events
  onFileChange(path: string): void {
    const energy = 10.0;                    // Base energy
    const position = getFilePosition(path);
    
    // Inject into heatmap texture
    heatmap.splat(position, energy);
    
    // Trigger wave pulse
    waveSolver.addSource(position, energy);
  }
  
  // Decay function
  updateHeat(dt: number): void {
    heatmap.decay(dt * 0.1);               // 10% decay per second
  }
}
```

## Intention Governance Layer

### Data Flow

```
User Input → Intention Setting → Physics Simulation → Emergent Behavior
     ↓              ↓                    ↓                    ↓
  (optional)   (persistent)      (continuous forces)    (observable)
   Direct      Parameters         Field + Intent         Movement
   Command                         Integration
```

### Intention Persistence

```typescript
class IntentionSystem {
  // Intentions persist across frames
  private intentions: Map<AgentId, AgentIntention>;
  
  // Convert V7 commands to intentions
  translateCommand(cmd: Command): AgentIntention {
    switch(cmd.type) {
      case 'move':
        return {
          goal_vector: cmd.target,
          velocity_preference: 1.0,
          gradient_following: 0.0,    // Direct movement
          interrupt_timer: 10.0        // Short-lived
        };
      
      case 'explore':
        return {
          goal_vector: null,
          velocity_preference: 0.5,
          gradient_following: 0.8,     // Follow field
          orbital_preference: 'solo',
          interrupt_timer: 60.0        // Long exploration
        };
    }
  }
  
  // Merge physics forces with intention
  computeAgentForce(agent: Agent): Vector2 {
    const fieldForce = getFieldForce(agent.position);
    const intentForce = getIntentionForce(agent);
    
    // Weighted combination
    return blend(
      fieldForce,
      agent.intention.gradient_following,
      intentForce,
      agent.intention.velocity_preference
    );
  }
}
```

## Visualization Layers (MVP)

### Three Toggleable Layers

```typescript
interface VisualizationLayers {
  topology: {
    enabled: boolean;
    description: 'Gravitational contours from mass',
    implementation: 'Gaussian blur on mass sprites',
    performance: 'Negligible (sprite-based)'
  },
  
  heatmap: {
    enabled: boolean;
    description: 'Real-time file I/O activity',
    implementation: 'Decaying texture with color ramp',
    performance: 'Low (single texture update)'
  },
  
  vectors: {
    enabled: boolean;
    description: 'Agent intentions and field gradients',
    implementation: 'PIXI.Graphics lines',
    performance: 'Medium (many draw calls)'
  }
}
```

### Layer Controls

```typescript
// Runtime toggle
universe.toggleLayer('topology', true);
universe.toggleLayer('heatmap', false);
universe.toggleLayer('vectors', true);

// Adaptive LOD (future)
universe.setLODStrategy('auto');  // Not in V8 MVP
```

## Security & Offline Guarantees

### Enterprise Requirements

```typescript
interface SecurityGuarantees {
  // NO external data transmission
  network: {
    allowed: ['localhost', '127.0.0.1'],
    blocked: ['*'],
    exceptions: ['LLM API calls if configured']
  },
  
  // All computation local
  computation: {
    gpu: 'Local device WebGPU',
    cpu: 'Local process',
    storage: 'Local filesystem only'
  },
  
  // Data isolation
  filesystem: {
    sandbox: true,
    access: 'Read-only by default',
    writes: 'Require explicit permission'
  },
  
  // Offline operation
  offline: {
    required_features: 'All core features work offline',
    optional_features: ['LLM integration'],
    fallback: 'Scripted behaviors if no LLM'
  }
}
```

### Compliance Statement

```
Uncan.AI V8 operates entirely on the user's local machine. 
No project data, source code, or usage metrics are transmitted 
to external servers. The application requires only:

1. WebGPU-capable browser or Tauri runtime
2. Local filesystem access (read-only by default)
3. Optional: LLM API key for AI features

All physics simulations, field calculations, and agent behaviors 
are computed locally using the device's GPU and CPU.
```

## Performance Architecture

### GPU Utilization

```typescript
interface GPUWorkload {
  // Compute passes per physics frame (100ms)
  passes: {
    particleDeposition: '2ms',
    fftForward: '3ms',
    spectralDivision: '1ms',
    fftInverse: '3ms',
    gradientCompute: '2ms',
    waveStep: '2ms',
    metricUpdate: '1ms'
  },
  
  totalCompute: '14ms',              // Well under 100ms budget
  
  // Memory usage
  buffers: {
    fields: '256×256×4×4 = 1MB',    // Per field (float32)
    totalFields: 6,                  // φ, ∇φ, ψ, v, ρ, metric
    agentData: '10000×32 = 320KB',  // Max agents
    total: '~7MB'                    // GPU memory
  }
}
```

### CPU-GPU Synchronization

```typescript
class HybridPhysics {
  private gpu: FieldSolver;
  private cpu: RapierWorld;
  
  async update(dt: number) {
    // 1. Deposit agent masses to GPU
    await this.gpu.depositParticles(this.agents);
    
    // 2. Solve fields on GPU
    await this.gpu.solveFields();
    
    // 3. Read back forces
    const forces = await this.gpu.readGradient();
    
    // 4. Apply forces in Rapier
    this.cpu.applyForces(forces);
    
    // 5. Step Rapier simulation
    this.cpu.step(dt);
    
    // 6. Update agent positions
    this.syncAgentPositions();
  }
}
```

## Technology Stack

```json
{
  "physics": {
    "cpu": "@dimforge/rapier2d-compat@0.12.0",
    "gpu": "WebGPU (native)",
    "fft": "Integrated FFT library (TBD from research)"
  },
  "renderer": "pixi.js@8.5.0",
  "ui": "react@19.0.0",
  "filesystem": "chokidar@4.0.0",
  "framework": "@tauri-apps/api@2.0.0",
  "language": "typescript@5.5.0",
  "shaders": "WGSL (native)",
  "bundler": "vite@5.0.0",
  "ai": "@anthropic-ai/sdk@0.27.0"
}
```

## State Management

### Unified Physics State

```typescript
class UniverseState {
  // Hybrid physics
  private gpuPhysics: FieldSolver;
  private cpuPhysics: RapierWorld;
  
  // Agent management
  private agents: Map<string, Agent>;
  private intentions: Map<string, AgentIntention>;
  
  // Filesystem mapping
  private territories: Map<string, Territory>;
  private massField: Float32Array;
  
  // Temporal decoupling
  private vizClock: number = 0;      // 60Hz
  private physicsClock: number = 0;  // 10Hz
  private aiClock: number = 0;       // 0.05Hz
  
  update(deltaTime: number) {
    // Update clocks
    this.vizClock += deltaTime;
    this.physicsClock += deltaTime;
    this.aiClock += deltaTime;
    
    // Physics at 10Hz
    if (this.physicsClock >= 0.1) {
      await this.updatePhysics();
      this.physicsClock = 0;
    }
    
    // AI at 0.05Hz
    if (this.aiClock >= 20.0) {
      this.checkInterrupts();
      this.aiClock = 0;
    }
    
    // Visualization every frame
    this.interpolatePositions(deltaTime);
  }
}
```

## Architecture Principles

1. **Physics Truth**: Field dynamics govern all agent behavior
2. **Temporal Decoupling**: Different systems at different rates
3. **GPU First**: Heavy computation on GPU, logic on CPU
4. **Intention Persistence**: Behavior parameters, not commands
5. **Offline First**: Everything works without internet
6. **Visual Supremacy**: Every computation has visual representation
7. **Emergent Behavior**: Complexity from simple rules

## V8 Architectural Innovations

### Compared to V7

| Aspect | V7 | V8 |
|--------|----|----|
| Control | Direct commands | Intention-based |
| Physics | Simple collision | Field dynamics |
| Computation | CPU only | Hybrid CPU/GPU |
| Behavior | Scripted | Emergent |
| Visualization | Single layer | Multi-layer |
| Time | Synchronized | Decoupled |

### Key Differentiators

1. **Liminal Space**: Agents exist in a field that affects behavior
2. **GPU Acceleration**: Real-time field solving at scale
3. **Intention System**: Persistent behavior vs transient commands
4. **Filesystem Energy**: Live coding affects the universe
5. **Emergent Swarms**: Agents self-organize via physics

## Common Anti-Patterns to Avoid

❌ **Direct State Manipulation**: Always go through physics
❌ **Synchronous GPU Calls**: Use async/await for GPU ops
❌ **High-Frequency Intentions**: Intentions should be stable
❌ **Ignoring Field**: Agents should respect field forces
❌ **Fixed Behaviors**: Embrace emergence
❌ **External Dependencies**: Keep everything local

## Summary

Uncan.AI V8 transforms the V7 RTS foundation into a living physics simulation where:
- GPU fields create emergent behavior
- Intentions persist across time
- Filesystem activity drives energy
- Everything computes locally
- Control ranges from direct to observational
- 60 FPS visualization remains paramount

Think of it as StarCraft meets Plasma Physics meets VSCode, where the editor IS the physics simulation, and code changes ripple through spacetime.

---
