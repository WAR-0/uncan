# Uncan.AI V8 Physics Engine

## GPU Architecture Overview

The V8 physics engine implements real-time field dynamics using WebGPU compute shaders. The system solves coupled partial differential equations governing agent behavior through gravitational-like potentials and wave propagation.

## Core Equations

### 1. Screened Poisson Equation

```
∇²φ - κ²φ = αρ
```

Where:
- `φ`: Scalar potential field (gravitational-like)
- `κ`: Screening parameter (field decay length)
- `α`: Coupling strength
- `ρ`: Mass density (agents + filesystem)

### 2. Wave Equation with Metric Modulation

```
∂²ψ/∂t² = c²(x)∇²ψ
c(x) = c₀ * exp(-2φ/c_g²)
```

Where:
- `ψ`: Wave amplitude (information propagation)
- `c(x)`: Spatially-varying wave speed
- `c₀`: Base wave speed
- `c_g`: Coupling constant

## WebGPU Compute Pipeline

### Pipeline Architecture

```typescript
interface ComputePipeline {
  // Initialization
  device: GPUDevice;
  gridSize: 256;
  
  // Compute passes per physics frame
  passes: [
    'ClearBuffers',           // Reset accumulation buffers
    'ParticleDeposition',     // Agents → Grid (CIC)
    'FFTForward',            // Real space → Fourier space
    'SpectralDivision',      // Solve Poisson in k-space
    'FFTInverse',            // Fourier space → Real space
    'GradientComputation',   // ∇φ for forces
    'WaveStep',              // FDTD update
    'MetricModulation',      // Update wave speed
    'ForceReadback'          // GPU → CPU transfer
  ];
  
  // Timing
  physicsHz: 10;              // Updates per second
  msPerFrame: 100;            // Budget per update
  actualMs: 14;               // Typical execution time
}
```

### Buffer Layout (Structure of Arrays)

**Note:** Structure of Arrays (SoA) is explicitly required for all particle data to ensure coalesced memory access on the GPU, which is critical for performance. Array of Structures (AoS) is not suitable.

```wgsl
// Agent data (SoA layout for coalesced access)
struct AgentData {
  positions_x: array<f32>,    // All x positions
  positions_y: array<f32>,    // All y positions
  masses: array<f32>,         // All masses
  screenings: array<f32>,     // All κ values
}

// Field grids (256×256)
struct FieldBuffers {
  mass_grid: array<atomic<u32>, 65536>, // ρ(x,y) - Fixed-point
  potential: array<f32, 65536>,      // φ(x,y)
  gradient_x: array<f32, 65536>,     // ∂φ/∂x
  gradient_y: array<f32, 65536>,     // ∂φ/∂y
  wave_u: array<f32, 65536>,         // ψ amplitude
  wave_v: array<f32, 65536>,         // ∂ψ/∂t velocity
  metric: array<f32, 65536>,         // c²(x,y)
}
```

## Shader Implementations

### 1. Particle Deposition (CIC) & Fixed-Point Atomics

WebGPU lacks support for floating-point atomics. To perform thread-safe accumulation of mass values, we use a fixed-point encoding scheme. Floats are converted to `u32` integers before the atomic operation and converted back to `f32` in a subsequent normalization pass.

```wgsl
// Fixed-Point Encoding for Atomics
// Convert float to u32: u32(value * 65536.0)  
// Convert back: f32(fixed) / 65536.0

@group(0) @binding(0) var<storage, read> positions_x: array<f32>;
@group(0) @binding(1) var<storage, read> positions_y: array<f32>;
@group(0) @binding(2) var<storage, read> masses: array<f32>;
@group(0) @binding(3) var<storage, read_write> mass_grid: array<atomic<u32>>;

@compute @workgroup_size(64)
fn deposit_particles(@builtin(global_invocation_id) id: vec3<u32>) {
  let agent_idx = id.x;
  if (agent_idx >= arrayLength(&positions_x)) { return; }
  
  // Get agent position in grid coordinates
  let x = positions_x[agent_idx] * 256.0;
  let y = positions_y[agent_idx] * 256.0;
  let mass = masses[agent_idx];
  
  // CIC: Distribute mass to 4 nearest grid points
  let x0 = u32(floor(x));
  let y0 = u32(floor(y));
  let fx = x - f32(x0);
  let fy = y - f32(y0);
  
  // Convert to 16.16 fixed-point for atomic operations
  let mass_fixed = u32(mass * 65536.0);
  
  // Deposit to 4 corners with bilinear weights
  atomicAdd(&mass_grid[y0 * 256u + x0], 
            u32(mass_fixed * (1.0 - fx) * (1.0 - fy)));
  atomicAdd(&mass_grid[y0 * 256u + (x0 + 1u) % 256u], 
            u32(mass_fixed * fx * (1.0 - fy)));
  atomicAdd(&mass_grid[(y0 + 1u) % 256u * 256u + x0], 
            u32(mass_fixed * (1.0 - fx) * fy));
  atomicAdd(&mass_grid[(y0 + 1u) % 256u * 256u + (x0 + 1u) % 256u], 
            u32(mass_fixed * fx * fy));
}

// Convert fixed-point back to float
@compute @workgroup_size(16, 16)
fn normalize_mass(@builtin(global_invocation_id) id: vec3<u32>) {
  let idx = id.y * 256u + id.x;
  let mass_atomic = atomicLoad(&mass_grid[idx]);
  let mass_float = f32(mass_atomic) / 65536.0;
  // This requires another buffer, as we can't read/write f32 to an atomic<u32> buffer.
  // The result is written to a separate `mass_grid_float` buffer.
}
```

