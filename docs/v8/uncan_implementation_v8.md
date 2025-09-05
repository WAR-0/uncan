# Uncan.AI V8 Implementation Plan

## Upgrade Path: V7 to V8 in Phases

This guide takes you from a working V7 system to a full V8 physics-governed universe. Each phase builds on the previous while maintaining a working application.

## Prerequisites

```bash
# Verify WebGPU support
navigator.gpu ? 'WebGPU Available' : 'WebGPU Required - Upgrade Browser'

# Additional dependencies for V8
npm install chokidar@4.0.0      # Filesystem monitoring
npm install gl-matrix@3.4.3     # Vector math
npm install comlink@4.4.1       # WebWorker communication

# Research-based FFT library (choose one)
npm install @webgpu/fft          # If available
# OR implement from reference
```

## Phase 1: WebGPU Infrastructure (2 hours)

### Goal
Establish GPU compute pipeline alongside existing Rapier2D physics.

### Implementation

```typescript
// src/physics/gpu/field-solver.ts
export class FieldSolver {
  private device: GPUDevice;
  private gridSize = 256;
  
  // Buffers
  private massBuffer: GPUBuffer;
  private potentialBuffer: GPUBuffer;
  private gradientBuffer: GPUBuffer;
  
  // Compute pipelines
  private depositionPipeline: GPUComputePipeline;
  private poissonPipeline: GPUComputePipeline;
  private gradientPipeline: GPUComputePipeline;
  
  async initialize() {
    // Request WebGPU device
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) throw new Error('WebGPU not available');
    
    this.device = await adapter.requestDevice();
    
    // Create buffers
    const bufferSize = this.gridSize * this.gridSize * 4; // float32
    
    this.massBuffer = this.device.createBuffer({
      size: bufferSize,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST
    });
    
    this.potentialBuffer = this.device.createBuffer({
      size: bufferSize,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC
    });
    
    // Load compute shaders
    await this.createComputePipelines();
  }
  
  async createComputePipelines() {
    // Particle deposition shader
    const depositionShader = `
      @group(0) @binding(0) var<storage, read> agents: array<Agent>;
      @group(0) @binding(1) var<storage, read_write> mass: array<f32>;
      
      struct Agent {
        position: vec2<f32>,
        mass: f32,
        screening: f32
      }
      
      @compute @workgroup_size(256)
      fn main(@builtin(global_invocation_id) id: vec3<u32>) {
        let idx = id.x;
        if (idx >= arrayLength(&agents)) { return; }
        
        let agent = agents[idx];
        let grid_pos = vec2<i32>(agent.position * ${this.gridSize}.0);
        
        // CIC deposition (Cloud-in-Cell)
        let fx = fract(agent.position.x);
        let fy = fract(agent.position.y);
        
        // Deposit to 4 nearest grid points
        atomicAdd(&mass[grid_pos.y * ${this.gridSize} + grid_pos.x], 
                  agent.mass * (1.0 - fx) * (1.0 - fy));
        // ... (other 3 corners)
      }
    `;
    
    // Create pipeline from shader
    this.depositionPipeline = await this.createPipeline(depositionShader);
  }
}
```

### FFT Integration

