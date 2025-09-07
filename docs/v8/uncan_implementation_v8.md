# Uncan.AI V8 Implementation Plan

## Mission-Driven Development

This implementation plan reflects a fundamental shift: V8 is not an incremental IDE improvement but a prototype of a post-command-line development environment. The physics simulation IS the interface, not decoration. We build in strategic priorities to deliver value while proving the paradigm.

## Strategic Approach: Priority-Based Milestones

Each milestone delivers a working, valuable system while building toward the full vision. Development is ordered by priority, not fixed timelines.

1.  **[CRITICAL] Living Filesystem** - The heartbeat of activity.
2.  **[HIGH] Static Physics** - Mass and attraction (CPU-based).
3.  **[HIGH] GPU Engine** - Full field simulation.
4.  **[MEDIUM] Wave Dynamics** - Information propagation.
5.  **[MEDIUM] Emergent Intelligence** - Agentic behavior.

---

## Priority: CRITICAL - The Living Filesystem

### Why This First

The heatmap is the single most viscerally compelling feature. When you see `npm install` light up your `node_modules` like a supernova, you've proven the core value proposition: code as a living system.

### Implementation
- Implement `FilesystemHeatmap` to watch files, generate heat on activity, decay over time, and emit events.
- This is the MVP. Get feedback. Build momentum.

---

## Priority: HIGH - Static Physics

### Goal
Add gravitational topology WITHOUT the GPU complexity. Fake it until the GPU engine is ready.

### Implementation
- Create a CPU-based "Physics Lite" (`SimpleGravity`) that applies a simple `F = Gm/r²` force.
- This proves the visual metaphor works before committing to the higher-risk GPU implementation.

---

## Priority: HIGH - The Real Physics Engine

### When To Build This

ONLY after the Critical and High priority CPU-based milestones are working and you've gotten feedback. The GPU physics is the highest risk component.

### Implementation Strategy

1.  **Keep CPU physics as fallback** - Add a feature flag to switch between CPU and GPU physics.
2.  **Start with just Poisson solver** - Don't add waves yet.
3.  **Test on simple cases first** - 10 agents, 10 mass points.
4.  **Profile obsessively** - The 14ms target is critical.

### GPU Readback Pattern
- Implement a complete **triple-buffer** rotation pattern for all GPU-to-CPU data transfers to prevent synchronization stalls.

### CIC Deposition & Fixed-Point Encoding
- All particle-to-grid deposition (Cloud-in-Cell) **must** use a fixed-point encoding scheme for atomic operations, as WebGPU lacks float atomics.
- The required format is **16.16 fixed-point**, where a 32-bit unsigned integer is used to store the value.

```wgsl
// Convert float to u32: u32(value * 65536.0)
// Convert back: f32(fixed) / 65536.0

@compute @workgroup_size(64)
fn deposit_particles(...) {
  // ... existing CIC logic ...
  let mass_fixed = u32(mass * 65536.0); // 16.16 format
  atomicAdd(&mass_grid[index], mass_fixed);
  // ...
}
```

---

## Priority: MEDIUM - Agent Intention System

### Goal
Replace direct commands with persistent intentions, allowing for more complex, emergent agent behavior.

### Implementation
- Create an `AgentIntention` class to store goals, preferences, and strategies.
- Implement a `CommandTranslator` to convert V7 commands into V8 intentions for backward compatibility.
- Blend intention-driven forces with physics-driven field forces.

---

## Priority: MEDIUM - Wave Equation Solver

### Goal
Implement FDTD wave propagation with metric modulation to allow for information to travel across the simulation space.

### Implementation
- Create a `WaveSolver` class in the GPU physics engine.
- Implement the FDTD leapfrog integration scheme.
- Modulate the wave speed `c(x)` based on the potential field `φ` solved by the Poisson equation.

---

## Renderer & Tooling Requirements

### PixiJS Version
- The project requires **`pixi.js @8.12.0+`**. This version is critical for its inclusion of the `BufferSource` class, which is necessary for efficient GPU buffer sharing between the WebGPU compute pipeline and the PixiJS renderer.

### BufferSource Integration Pattern
- To render GPU-generated data (e.g., heatmaps, vector fields) without expensive readbacks, use the `BufferSource` class to wrap a `GPUBuffer`.
- This allows a `GPUBuffer` from the compute pipeline to be used directly as a texture source in PixiJS.

```typescript
// src/renderer/layers/heatmap-layer.ts
import * as PIXI from 'pixi.js';

export class HeatmapLayer extends PIXI.Container {
  private heatSprite: PIXI.Sprite;

  constructor(device: GPUDevice, heatBuffer: GPUBuffer) {
    super();

    // Wrap the GPUBuffer from the compute pipeline in a BufferSource
    const bufferSource = new PIXI.BufferSource({
      resource: heatBuffer,
      width: 256,
      height: 256,
      format: 'r32float',
    });

    const texture = new PIXI.Texture({ source: bufferSource });
    this.heatSprite = new PIXI.Sprite(texture);
    this.addChild(this.heatSprite);
  }
}
```

### Device Lost Recovery Implementation
- The application **must** handle WebGPU device loss gracefully.
- Listen for the `uncapturederror` event on the `GPUDevice`.
- If a `GPUOutOfMemoryError` or `GPUDeviceLostError` occurs, trigger a full re-initialization of the WebGPU context.

```typescript
// src/main.ts
class UncanV8 {
  private device: GPUDevice;

  async initialize() {
    // ... adapter and device request
    this.device.lost.then(info => {
      console.error(`WebGPU device lost: ${info.message}`);
      // Do not attempt to use the lost device.
      // Trigger a full application restart or re-initialization.
      this.handleDeviceLoss();
    });
  }

  async handleDeviceLoss() {
    // 1. Clean up all existing GPU resources.
    // 2. Re-run the entire initialization process.
    await this.initialize();
  }
}
```

## Common Issues & Solutions

### WebGPU Not Available
- Provide a clear fallback message telling the user to enable WebGPU or use a compatible browser (Chrome/Edge 113+).

### Poor GPU Performance
- Reduce grid size to 128x128.
- Use lower workgroup sizes (64 is a safe default).
- Profile with browser developer tools.

### Physics Instability
- Reduce the simulation time step `dt`.
- Verify the CFL condition is met.
- Increase damping in boundary conditions.

## Summary

V8 transforms Uncan.AI from a direct control system to an emergent physics simulation. The upgrade maintains full V7 compatibility while adding:

- GPU-accelerated field dynamics with triple-buffering.
- Persistent agent intentions.
- Real-time filesystem energy via heatmaps.
- Multi-layer visualization using efficient `BufferSource` integration.
- Robust error handling for device loss.