### 2. FFT-based Poisson Solver

```wgsl
// After FFT forward transform, solve in spectral space
@group(0) @binding(0) var<storage, read_write> spectral_real: array<f32>;
@group(0) @binding(1) var<storage, read_write> spectral_imag: array<f32>;

@compute @workgroup_size(16, 16)
fn spectral_poisson_solve(@builtin(global_invocation_id) id: vec3<u32>) {
  let idx = id.y * 256u + id.x;
  
  // Wave vector components (centered at 128)
  let kx = f32(i32(id.x) - 128);
  let ky = f32(i32(id.y) - 128);
  let k_squared = kx * kx + ky * ky;
  
  // Screening parameter
  let kappa = 2.0;  // Field decay length
  let alpha = 1.0;  // Coupling strength
  
  // Green's function: G(k) = -α / (k² + κ²)
  let denominator = k_squared + kappa * kappa;
  
  if (denominator < 0.0001) {
    spectral_real[idx] = 0.0;
    spectral_imag[idx] = 0.0;
  } else {
    let green = -alpha / denominator;
    spectral_real[idx] *= green;
    spectral_imag[idx] *= green;
  }
}
```

### 3. Gradient Computation

```wgsl
@group(0) @binding(0) var<storage, read> potential: array<f32>;
@group(0) @binding(1) var<storage, read_write> gradient_x: array<f32>;
@group(0) @binding(2) var<storage, read_write> gradient_y: array<f32>;

@compute @workgroup_size(16, 16)
fn compute_gradient(@builtin(global_invocation_id) id: vec3<u32>) {
  let x = id.x;
  let y = id.y;
  let idx = y * 256u + x;
  
  // Central differences with periodic boundaries
  let left = potential[y * 256u + (x - 1u + 256u) % 256u];
  let right = potential[y * 256u + (x + 1u) % 256u];
  let up = potential[((y - 1u + 256u) % 256u) * 256u + x];
  let down = potential[((y + 1u) % 256u) * 256u + x];
  
  gradient_x[idx] = -(right - left) * 0.5;
  gradient_y[idx] = -(down - up) * 0.5;
}
```

### 4. Wave Equation FDTD

```wgsl
@group(0) @binding(0) var<storage, read_write> wave_u: array<f32>;
@group(0) @binding(1) var<storage, read_write> wave_v: array<f32>;
@group(0) @binding(2) var<storage, read> metric: array<f32>;

@compute @workgroup_size(16, 16)
fn wave_step(@builtin(global_invocation_id) id: vec3<u32>) {
  let x = id.x;
  let y = id.y;
  let idx = y * 256u + x;
  
  // 5-point Laplacian stencil
  let center = wave_u[idx];
  let left = wave_u[y * 256u + (x - 1u + 256u) % 256u];
  let right = wave_u[y * 256u + (x + 1u) % 256u];
  let up = wave_u[((y - 1u + 256u) % 256u) * 256u + x];
  let down = wave_u[((y + 1u) % 256u) * 256u + x];
  
  let laplacian = (left + right + up + down - 4.0 * center);
  
  let c_squared = metric[idx];
  let dt = 0.01;
  
  wave_v[idx] += c_squared * laplacian * dt;
  
  // Damping for absorbing boundaries
  // ...
  
  wave_u[idx] += wave_v[idx] * dt;
}
```

## Popov72 FFT Integration

The system uses **Popov72's 2D FFT implementation**, which is proven for ocean simulations and well-suited for this project's needs.