```typescript
// src/physics/gpu/fft-solver.ts
import { FFT } from '@webgpu/fft'; // Or custom implementation

export class PoissonFFTSolver {
  private fft: FFT;
  private gridSize = 256;
  
  async initialize(device: GPUDevice) {
    this.fft = new FFT(device, this.gridSize);
  }
  
  async solvePoissonEquation(
    massGrid: GPUBuffer,
    screening: number
  ): Promise<GPUBuffer> {
    // Forward FFT
    const massSpectral = await this.fft.forward(massGrid);
    
    // Spectral division: φ̂(k) = ρ̂(k) / (|k|² + κ²)
    const potentialSpectral = await this.spectralDivision(
      massSpectral, 
      screening
    );
    
    // Inverse FFT
    const potential = await this.fft.inverse(potentialSpectral);
    
    return potential;
  }
  
  private async spectralDivision(
    spectral: GPUBuffer,
    kappa: number
  ): GPUBuffer {
    // Shader that divides by (k² + κ²) in frequency space
    const shader = `
      @group(0) @binding(0) var<storage, read_write> spectral: array<vec2<f32>>;
      
      @compute @workgroup_size(16, 16)
      fn main(@builtin(global_invocation_id) id: vec3<u32>) {
        let kx = f32(id.x) - 128.0;
        let ky = f32(id.y) - 128.0;
        let k_squared = kx * kx + ky * ky;
        
        let denominator = k_squared + ${kappa * kappa};
        let idx = id.y * 256u + id.x;
        
        spectral[idx] = spectral[idx] / denominator;
      }
    `;
    
    return this.dispatch(shader, spectral);
  }
}
```

### Success Criteria
- [x] WebGPU device acquired
- [x] Compute pipelines created
- [x] FFT library integrated
- [x] Basic field solve working

---

## Phase 2: Filesystem Mass Mapping (2 hours)

### Goal
Map project structure to mass field with real-time monitoring.

### Implementation

```typescript
// src/filesystem/mass-mapper.ts
import { watch } from 'chokidar';
import { statSync, readdirSync } from 'fs';
import { execSync } from 'child_process';

export class FilesystemMassMapper {
  private massMap: Map<string, number> = new Map();
  private watcher: FSWatcher;
  private gridMapping: Float32Array;
  
  constructor(private gridSize: number = 256) {
    this.gridMapping = new Float32Array(gridSize * gridSize);
  }
  
  async initialize(rootPath: string) {
    // Initial scan
    await this.scanDirectory(rootPath);
    
    // Setup file watcher
    this.watcher = watch(rootPath, {
      persistent: true,
      ignoreInitial: true
    });
    
    this.watcher
      .on('add', path => this.updateFileMass(path))
      .on('change', path => this.injectEnergy(path))
      .on('unlink', path => this.removeFileMass(path));
  }
  
  private async scanDirectory(path: string, depth = 0) {
    const stats = statSync(path);
    
    if (stats.isDirectory()) {
      // Calculate directory mass
      const mass = this.calculateDirectoryMass(path);
      this.massMap.set(path, mass);
      
      // Recurse into subdirectories
      const entries = readdirSync(path);
      for (const entry of entries) {
        if (!entry.startsWith('.')) {
          await this.scanDirectory(`${path}/${entry}`, depth + 1);
        }
      }
    } else {
      // Calculate file mass
      const mass = this.calculateFileMass(path, stats);
      this.massMap.set(path, mass);
    }
    
    // Map to spatial position
    this.mapToGrid(path, depth);
  }
  
  private calculateDirectoryMass(path: string): number {
    // Size contribution
    const totalSize = this.getDirectorySize(path);
    const sizeMass = totalSize / (1024 * 1024); // MB
    
    // Git activity contribution
    let gitMass = 0;
    try {
      const commits = execSync(
        `git log --oneline --since="30 days ago" -- ${path} | wc -l`,
        { cwd: path }
      ).toString().trim();
      gitMass = parseInt(commits) * 2.0;
    } catch (e) {
      // Not a git repo or no history
    }
    
    // File count contribution
    const fileCount = readdirSync(path).length;
    const countMass = fileCount * 0.5;
    
    return sizeMass + gitMass + countMass;
  }
  
  private calculateFileMass(path: string, stats: Stats): number {
    const sizeMB = stats.size / (1024 * 1024);
    const ageInDays = (Date.now() - stats.mtimeMs) / (1000 * 60 * 60 * 24);
    const ageMultiplier = Math.exp(-ageInDays / 30); // Decay over 30 days
    
    return sizeMB * (1 + ageMultiplier);
  }
  
  private mapToGrid(path: string, depth: number) {
    // Use tree-map algorithm to assign spatial position
    // Simplified: spiral out from center based on depth
    const angle = (this.massMap.size * 0.618) * Math.PI * 2; // Golden ratio
    const radius = Math.sqrt(depth + 1) * 20;
    
    const x = Math.floor(128 + radius * Math.cos(angle));
    const y = Math.floor(128 + radius * Math.sin(angle));
    
    if (x >= 0 && x < 256 && y >= 0 && y < 256) {
      const idx = y * 256 + x;
      this.gridMapping[idx] += this.massMap.get(path) || 0;
    }
  }
  
  private injectEnergy(path: string) {
    // Emit event for heat map update
    this.emit('fileActivity', {
      path,
      position: this.getFilePosition(path),
      energy: 10.0
    });
  }
  
  getGPUMassBuffer(): Float32Array {
    return this.gridMapping;
  }
}
```

