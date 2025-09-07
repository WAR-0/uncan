# Uncan V8 Implementation Guide - Synthesized Research

## Critical Implementation Decisions

### 1. Core Technology Stack (Validated)

```typescript
// Confirmed optimal versions from research
{
  "pixi": "8.12.0+",      // BufferSource for GPU sharing
  "webgpu": "Chrome 113+", // Full support confirmed
  "fft": "Popov72",        // Proven for 2D ocean simulations
  "workgroupSize": 64,     // NOT 256 as originally planned
  "gridSize": 256          // Optimal for performance
}
```

### 2. GPU-PixiJS Buffer Sharing Pattern

```typescript
// Step 1: Initialize PixiJS with shared WebGPU context
const adapter = await navigator.gpu.requestAdapter();
const device = await adapter.requestDevice();

const app = new PIXI.Application({
  adapter,
  device,
  preference: 'webgpu'
});

// Step 2: Create compute output buffer
const fieldBuffer = device.createBuffer({
  size: 256 * 256 * 4,
  usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC
});

// Step 3: Share buffer with PixiJS
const bufferSource = new PIXI.BufferSource({
  buffer: fieldBuffer,
  size: { width: 256, height: 256 }
});

const fieldTexture = new PIXI.Texture(bufferSource);
const fieldSprite = new PIXI.Sprite(fieldTexture);

// Step 4: Synchronize compute → render
await device.queue.onSubmittedWorkDone();
app.render();
```

### 3. Fixed-Point CIC Deposition (From WebGPU-Ocean)

```wgsl
// Critical: WebGPU lacks float atomics, use fixed-point
@group(0) @binding(3) var<storage, read_write> mass_grid: array<atomic<u32>>;

fn deposit_mass(pos: vec2<f32>, mass: f32) {
  let x = pos.x * 256.0;
  let y = pos.y * 256.0;
  
  // CIC weights
  let x0 = u32(floor(x));
  let y0 = u32(floor(y));
  let fx = x - f32(x0);
  let fy = y - f32(y0);
  
  // Convert to fixed-point (16.16 format)
  let mass_fixed = u32(mass * 65536.0);
  
  // Atomic deposition to 4 corners
  atomicAdd(&mass_grid[y0 * 256u + x0], 
            u32(mass_fixed * (1.0 - fx) * (1.0 - fy)));
  atomicAdd(&mass_grid[y0 * 256u + (x0 + 1u) % 256u], 
            u32(mass_fixed * fx * (1.0 - fy)));
  // ... other corners
}

// Convert back after all deposits
fn normalize_mass(idx: u32) -> f32 {
  return f32(mass_grid[idx]) / 65536.0;
}
```

### 4. Screened Poisson with Popov72 FFT

```typescript
// Adapt Popov72's ocean FFT for screened Poisson
class ScreenedPoissonSolver {
  private fft: Popov72FFT;
  
  async solve(massGrid: GPUBuffer, kappa: number): Promise<GPUBuffer> {
    // Step 1: Forward FFT
    const spectral = await this.fft.forward(massGrid);
    
    // Step 2: Spectral division (NO singularity at k=0)
    const shader = `
      @compute @workgroup_size(64) // NOT 256!
      fn spectral_solve(@builtin(global_invocation_id) id: vec3<u32>) {
        let kx = f32(i32(id.x) - 128);
        let ky = f32(i32(id.y) - 128);
        let k_squared = kx * kx + ky * ky;
        
        // Screened equation: no singularity
        let denominator = k_squared + ${kappa * kappa};
        let green = -1.0 / denominator; // Negative for attraction
        
        spectral_real[idx] *= green;
        spectral_imag[idx] *= green;
      }
    `;
    
    // Step 3: Inverse FFT
    return await this.fft.inverse(spectral);
  }
}
```

### 5. Triple-Buffer GPU Readback

```typescript
class GPUReadback {
  private buffers: GPUBuffer[] = [];
  private currentBuffer = 0;
  
  constructor(device: GPUDevice) {
    // Create 3 buffers for triple buffering
    for (let i = 0; i < 3; i++) {
      this.buffers[i] = device.createBuffer({
        size: 256 * 256 * 8, // x,y components
        usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST
      });
    }
  }
  
  async readForces(): Promise<Float32Array> {
    const buffer = this.buffers[this.currentBuffer];
    
    // Start async readback
    const promise = buffer.mapAsync(GPUMapMode.READ);
    
    // Rotate buffers
    this.currentBuffer = (this.currentBuffer + 1) % 3;
    
    // Wait for readback
    await promise;
    const data = new Float32Array(buffer.getMappedRange());
    const copy = new Float32Array(data);
    buffer.unmap();
    
    return copy;
  }
}
```

### 6. Temporal Decoupling Implementation

```typescript
class TemporalDecoupler {
  private physicsAccumulator = 0;
  private aiAccumulator = 0;
  private lastPhysicsState: PhysicsState;
  private currentPhysicsState: PhysicsState;
  
  update(dt: number) {
    // Render at 60Hz (every frame)
    const alpha = this.physicsAccumulator / 0.1;
    const interpolatedState = this.interpolate(
      this.lastPhysicsState,
      this.currentPhysicsState,
      alpha
    );
    this.render(interpolatedState);
    
    // Physics at 10Hz (100ms)
    this.physicsAccumulator += dt;
    while (this.physicsAccumulator >= 0.1) {
      this.lastPhysicsState = {...this.currentPhysicsState};
      this.updatePhysics(0.1);
      this.physicsAccumulator -= 0.1;
    }
    
    // AI at 0.05Hz (20 seconds)
    this.aiAccumulator += dt;
    if (this.aiAccumulator >= 20.0) {
      this.updateAI();
      this.aiAccumulator = 0;
    }
  }
}
```

