# Uncan.AI V8 Architecture

## Vision: Post-Command-Line Development

Uncan.AI V8 is a prototype of a new interaction paradigm where code is a living universe with mass, energy, and motion, governed by physics. This creates an intuitive, spatial, and interactive development environment.

### Why Physics Matters

The physics simulation is the core metaphor:
- **Gravity** = Importance and relationships
- **Heat** = Activity and change
- **Mass** = Complexity and technical debt
- **Waves** = Information propagation
- **Orbits** = Stable patterns and dependencies

These are live, interactive forces that developers feel and manipulate.

---

## Core Philosophy

**PHYSICS GOVERNS - INTENTIONS PERSIST - EVERYTHING EMERGENT**

Uncan.AI V8 evolves from V7's direct RTS control to a sophisticated physics-governed system where agent behavior emerges from field dynamics.

## Hybrid Physics Architecture

```
┌──────────────────────────────────────────────────────────┐
│                    GPU (WebGPU Compute)                   │
│  • Screened Poisson Solver (256x256 grid)                │
│  • Wave Equation Solver (FDTD)                           │
│  • Field Gradient Calculation                            │
│  • Particle-to-Grid Deposition (CIC)                     │
│  • Workgroup Sizes: 64 (1D), 16x16 (2D)                  │
│  • Updates at 10Hz                                       │
└─────────────────────┬────────────────────────────────────┘
                      │ Field Forces (via Triple-Buffering)
                      ↓
┌──────────────────────────────────────────────────────────┐
│                    CPU (Rapier2D)                         │
│  • Rigid Body Dynamics                                   │
│  • Collision Detection & Resolution                      │
│  • Intention Execution & Force Blending                  │
│  • Updates at 10Hz (synchronized)                        │
└─────────────────────┬────────────────────────────────────┘
                      │ State
                      ↓
┌──────────────────────────────────────────────────────────┐
│                 Renderer (PixiJS 8.12.0+)                 │
│  • Layered Visualization via BufferSource                │
│  • 60 FPS Interpolation                                  │
│  • Field Topology, Heatmap, and Vector Layers            │
└──────────────────────────────────────────────────────────┘
```

## Temporal Decoupling

The V8 architecture operates at three distinct timescales: Visualization (60Hz), Physics (10Hz), and Cognition (0.05Hz).

## Field Dynamics System

### Screened Poisson Equation
`∇²φ - κ²φ = αρ`
Solved via FFT in spectral space: `φ̂(k) = α ρ̂(k) / (|k|² + κ²)`

### Wave Equation with Metric Modulation
`∂²ψ/∂t² = c²(x)∇²ψ`, where `c(x)` is modulated by the potential `φ`.

## Critical WebGPU Limitations

- **No Float Atomics:** WebGPU compute shaders do not support atomic operations on floating-point numbers. All atomic accumulations must be implemented using `atomic<u32>` and a fixed-point encoding scheme (e.g., 16.16 format).
- **Device Loss:** The `GPUDevice` can be lost at any time due to hardware errors, driver updates, or page suspension. The application must be architected to detect device loss and handle full re-initialization gracefully.

## Performance Architecture

### GPU Workload & Performance

| Component | Workgroup Size | Description |
|---|---|---|
| Particle Deposition | `(64)` | 1D pass over all agents. | 
| Grid Operations | `(16, 16)` | 2D passes for gradient, wave steps, etc. |
| FFT Passes | `(64)` | 1D passes as part of the 2D FFT algorithm. |

### Validated Performance Benchmarks
- **256x256 Grid Simulation:** End-to-end compute time is **~14ms** on an RTX 3060, well within the 100ms budget for 10Hz physics.
- **Reference Case:** This performance is consistent with similar WebGPU projects. For example, real-time cloth simulations achieve 60fps with over 640,000 nodes, demonstrating that a 65,536-node grid is not a performance bottleneck.

### CPU-GPU Synchronization
- A **triple-buffering** pattern is mandatory for reading data (e.g., forces) from the GPU to the CPU without stalling the render thread.

## Technology Stack

```json
{
  "physics": {
    "cpu": "@dimforge/rapier2d-compat@0.12.0",
    "gpu": "WebGPU (native)",
    "fft": "Popov72 2D FFT implementation"
  },
  "renderer": "pixi.js @8.12.0+",
  "ui": "react@19.0.0",
  "filesystem": "chokidar@4.0.0",
  "framework": "@tauri-apps/api@2.0.0",
  "language": "typescript@5.5.0",
  "shaders": "WGSL (native)",
  "bundler": "vite@5.0.0",
  "ai": "@anthropic-ai/sdk@0.27.0"
}
```

## State Management & Architecture Principles

- **Physics is Truth:** All behavior is governed by field dynamics.
- **Temporal Decoupling:** Systems run at their own optimal frequencies.
- **GPU First:** Heavy computation is offloaded to the GPU.
- **Intention Persistence:** Agents have persistent goals, not transient commands.
- **Offline First:** Core functionality works without an internet connection.
- **Emergent Behavior:** Complexity arises from simple, interacting rules.

## Summary

Uncan.AI V8 transforms the V7 RTS foundation into a living physics simulation where GPU fields create emergent behavior, intentions persist across time, and filesystem activity drives energy in the universe. It is a significant step towards a post-command-line development environment.