### Energy Heatmap

```typescript
// src/physics/gpu/heatmap.ts
export class EnergyHeatmap {
  private heatTexture: GPUTexture;
  private decayRate = 0.95; // Per second
  
  async initialize(device: GPUDevice) {
    this.heatTexture = device.createTexture({
      size: { width: 256, height: 256 },
      format: 'r32float',
      usage: GPUTextureUsage.STORAGE_BINDING | 
             GPUTextureUsage.TEXTURE_BINDING
    });
  }
  
  splat(position: Vector2, energy: number) {
    // Add energy at position with Gaussian falloff
    const splatShader = `
      @group(0) @binding(0) var heat: texture_storage_2d<r32float, read_write>;
      
      @compute @workgroup_size(16, 16)
      fn main(@builtin(global_invocation_id) id: vec3<u32>) {
        let pos = vec2<f32>(id.xy);
        let center = vec2<f32>(${position.x}, ${position.y});
        let dist = distance(pos, center);
        
        let gaussian = ${energy} * exp(-dist * dist / 100.0);
        let current = textureLoad(heat, id.xy).r;
        
        textureStore(heat, id.xy, vec4(current + gaussian, 0, 0, 0));
      }
    `;
    
    this.dispatch(splatShader);
  }
  
  decay(dt: number) {
    const factor = Math.pow(this.decayRate, dt);
    
    const decayShader = `
      @group(0) @binding(0) var heat: texture_storage_2d<r32float, read_write>;
      
      @compute @workgroup_size(16, 16)
      fn main(@builtin(global_invocation_id) id: vec3<u32>) {
        let current = textureLoad(heat, id.xy).r;
        textureStore(heat, id.xy, vec4(current * ${factor}, 0, 0, 0));
      }
    `;
    
    this.dispatch(decayShader);
  }
}
```

### Success Criteria
- [x] Filesystem scanned and mapped
- [x] Mass calculated from size/activity
- [x] File watcher active
- [x] Energy injection on changes
- [x] Heat decay implemented

---

## Phase 3: Agent Intention System (2 hours)

### Goal
Replace direct commands with persistent intentions.

### Implementation

