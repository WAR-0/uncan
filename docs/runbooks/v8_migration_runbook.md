# Uncan.AI V8 Migration Runbook

## PROJECT GOAL
Transition the Uncan.AI prototype from its current V7-style architecture to the full V8 Hybrid Physics architecture. This migration prioritizes foundational stability, adherence to the V8 design documents, and disciplined, incremental progress.

## GUIDING PRINCIPLES
1.  **Adherence to the Vision**: The `docs/v8` folder is our constitution. All work must align with it.
2.  **Leverage Proven Assets**: The V2 UI architecture (`archive/v2_react_ui`) is battle-tested and should be ported to accelerate UI development.
3.  **Focus on the Foundation**: We will not build new features until the core V8 architecture is stable.
4.  **De-risk Early**: We will tackle the highest-risk items first, particularly the custom camera and the GPU pipeline.
5.  **Clear Verification**: Each turn concludes with a verification step to ensure we are building on solid ground.

---

## TURN 1: Foundation & De-risking

**Goal**: Stabilize the existing codebase, remove high-risk custom code, and prepare the project structure for V8 development.

**Execution**: Sequential. These tasks must be completed in order.

---

### **Task 1.1 (Sequential)**

**Prompt for Code Agent:**
```
As a senior software engineer, your task is to replace our custom camera controller with the `pixi-viewport` library, which is the industry standard for PixiJS camera management.

**Context:**
- The current custom camera controller is located at `src/camera/controller.ts`. It is buggy and a maintenance burden.
- The renderer, defined in `src/renderer/universe.ts`, creates and uses this controller.
- The RTS controller, defined in `src/controls/rts-controller.ts`, also depends on the camera controller for coordinate transformations.

**Requirements:**
1.  Add `pixi-viewport` to the project's dependencies.
2.  Modify `src/renderer/universe.ts`:
    - Import `Viewport` from `pixi-viewport`.
    - Replace the `PIXI.Container` used for the `viewport` with an instance of `Viewport`.
    - Configure the `Viewport` to enable drag, pinch, and wheel interactions.
    - Ensure the `handleResize` function correctly resizes the `Viewport`.
    - Expose the `viewport` instance so it can be passed to other modules.
3.  Delete the `src/camera/controller.ts` file and the `src/camera` directory.
4.  Update the application's entry point (likely `src/main.ts` or `src/main-react.tsx`) to:
    - Instantiate the `UniverseRenderer`.
    - Get the `viewport` instance from the renderer.
    - Pass the `viewport` instance to the `RTSController` constructor. The `Viewport` object has a compatible `screenToWorld` method, so the controller will not need significant changes.
5.  Verify that camera panning (drag) and zooming (scroll wheel) are smooth and centered on the mouse cursor.
```

### **Task 1.2 (Sequential)**

**Prompt for Code Agent:**
```
As a software engineer, your task is to fix a minor but important bug in the `rts-controller.ts` and create a new directory for the V8 physics engine.

**Context:**
- The `isShiftHeld()` method in `src/controls/rts-controller.ts` is currently a non-functional stub. This prevents users from correctly adding or removing units from a selection.
- The V8 architecture requires a new, dedicated location for the GPU physics engine code.

**Requirements:**
1.  In `src/controls/rts-controller.ts`, implement a proper mechanism to track the state of the Shift key. You will likely need to add `keydown` and `keyup` event listeners to the document to set a boolean flag. The `isShiftHeld()` method should return the current state of this flag.
2.  Create a new directory: `src/physics/gpu/`. This directory will house the WebGPU compute shaders and the GPU field solver logic.
```

### **Verification for Turn 1:**
- [ ] The application runs without errors.
- [ ] The `src/camera` directory is gone.
- [ ] Panning and zooming the map with the mouse is smooth, stable, and works as expected (zoom centers on the cursor).
- [ ] Holding the Shift key while selecting units now correctly adds to the selection set, as verified by visual indicators.
- [ ] The `src/physics/gpu/` directory exists.

---
---

## TURN 2: Core Systems & UI Foundation

**Goal**: Introduce the core architectural concepts of V8 (temporal decoupling, intentions) while simultaneously porting the V2 UI foundation to accelerate development.

**Execution**: Parallel. The following three tracks can be worked on simultaneously.

---

### **Track 2.1: Engine - Temporal Decoupling (Parallel)**

**Prompt for Code Agent:**
```
As a senior software engineer, your task is to refactor the main application loop to implement the "Temporal Decoupling" specified in the V8 architecture.

**Context:**
- The V8 architecture (`docs/v8/uncan_architecture_v8.md`) mandates three distinct update frequencies: 60Hz for visualization, 10Hz for physics, and 0.05Hz for cognition.
- The current main loop (likely in `src/main-react.tsx`) is monolithic, updating everything on every frame.

**Requirements:**
1.  Modify the main application loop to implement a fixed-timestep model.
2.  Create three distinct update functions:
    - `updateVisualization(interpolationFactor)`: This should run on every `requestAnimationFrame` (approx. 60Hz). It is responsible for rendering and should use the `interpolationFactor` to smooth movement between physics steps.
    - `updatePhysics()`: This should be called at a fixed rate of 10Hz (every 100ms). It will contain the Rapier2D world step and, eventually, the GPU field force application.
    - `updateCognition()`: This should be called at a fixed rate of 0.05Hz (every 20 seconds). It will eventually be used to trigger agent AI and decision-making.
3.  Ensure the `UniverseRenderer.syncWithPhysics()` method is now called from within the `updatePhysics()` loop, not the visualization loop.
4.  The rendered motion of agents should still appear smooth, even though the physics is only updating at 10Hz. This is the purpose of interpolation.
```