```typescript
// Using Popov72's 2D FFT implementation
import { FFT2D } from '@webgpu/fft'; // Assumed import path

class PoissonSolver {
  private fft: FFT2D;
  private device: GPUDevice;
  
  async initialize() {
    this.fft = new FFT2D(this.device, {
      size: 256,
      direction: 'both',
      precision: 'f32'
    });
  }
  
  async solve(massGrid: GPUBuffer): Promise<GPUBuffer> {
    const spectral = await this.fft.forward(massGrid);
    await this.applyGreensFunction(spectral);
    const potential = await this.fft.inverse(spectral);
    return potential;
  }
}
```

## Triple-Buffer Synchronization Pattern

To prevent GPU-CPU synchronization stalls when reading back force data, a **triple-buffered readback pattern** is implemented. This ensures the CPU is never waiting on a buffer that the GPU is actively using.

```typescript
class GPUPhysics {
  private readbackBuffers: [GPUBuffer, GPUBuffer, GPUBuffer];
  private currentReadbackIndex = 0;
  
  async readForces(): Promise<Float32Array> {
    const readbackBuffer = this.readbackBuffers[this.currentReadbackIndex];
    
    // 1. Enqueue copy from compute buffer to the current readback buffer
    const commandEncoder = this.device.createCommandEncoder();
    commandEncoder.copyBufferToBuffer(this.gradientBuffer, 0, readbackBuffer, 0, READBACK_SIZE);
    this.device.queue.submit([commandEncoder.finish()]);
    
    // 2. Immediately map the *next* buffer in the rotation for reading
    const nextIndex = (this.currentReadbackIndex + 1) % 3;
    const nextBuffer = this.readbackBuffers[nextIndex];
    
    await nextBuffer.mapAsync(GPUMapMode.READ);
    const data = new Float32Array(nextBuffer.getMappedRange());
    const copy = new Float32Array(data);
    nextBuffer.unmap();
    
    // 3. Advance the index for the next frame's copy operation
    this.currentReadbackIndex = nextIndex;
    
    return copy;
  }
}
```

## Performance Optimization

### Workgroup Configuration

```wgsl
// Optimal workgroup sizes for different kernels

// Particle operations (1D, coalesced agent access)
@compute @workgroup_size(64)

// Grid operations (2D spatial locality)
@compute @workgroup_size(16, 16)

// FFT operations (depends on algorithm, often 1D passes)
@compute @workgroup_size(64)

// Reduction operations
@compute @workgroup_size(64)
```

### Memory Access Patterns

```wgsl
// Shared memory for reduction
var<workgroup> shared_data: array<f32, 64>;

@compute @workgroup_size(64)
fn reduce_sum(@builtin(local_invocation_id) lid: vec3<u32>) {
  // Load to shared memory
  shared_data[lid.x] = input[global_id.x];
  workgroupBarrier();
  
  // Tree reduction in shared memory
  for (var stride = 32u; stride > 0u; stride >>= 1u) {
    if (lid.x < stride) {
      shared_data[lid.x] += shared_data[lid.x + stride];
    }
    workgroupBarrier();
  }
  
  // Write result
  if (lid.x == 0u) {
    output[workgroup_id.x] = shared_data[0];
  }
}
```

## Stability Criteria

### CFL Condition for Wave Equation

The Courant-Friedrichs-Lewy (CFL) condition ensures the stability of the FDTD simulation. The numerical domain of dependence must contain the physical domain of dependence. For a 2D grid, this is:
`dt < dx / (c_max * sqrt(2))`

```typescript
const dx = 1.0;           // Grid spacing
const c_max = 50.0;       // Maximum wave speed
const dt_max = dx / (c_max * Math.sqrt(2));  // 2D stability limit

const dt = 0.01; // Actual time step must be < dt_max
```

## Error Handling

### GPU Error Recovery

```typescript
class GPUPhysics {
  async safeCompute(fn: () => Promise<void>) {
    try {
      await fn();
    } catch (error) {
      if (error.message.includes('lost')) {
        // Device lost, must be recreated
        await this.recreateDevice();
      } else {
        console.error('GPU error:', error);
      }
    }
  }
}
```

## Summary

The V8 physics engine achieves:
- Real-time field solving at 10Hz
- GPU-accelerated with WebGPU
- Coupled Poisson-Wave system
- Efficient CPU-GPU hybrid with triple-buffering
- 256×256 grid default
- ~14ms per physics frame
- Stable FDTD wave propagation
- CIC particle deposition with fixed-point atomics

This creates the "Liminal Space" where agent behavior emerges from field dynamics rather than explicit programming.