```typescript
// src/agents/intention.ts
export class AgentIntention {
  // Movement preferences
  goal_vector: Vector2 | null = null;
  velocity_preference: number = 0.5;
  orbital_preference: 'binary' | 'solo' | 'swarm' = 'solo';
  
  // Mass dynamics
  mass_strategy: 'accumulate' | 'stable' | 'dissipate' = 'stable';
  decay_tau: number = 50;
  
  // Field interaction
  gradient_following: number = 0.5;
  screening_adaptive: boolean = false;
  
  // Interrupt conditions
  interrupt_timer: number = 30.0;
  interrupt_on_collision: boolean = true;
  interrupt_on_priority: boolean = true;
  
  private time_since_set: number = 0;
  
  update(dt: number, context: AgentContext): boolean {
    this.time_since_set += dt;
    
    // Check interrupt conditions
    if (this.time_since_set >= this.interrupt_timer) {
      return true; // Request interrupt
    }
    
    if (this.interrupt_on_collision && context.hasCollision) {
      return true;
    }
    
    if (this.interrupt_on_priority && context.priorityEvent) {
      return true;
    }
    
    return false;
  }
  
  // Blend with field forces
  computeDesiredForce(agent: Agent, fieldGradient: Vector2): Vector2 {
    const force = { x: 0, y: 0 };
    
    // Goal-directed component
    if (this.goal_vector) {
      const toGoal = {
        x: this.goal_vector.x - agent.position.x,
        y: this.goal_vector.y - agent.position.y
      };
      const dist = Math.sqrt(toGoal.x ** 2 + toGoal.y ** 2);
      
      if (dist > 0.1) {
        force.x += (toGoal.x / dist) * this.velocity_preference * 10;
        force.y += (toGoal.y / dist) * this.velocity_preference * 10;
      }
    }
    
    // Field-following component
    force.x += fieldGradient.x * this.gradient_following * 5;
    force.y += fieldGradient.y * this.gradient_following * 5;
    
    // Orbital behavior
    if (this.orbital_preference === 'binary') {
      const tangent = { x: -fieldGradient.y, y: fieldGradient.x };
      force.x += tangent.x * 0.3;
      force.y += tangent.y * 0.3;
    }
    
    return force;
  }
}
```

### V7 Command Translation

```typescript
// src/agents/command-translator.ts
export class CommandTranslator {
  // Convert V7 commands to V8 intentions
  static translateCommand(command: V7Command): AgentIntention {
    const intention = new AgentIntention();
    
    switch (command.type) {
      case 'moveTo':
        // Direct movement - ignore field
        intention.goal_vector = command.target;
        intention.velocity_preference = 1.0;
        intention.gradient_following = 0.0;
        intention.interrupt_timer = 10.0;
        break;
        
      case 'patrol':
        // Follow waypoints with field assistance
        intention.goal_vector = command.waypoints[0];
        intention.velocity_preference = 0.6;
        intention.gradient_following = 0.4;
        intention.interrupt_timer = 30.0;
        break;
        
      case 'explore':
        // Pure field following
        intention.goal_vector = null;
        intention.velocity_preference = 0.3;
        intention.gradient_following = 0.8;
        intention.orbital_preference = 'swarm';
        intention.interrupt_timer = 60.0;
        break;
        
      case 'stop':
        // Clear intention
        intention.goal_vector = null;
        intention.velocity_preference = 0.0;
        intention.gradient_following = 0.0;
        intention.interrupt_timer = 1.0;
        break;
    }
    
    return intention;
  }
}

// Modify Agent class
class Agent {
  private intention: AgentIntention = new AgentIntention();
  
  // V7 compatible method
  moveTo(target: Vector2) {
    this.intention = CommandTranslator.translateCommand({
      type: 'moveTo',
      target
    });
  }
  
  // V8 native method
  setIntention(intention: Partial<AgentIntention>) {
    Object.assign(this.intention, intention);
  }
}
```

### Success Criteria
- [x] Intention class implemented
- [x] V7 commands translated
- [x] Force blending working
- [x] Interrupt system active
- [x] Orbital behaviors visible

---

## Phase 4: Wave Equation Solver (2 hours)

### Goal
Implement FDTD wave propagation with metric modulation.

### Implementation