### **Track 2.2: Engine - Agent Intentions (Parallel)**

**Prompt for Code Agent:**
```
As a software engineer, your task is to create the foundational classes and types for the V8 Agent Intention system.

**Context:**
- The V8 API (`docs/v8/uncan_api_v8.md`) defines the `AgentIntention` class and its properties. This system is the new paradigm for agent control, replacing direct commands.

**Requirements:**
1.  Create a new file, `src/agents/intention.ts`.
2.  Inside this file, define and export the `AgentIntention` class, including all properties specified in the V8 API documentation (e.g., `goal_vector`, `velocity_preference`, `mass_strategy`, `interrupt_timer`, etc.).
3.  Define and export any necessary enums or types (e.g., `MassStrategy`, `OrbitalPreference`).
4.  Add an `intention` property to the `Agent` class in `src/agents/agent.ts`, typed as `AgentIntention`.
5.  Add a `setIntention(newIntention: AgentIntention)` method to the `Agent` class. For now, this method should simply replace the agent's current intention with the new one.
```

### **Track 2.3: UI - V2 Foundation Port (Parallel)**

**Prompt for Code Agent:**
```
As a senior UI engineer, your task is to replace the current placeholder React UI with the proven, mature UI architecture from the V2 project.

**Context:**
- The V2 UI components, stores, and styles are archived in `archive/v2_react_ui/`.
- The current V8 UI is a basic placeholder in `src/ui/`.
- We need to port the V2 UI foundation to accelerate development.

**Requirements:**
1.  **Delete** the contents of the current `src/ui/` directory.
2.  **Copy** the contents of `archive/v2_react_ui/src/components/` into `src/ui/components/`.
3.  **Copy** the contents of `archive/v2_react_ui/src/store/` into `src/ui/store/`.
4.  **Copy** the main V2 App component (`archive/v2_react_ui/src/App.tsx`) to `src/ui/App.tsx`.
5.  **Adapt** the new `src/ui/App.tsx` and its components to run within the V8 project. You will need to resolve any broken imports and dependencies.
6.  The goal is to get the V2 UI shell (panels, layout, etc.) rendering on top of the V8 simulation canvas, even if the data is not yet fully wired up.
7.  Ensure the `zustand` stores are correctly initialized and used as the primary mechanism for state management.
```

### **Verification for Turn 2:**
- [ ] The application runs, and agent animations remain smooth.
- [ ] `console.log` statements confirm that physics updates run at 10Hz and cognitive updates at 0.05Hz.
- [ ] The `AgentIntention` class is defined and integrated into the `Agent` class.
- [ ] The V2 UI panels and layout are now visible in the application.
- [ ] The UI does not produce console errors on startup.

---
---

## TURN 3: The GPU Pipeline

**Goal**: Establish the basic data pipeline between the CPU and the GPU, which is the highest technical risk in the V8 architecture.

**Execution**: Sequential. This is a focused effort.

---

### **Task 3.1 (Sequential)**

**Prompt for Code Agent:**
```
As a senior GPU engineer, your task is to scaffold the WebGPU compute pipeline.

**Context:**
- The V8 physics engine (`docs/v8/uncan_physics_v8.md`) relies on a WebGPU compute pipeline for field calculations.
- This task is to set up the foundational plumbing without implementing any complex shader logic yet.

**Requirements:**
1.  Create a new class, `GPUPhysics`, in `src/physics/gpu/solver.ts`.
2.  In the `GPUPhysics` constructor, initialize the WebGPU device (`GPUDevice`). Handle errors gracefully if WebGPU is not available.
3.  Create the GPU buffers as specified in the architecture: `mass_grid`, `potential`, `gradient_x`, `gradient_y`, etc. These should be `GPUBuffer` objects of the correct size (256x256).
4.  Create a simple "pass-through" compute shader in WGSL. This shader should take a buffer as input and write its exact contents to an output buffer. This verifies that the shader compilation and dispatch process works.
5.  Create a method `runTestPass()` in `GPUPhysics` that:
    - Creates a `GPUCommandEncoder`.
    - Sets up a `GPUComputePassEncoder`.
    - Dispatches the pass-through compute shader.
    - Submits the command to the device queue.
6.  This task is complete when the `runTestPass()` method can be called without errors.
```

### **Verification for Turn 3:**
- [ ] The application initializes without errors.
- [ ] The `GPUPhysics` class successfully requests and receives a `GPUDevice`.
- [ ] The `runTestPass()` method executes without any WebGPU validation errors in the browser's developer console.

---

*This runbook will be extended with subsequent turns once the current ones are completed and verified.*