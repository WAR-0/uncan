# Uncan.AI V8 Agent API Reference

## Overview

The V8 Agent API maintains full backward compatibility with V7 while introducing physics-governed behavior through the Intention system. Direct commands are automatically translated to high-priority intentions, allowing both RTS-style control and emergent physics-based governance.

## Core Agent Class

```typescript
class Agent {
  // ... (V7 properties remain) ...
  
  // V8 Physics Properties (NEW)
  mass: number;
  screening_kappa: number;
  intention: AgentIntention;
  
  // V8 Physics Methods (NEW)
  setIntention(intention: AgentIntention): void;
  getFieldForce(): Vector2;
}
```

## AgentIntention API (NEW)

This is the primary mechanism for controlling agent behavior in V8. It replaces direct, transient commands with persistent, physics-integrated goals.

```typescript
class AgentIntention {
  // Movement Preferences
  goal_vector: Vector2 | null = null;
  velocity_preference: number = 0.5;      // 0.0 (field-driven) to 1.0 (goal-driven)
  orbital_preference: 'binary' | 'solo' | 'swarm' = 'solo';
  
  // Field Interaction
  gradient_following: number = 0.5;       // 0.0 (ignore) to 1.0 (strict)
  
  // Interrupt Conditions
  interrupt_timer: number = 30.0;         // Seconds
  interrupt_on_collision: boolean = true;
}
```

## Movement API (V7 Compatible + V8 Enhanced)

- **Legacy Movement (`moveTo`, `stop`):** Still works. These commands are translated into high-priority, short-lived intentions that override physics.
- **Physics-Governed Movement (V8):** Set `gradient_following` to a high value and `goal_vector` to `null` to have agents navigate based on the underlying physics field.

## Performance Considerations

### Validated Performance Metrics
- **256x256 grid:** The physics simulation is confirmed to run at **~14ms per compute frame** on an RTX 3060.
- **Workgroup Size:** A workgroup size of **64 threads** is optimal for 1D compute passes (e.g., particle deposition, FFT passes).
- **Triple-Buffering:** This pattern is **required** for all GPU-to-CPU readbacks to achieve 60fps rendering without stalls.

### Buffer Sharing with PixiJS

To avoid costly GPU-to-CPU readbacks for visualization, the V8 renderer must use the `BufferSource` class from PixiJS v8.12.0+ to share GPU compute buffers directly with the renderer.

```typescript
// Example: Using a GPU compute buffer directly as a PixiJS texture
import * as PIXI from 'pixi.js';

// Assume `computeBuffer` is a GPUBuffer created and written to by a compute shader.
const computeBuffer: GPUBuffer = myComputePass.getOutputBuffer();

// 1. Create a BufferSource that wraps the existing GPUBuffer.
const bufferSource = new PIXI.BufferSource({
  resource: computeBuffer,
  width: 256, // Grid width
  height: 256, // Grid height
  format: 'r32float', // Must match the format of the data in the buffer
});

// 2. Create a PIXI.Texture from the BufferSource.
const gpuTexture = new PIXI.Texture({ source: bufferSource });

// 3. Use the texture in a sprite as if it were a normal texture.
const gpuSprite = new PIXI.Sprite(gpuTexture);
stage.addChild(gpuSprite);
```

## Backward Compatibility Matrix

| V7 Method | V8 Behavior | Breaking Change |
|---|---|---|
| `moveTo()` | Creates high-priority intention | No |
| `stop()` | Halts movement, overrides physics | No |
| `applyImpulse()` | Direct force (bypasses field) | No |
| `negotiate()` | Unchanged | No |
| `readFile()` | Unchanged | No |
| `writeFile()` | Unchanged | No |
| `sendMessage()` | Beams now follow field lines | No (visual only) |

## API Versioning

Current version: **2.0.0**

Changes from V7 (1.0.0):
- **Added:** `AgentIntention` system for physics-based control.
- **Added:** Physics properties and field query API.
- **Enhanced:** Movement system is now physics-governed but remains backward compatible.

---

**Remember**: V8 maintains everything visual from V7 while adding a physics governance layer. Direct commands still work but are now part of a richer, more emergent system where agents can think and act based on field dynamics.