```typescript
// src/physics/gpu/wave-solver.ts
export class WaveSolver {
  private gridSize = 256;
  private dt = 0.01; // Time step
  
  // Wave fields
  private waveU: GPUBuffer;      // Current amplitude
  private waveV: GPUBuffer;      // Velocity
  private metric: GPUBuffer;     // Wave speed field
  
  async initialize(device: GPUDevice) {
    const bufferSize = this.gridSize * this.gridSize * 4;
    
    this.waveU = device.createBuffer({
      size: bufferSize,
      usage: GPUBufferUsage.STORAGE
    });
    
    this.waveV = device.createBuffer({
      size: bufferSize,
      usage: GPUBufferUsage.STORAGE
    });
  }
  
  async step(potential: GPUBuffer) {
    // Update metric from potential
    await this.updateMetric(potential);
    
    // FDTD update
    const waveShader = `
      @group(0) @binding(0) var<storage, read_write> u: array<f32>;
      @group(0) @binding(1) var<storage, read_write> v: array<f32>;
      @group(0) @binding(2) var<storage, read> metric: array<f32>;
      
      fn laplacian(idx: u32) -> f32 {
        let x = idx % 256u;
        let y = idx / 256u;
        
        // 5-point stencil
        let center = u[idx];
        let left = u[y * 256u + ((x - 1u) % 256u)];
        let right = u[y * 256u + ((x + 1u) % 256u)];
        let up = u[((y - 1u) % 256u) * 256u + x];
        let down = u[((y + 1u) % 256u) * 256u + x];
        
        return (left + right + up + down - 4.0 * center);
      }
      
      @compute @workgroup_size(256)
      fn main(@builtin(global_invocation_id) id: vec3<u32>) {
        let idx = id.x;
        if (idx >= 256u * 256u) { return; }
        
        // Wave equation: ∂²u/∂t² = c²∇²u
        let c_squared = metric[idx];
        let laplace = laplacian(idx);
        
        // Leapfrog integration
        v[idx] += c_squared * laplace * ${this.dt};
        u[idx] += v[idx] * ${this.dt};
        
        // Sponge layer damping near edges
        let x = f32(idx % 256u);
        let y = f32(idx / 256u);
        let edge_dist = min(min(x, 256.0 - x), min(y, 256.0 - y));
        
        if (edge_dist < 20.0) {
          let damping = exp(-0.5 * (20.0 - edge_dist));
          v[idx] *= damping;
        }
      }
    `;
    
    await this.dispatch(waveShader);
  }
  
  async updateMetric(potential: GPUBuffer) {
    // c(x) = c₀ * exp(-2φ/c_g²)
    const metricShader = `
      @group(0) @binding(0) var<storage, read> potential: array<f32>;
      @group(0) @binding(1) var<storage, read_write> metric: array<f32>;
      
      @compute @workgroup_size(256)
      fn main(@builtin(global_invocation_id) id: vec3<u32>) {
        let idx = id.x;
        if (idx >= 256u * 256u) { return; }
        
        let phi = potential[idx];
        let c0 = 50.0;  // Base wave speed
        let cg = 10.0;  // Coupling strength
        
        // Metric modulation
        metric[idx] = c0 * c0 * exp(-2.0 * phi / (cg * cg));
      }
    `;
    
    await this.dispatch(metricShader);
  }
  
  addSource(position: Vector2, amplitude: number) {
    // Inject wave source
    const sourceShader = `
      @group(0) @binding(0) var<storage, read_write> u: array<f32>;
      
      @compute @workgroup_size(16, 16)
      fn main(@builtin(global_invocation_id) id: vec3<u32>) {
        let pos = vec2<f32>(id.xy);
        let source = vec2<f32>(${position.x}, ${position.y});
        let dist = distance(pos, source);
        
        if (dist < 5.0) {
          let idx = id.y * 256u + id.x;
          u[idx] += ${amplitude} * exp(-dist * dist / 4.0);
        }
      }
    `;
    
    this.dispatch(sourceShader);
  }
}
```

### Success Criteria
- [x] Wave equation implemented
- [x] Metric modulation from potential
- [x] Sponge boundary conditions
- [x] Wave sources working
- [x] Stable propagation

---

## Phase 5: Visualization Layers (2 hours)

### Goal
Implement three toggleable visualization layers.

### Implementation