### 7. React 19 + Zustand Optimization

```typescript
// Zustand store with slices for GPU buffers
const usePhysicsStore = create((set, get) => ({
  // Separate slices for different update frequencies
  gpuBuffers: {
    mass: null,
    potential: null,
    gradient: null
  },
  
  // Update only GPU buffer slice
  updateFieldBuffer: (buffer) => set((state) => ({
    gpuBuffers: { ...state.gpuBuffers, ...buffer }
  })),
  
  // Physics state (10Hz updates)
  physicsState: {},
  
  // UI state (deferred updates)
  debugInfo: {}
}));

// React component with automatic memoization
function PhysicsCanvas() {
  const gpuBuffers = usePhysicsStore(state => state.gpuBuffers);
  const debugInfo = useDeferredValue(
    usePhysicsStore(state => state.debugInfo)
  );
  
  // React 19 auto-memoizes this component
  return (
    <PixiCanvas buffers={gpuBuffers} />
    <DebugPanel info={debugInfo} />
  );
}
```

### 8. FDTD Wave with Sponge Layer

```wgsl
@compute @workgroup_size(16, 16) // 2D locality
fn wave_step(@builtin(global_invocation_id) id: vec3<u32>) {
  let idx = id.y * 256u + id.x;
  
  // 5-point Laplacian
  let laplacian = compute_laplacian(idx);
  
  // Wave equation with metric
  let c_squared = metric[idx];
  let dt = 0.01; // Must satisfy CFL: dt < dx/(c_max * sqrt(2))
  
  // Update velocity and position
  wave_v[idx] += c_squared * laplacian * dt;
  
  // Sponge layer (20 pixels from edge)
  let edge_dist = min(
    min(f32(id.x), f32(256u - id.x)),
    min(f32(id.y), f32(256u - id.y))
  );
  
  if (edge_dist < 20.0) {
    // Exponential damping
    let damping = exp(-0.5 * (20.0 - edge_dist) / 5.0);
    wave_v[idx] *= damping;
  }
  
  wave_u[idx] += wave_v[idx] * dt;
}
```

### 9. Device Lost Recovery

```typescript
class RobustGPU {
  private device: GPUDevice;
  private lostPromise: Promise<GPUDeviceLostInfo>;
  
  async initialize() {
    await this.createDevice();
  }
  
  private async createDevice() {
    const adapter = await navigator.gpu.requestAdapter();
    this.device = await adapter.requestDevice();
    
    // Listen for device loss
    this.lostPromise = this.device.lost;
    this.lostPromise.then(async (info) => {
      console.log(`Device lost: ${info.reason}`);
      
      // Save state
      const state = this.saveState();
      
      // Recreate device
      await this.createDevice();
      
      // Restore state
      await this.restoreState(state);
    });
  }
}
```

### 10. Performance Critical Settings

```typescript
// Optimal configuration from research
const CONFIG = {
  // Workgroup sizes (NOT 256!)
  particleWorkgroup: [256, 1, 1],  // 1D for particles
  gridWorkgroup: [16, 16, 1],      // 2D for grids
  fftWorkgroup: [64, 1, 1],        // Popov72 recommendation
  
  // Memory layout
  layout: 'SoA',  // Structure of Arrays confirmed better
  
  // Precision
  fieldPrecision: 'f32',  // Required for Popov72 FFT
  visualPrecision: 'f16', // Optional optimization
  
  // Synchronization
  useTripleBuffer: true,
  asyncReadback: true,
  
  // CFL condition
  maxTimeStep: 0.01,  // dx / (c_max * sqrt(2))
  
  // Fallback
  webglFallback: true
};
```

## Implementation Priority Order

1. **Step 1**: Set up WebGPU device + PixiJS 8.12 integration with BufferSource
2. **Step 2**: Implement fixed-point CIC deposition (copy from WebGPU-Ocean)
3. **Step 3**: Integrate Popov72 FFT for screened Poisson
4. **Step 4**: Set up triple-buffer GPU readback
5. **Step 5**: Implement temporal decoupling with accumulator
6. **Step 6**: Add FDTD wave solver with sponge boundaries
7. **Step 7**: React 19 + Zustand integration
8. **Step 8**: Device lost recovery + progressive enhancement

## Critical Warnings

- **DO NOT** use workgroup size 256x256 - use 64 or 16x16
- **DO NOT** use float atomics - they don't exist, use fixed-point
- **DO NOT** read GPU buffers synchronously - use triple buffering
- **DO NOT** update React state at 60Hz - use deferred values
- **ALWAYS** handle device lost - it will happen
- **ALWAYS** validate CFL condition for wave stability
- **ALWAYS** use SoA layout for particle data

## Validation Checklist

- [ ] WebGPU device initializes with PixiJS sharing context
- [ ] Fixed-point atomics accumulate mass correctly
- [ ] Popov72 FFT solves screened Poisson
- [ ] Triple-buffer readback maintains 60fps
- [ ] Physics runs at stable 10Hz
- [ ] Wave equation satisfies CFL condition
- [ ] Sponge boundaries absorb waves
- [ ] React doesn't re-render during physics
- [ ] Device recovery works without data loss
- [ ] Falls back to WebGL gracefully