```typescript
// src/renderer/layers/topology-layer.ts
export class TopologyLayer extends PIXI.Container {
  private blurFilter: PIXI.BlurFilter;
  
  constructor() {
    super();
    this.blurFilter = new PIXI.BlurFilter(8);
    this.filters = [this.blurFilter];
  }
  
  updateFromMassField(massField: Float32Array) {
    this.removeChildren();
    
    // Create sprites for mass concentrations
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const mass = massField[y * 256 + x];
        
        if (mass > 0.1) {
          const sprite = new PIXI.Graphics();
          sprite.beginFill(0x0088FF, Math.min(mass / 10, 1.0));
          sprite.drawCircle(0, 0, Math.sqrt(mass) * 5);
          sprite.position.set(x * 4, y * 4); // Scale to screen
          
          this.addChild(sprite);
        }
      }
    }
  }
}

// src/renderer/layers/heatmap-layer.ts
export class HeatmapLayer extends PIXI.Container {
  private heatSprite: PIXI.Sprite;
  private colorMapShader: PIXI.Filter;
  
  constructor() {
    super();
    
    // Custom shader for color mapping
    const fragment = `
      precision mediump float;
      varying vec2 vTextureCoord;
      uniform sampler2D uSampler;
      
      vec3 heatmap(float t) {
        // Black -> Red -> Yellow -> White
        vec3 color;
        if (t < 0.33) {
          color = mix(vec3(0,0,0), vec3(1,0,0), t * 3.0);
        } else if (t < 0.66) {
          color = mix(vec3(1,0,0), vec3(1,1,0), (t - 0.33) * 3.0);
        } else {
          color = mix(vec3(1,1,0), vec3(1,1,1), (t - 0.66) * 3.0);
        }
        return color;
      }
      
      void main() {
        float heat = texture2D(uSampler, vTextureCoord).r;
        gl_FragColor = vec4(heatmap(heat), heat);
      }
    `;
    
    this.colorMapShader = new PIXI.Filter(null, fragment);
    this.filters = [this.colorMapShader];
  }
  
  updateFromHeatTexture(heatData: Float32Array) {
    // Create texture from heat data
    const texture = PIXI.Texture.fromBuffer(
      heatData,
      256, 256,
      { format: PIXI.FORMATS.RED }
    );
    
    this.heatSprite = new PIXI.Sprite(texture);
    this.heatSprite.scale.set(4, 4); // Scale to screen
    
    this.removeChildren();
    this.addChild(this.heatSprite);
  }
}

// src/renderer/layers/vector-layer.ts
export class VectorLayer extends PIXI.Container {
  private graphics: PIXI.Graphics;
  
  constructor() {
    super();
    this.graphics = new PIXI.Graphics();
    this.addChild(this.graphics);
  }
  
  updateVectors(agents: Agent[], fieldGradient: Float32Array) {
    this.graphics.clear();
    this.graphics.lineStyle(1, 0x00FFFF, 0.5);
    
    // Agent intention vectors
    agents.forEach(agent => {
      if (agent.intention.goal_vector) {
        const from = agent.position;
        const to = agent.intention.goal_vector;
        
        this.graphics.moveTo(from.x, from.y);
        this.graphics.lineTo(
          from.x + (to.x - from.x) * 0.1,
          from.y + (to.y - from.y) * 0.1
        );
        
        // Arrowhead
        this.drawArrowhead(from, to);
      }
    });
    
    // Sample field gradient
    this.graphics.lineStyle(0.5, 0xFF00FF, 0.3);
    
    for (let y = 8; y < 256; y += 16) {
      for (let x = 8; x < 256; x += 16) {
        const idx = y * 256 + x;
        const gx = fieldGradient[idx * 2];
        const gy = fieldGradient[idx * 2 + 1];
        
        if (Math.abs(gx) + Math.abs(gy) > 0.01) {
          const scale = 10;
          this.graphics.moveTo(x * 4, y * 4);
          this.graphics.lineTo(x * 4 + gx * scale, y * 4 + gy * scale);
        }
      }
    }
  }
}
```

### Layer Management

```typescript
// src/renderer/universe-v8.ts
export class UniverseRenderer {
  private layers: {
    topology: TopologyLayer,
    heatmap: HeatmapLayer,
    vectors: VectorLayer,
    agents: PIXI.Container
  };
  
  private layerVisibility = {
    topology: true,
    heatmap: true,
    vectors: false  // Off by default for performance
  };
  
  toggleLayer(layer: keyof typeof this.layers, visible: boolean) {
    this.layerVisibility[layer] = visible;
    this.layers[layer].visible = visible;
  }
  
  update(state: UniverseState) {
    // Update each layer
    if (this.layerVisibility.topology) {
      this.layers.topology.updateFromMassField(state.massField);
    }
    
    if (this.layerVisibility.heatmap) {
      this.layers.heatmap.updateFromHeatTexture(state.heatField);
    }
    
    if (this.layerVisibility.vectors) {
      this.layers.vectors.updateVectors(state.agents, state.gradient);
    }
    
    // Always update agents
    this.updateAgents(state.agents);
  }
}
```

### Success Criteria
- [x] Topology layer shows mass
- [x] Heatmap shows activity
- [x] Vectors show intentions
- [x] Layers toggleable
- [x] Performance acceptable

---

## Phase 6: Integration & Polish (2 hours)

### Goal
Connect all systems and ensure smooth operation.

### Main Loop Integration

```typescript
// src/main.ts
export class UncanV8 {
  // Physics systems
  private gpuPhysics: FieldSolver;
  private cpuPhysics: RapierWorld;
  private waveSolver: WaveSolver;
  
  // Filesystem
  private massMapper: FilesystemMassMapper;
  private heatmap: EnergyHeatmap;
  
  // Rendering
  private renderer: UniverseRenderer;
  
  // Timing
  private physicsAccumulator = 0;
  private aiAccumulator = 0;
  
  async initialize() {
    // Check WebGPU
    if (!navigator.gpu) {
      throw new Error('WebGPU required. Please use Chrome/Edge.');
    }
    
    // Initialize all systems
    await this.gpuPhysics.initialize();
    await this.cpuPhysics.initialize();
    await this.waveSolver.initialize();
    await this.massMapper.initialize('./');
    await this.renderer.initialize();
    
    // Start main loop
    this.startLoop();
  }
  
  private startLoop() {
    let lastTime = performance.now();
    
    const frame = (currentTime: number) => {
      const dt = (currentTime - lastTime) / 1000;
      lastTime = currentTime;
      
      this.update(dt);
      requestAnimationFrame(frame);
    };
    
    requestAnimationFrame(frame);
  }
  
  private async update(dt: number) {
    // Accumulate time for physics (10Hz)
    this.physicsAccumulator += dt;
    
    if (this.physicsAccumulator >= 0.1) {
      await this.updatePhysics();
      this.physicsAccumulator = 0;
    }
    
    // AI updates (0.05Hz)
    this.aiAccumulator += dt;
    
    if (this.aiAccumulator >= 20.0) {
      this.checkInterrupts();
      this.aiAccumulator = 0;
    }
    
    // Visualization every frame (60Hz)
    this.renderer.update(this.getState());
  }
  
  private async updatePhysics() {
    // 1. Update mass from filesystem
    const mass = this.massMapper.getGPUMassBuffer();
    await this.gpuPhysics.uploadMass(mass);
    
    // 2. Solve Poisson equation
    const potential = await this.gpuPhysics.solvePoissonEquation();
    
    // 3. Compute gradient
    const gradient = await this.gpuPhysics.computeGradient(potential);
    
    // 4. Update wave equation
    await this.waveSolver.step(potential);
    
    // 5. Apply forces to agents
    const forces = await this.gpuPhysics.readGradient();
    this.applyForcesToAgents(forces);
    
    // 6. Step Rapier
    this.cpuPhysics.step();
    
    // 7. Update heat decay
    this.heatmap.decay(0.1);
  }
  
  private applyForcesToAgents(fieldForces: Float32Array) {
    this.agents.forEach((agent, idx) => {
      // Get field force at agent position
      const fieldForce = {
        x: fieldForces[idx * 2],
        y: fieldForces[idx * 2 + 1]
      };
      
      // Compute intention force
      const intentForce = agent.intention.computeDesiredForce(
        agent,
        fieldForce
      );
      
      // Apply combined force
      agent.body.addForce(intentForce, true);
      
      // Update mass dynamics
      if (agent.intention.mass_strategy === 'accumulate') {
        agent.mass += 0.1;
      } else if (agent.intention.mass_strategy === 'dissipate') {
        agent.mass -= (agent.mass - agent.mass_base) / agent.intention.decay_tau;
      }
    });
  }
}
```

### Performance Monitoring

```typescript
// src/debug/performance.ts
export class PerformanceMonitor {
  private stats = {
    fps: 0,
    physics: 0,
    gpu: 0,
    cpu: 0
  };
  
  measureGPU(fn: () => Promise<void>): Promise<void> {
    const start = performance.now();
    await fn();
    this.stats.gpu = performance.now() - start;
  }
  
  display() {
    const panel = document.getElementById('perf-panel');
    panel.innerHTML = `
      FPS: ${this.stats.fps.toFixed(0)}
      Physics: ${this.stats.physics.toFixed(1)}ms
      GPU: ${this.stats.gpu.toFixed(1)}ms
      CPU: ${this.stats.cpu.toFixed(1)}ms
    `;
  }
}
```

### Success Criteria
- [x] All systems integrated
- [x] 60 FPS maintained
- [x] Physics at 10Hz stable
- [x] No WebGPU errors
- [x] Memory usage acceptable

---

## Testing Each Phase

### Phase 1: GPU Test
```bash
npm run dev
# Open Chrome DevTools
# Check WebGPU in chrome://gpu
# Should see compute shaders running
```

### Phase 2: Filesystem Test
```bash
npm run dev
# Modify a file
# Should see heat splat in visualization
# Check mass field updates
```

### Phase 3: Intention Test
```bash
npm run dev
# Select agent, right-click
# Agent should move with field influence
# Try setting pure field-following mode
```

### Phase 4: Wave Test
```bash
npm run dev
# Trigger file change
# Should see wave ripple out
# Wave speed should vary with potential
```

### Phase 5: Layer Test
```bash
npm run dev
# Press 1,2,3 to toggle layers
# Each layer should render correctly
# Performance should remain stable
```

### Phase 6: Integration Test
```bash
npm run dev
# Full system running
# All physics coupled
# 60 FPS with 10+ agents
```

## Migration Checklist

- [ ] WebGPU device initialization
- [ ] FFT library integrated
- [ ] Poisson solver working
- [ ] Wave equation stable
- [ ] Filesystem mapping active
- [ ] Mass field updating
- [ ] Heat map decaying
- [ ] Intentions replacing commands
- [ ] V7 API still functional
- [ ] Visualization layers toggleable
- [ ] 60 FPS maintained
- [ ] No memory leaks
- [ ] No GPU errors

## Common Issues & Solutions

### WebGPU Not Available
```javascript
// Add fallback message
if (!navigator.gpu) {
  document.body.innerHTML = `
    <div class="error">
      <h1>WebGPU Required</h1>
      <p>Please use Chrome 113+ or Edge 113+</p>
      <p>Enable at: chrome://flags/#enable-unsafe-webgpu</p>
    </div>
  `;
}
```

### Poor GPU Performance
- Reduce grid size to 128x128
- Disable vector layer by default
- Use lower workgroup sizes
- Profile with Chrome DevTools

### FFT Library Issues
- Check WASM module loaded
- Verify buffer alignments
- Use power-of-2 sizes only

### Physics Instability
- Reduce time step
- Check CFL condition
- Increase damping
- Verify boundary conditions

## Summary

V8 transforms Uncan.AI from a direct control system to an emergent physics simulation. The upgrade maintains full V7 compatibility while adding:

- GPU-accelerated field dynamics
- Persistent agent intentions
- Real-time filesystem energy
- Multi-layer visualization
- Temporal decoupling

The result is a living universe where code changes create ripples in spacetime, and agents navigate using both intention and physics.
