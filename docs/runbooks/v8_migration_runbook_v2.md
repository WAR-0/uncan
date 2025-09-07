# Uncan.AI V8 Migration Runbook v2

## DIRECTOR'S NOTE
This runbook supersedes the previous version. Our analysis revealed that much of the work for the original Turns 1 & 2 was completed but not correctly integrated or verified, primarily due to an incorrect application entry point. This revised plan focuses on correcting the project's foundation, verifying existing work, and then proceeding with the next high-risk task.

## GUIDING PRINCIPLES
1.  **V8 Docs are Canon**: The `docs/v8` folder is the source of truth.
2.  **Verify, Then Build**: We will not proceed to new tasks until the foundation is stable and verified.
3.  **Clarity is Key**: Each turn must have a clear, verifiable outcome.

---

## TURN 1: Project Realignment & Verification

**Goal**: Correct the application's entry point, fix critical dependencies, and add logging to formally verify the existing temporal decoupling implementation. This turn will establish a stable, testable foundation.

**Execution**: Sequential. These tasks must be completed in order.

---

### **Task 1.1 (Sequential): Correct Application Entry Point**

**Prompt for Code Agent:**
```
As a senior software engineer, your task is to correct the default entry point of our Vite application.

**Context:**
- The project has two entry points: `index.html` (loads `src/main.ts`) and `index-react.html` (loads `src/main-react.tsx`).
- The `index-react.html` entry contains the correct V8 architecture, including the React UI and the temporally decoupled main loop.
- Currently, `vite` serves `index.html` by default, which is loading the wrong, outdated application logic.

**Requirements:**
1.  In the project root, delete the current `index.html` file.
2.  Rename `index-react.html` to `index.html`.
3.  This will make the React-based application the default when running `npm run dev`.
```

### **Task 1.2 (Sequential): Update Critical Dependency**

**Prompt for Code Agent:**
```
As a software engineer, your task is to update a critical rendering dependency to match the V8 architecture specification.

**Context:**
- The V8 documentation (`docs/v8/uncan_implementation_v8.md`) requires `pixi.js @8.12.0+` to leverage the `BufferSource` class for efficient GPU-renderer buffer sharing.
- The current `package.json` lists an older version (`8.5.0`).

**Requirements:**
1.  Modify the `package.json` file.
2.  Update the version for the `pixi.js` dependency to `^8.12.0`.
3.  Run `npm install` to apply the dependency change and update the `package-lock.json` file.
```

### **Task 1.3 (Sequential): Add Verification Logging**

**Prompt for Code Agent:**
```
As a software engineer, your task is to add console logging to the main application loop to verify that the temporal decoupling is working as expected.

**Context:**
- The main loop in `src/main-react.tsx` has been architected to run physics and cognition at different frequencies, but lacks logging for verification.

**Requirements:**
1.  Modify the `updatePhysics` function in `src/main-react.tsx`.
2.  Add a `console.log` statement inside this function that confirms it is running. For example: `console.log("Physics tick.");`
3.  This will provide clear, visible evidence in the browser console that the physics loop is executing at its intended 10Hz rate.
```

### **Verification for Turn 1:**
- [ ] Running `npm run dev` now loads the React application with the V2 UI panels by default.
- [ ] The browser console shows no startup errors.
- [ ] The console logs "Physics tick." approximately 10 times per second.
- [ ] The console logs a cognition update message approximately every 20 seconds.
- [ ] Agent animations on screen are smooth, demonstrating that rendering is decoupled from the physics tick rate.
- [ ] The `package.json` file shows `pixi.js` at version `^8.12.0`.

---
---

## TURN 2: The GPU Pipeline Foundation

**Goal**: Establish the basic data pipeline between the CPU and the GPU. This is the highest technical risk in the V8 architecture and must be de-risked now that the application foundation is stable.

**Execution**: Sequential. This is a focused effort.

---

### **Task 2.1 (Sequential): Scaffold WebGPU Compute Pipeline**

**Prompt for Code Agent:**
```
As a senior GPU engineer, your task is to scaffold the WebGPU compute pipeline.

**Context:**
- The V8 physics engine (`docs/v8/uncan_physics_v8.md`) relies on a WebGPU compute pipeline for field calculations.
- This task is to set up the foundational plumbing without implementing any complex shader logic yet.

**Requirements:**
1.  Create a new class, `GPUPhysics`, in a new file at `src/physics/gpu/solver.ts`.
2.  In the `GPUPhysics` constructor, initialize the WebGPU device (`GPUDevice`). Handle errors gracefully if WebGPU is not available.
3.  Create the GPU buffers as specified in the architecture: `mass_grid`, `potential`, `gradient_x`, `gradient_y`, etc. These should be `GPUBuffer` objects of the correct size (256x256) and usage flags.
4.  Create a simple "pass-through" compute shader in WGSL. This shader should take a buffer as input and write its exact contents to an output buffer. This verifies that the shader compilation and dispatch process works.
5.  Create a method `runTestPass()` in `GPUPhysics` that:
    - Creates a `GPUCommandEncoder`.
    - Sets up a `GPUComputePassEncoder`.
    - Dispatches the pass-through compute shader.
    - Submits the command to the device queue.
6.  This task is complete when the `runTestPass()` method can be called without errors.
```

### **Verification for Turn 2:**
- [ ] The application initializes without errors.
- [ ] The `GPUPhysics` class successfully requests and receives a `GPUDevice`.
- [ ] The `runTestPass()` method executes without any WebGPU validation errors in the browser's developer console.

---

## TURN 3: Stabilization & Modernization

**Goal**: Stabilize the application by fixing the critical canvas initialization error, modernizing the UI code to resolve deprecation warnings, and cleaning up console noise.

**Execution**: Sequential. The first task is a blocker for the others.

---

### **Task 3.1 (Sequential): Fix Renderer Initialization Timing**

**Prompt for Code Agent:**
```
As a senior software engineer, you must fix a critical race condition that prevents the application from rendering.

**Context:**
- The application crashes with a `TypeError: Cannot read properties of undefined (reading 'canvas')`.
- This happens because `UniverseRenderer.initialize()` is called before the React component has rendered the canvas element and attached it to the `canvasRef`.

**Requirements:**
1.  Modify `src/main-react.tsx`. The `UniverseApplication` instance should not be created and initialized until the `canvasRef` is confirmed to be valid and pointing to an HTMLCanvasElement.
2.  Modify the `UniverseRenderer.initialize` method in `src/renderer/universe.ts` to accept the `HTMLCanvasElement` as a direct argument. Do not rely on a class property that may be undefined.
3.  Ensure the application starts without the `TypeError` and the PixiJS canvas renders correctly.
```

### **Task 3.2 (Sequential): Modernize PixiJS API Usage**

**Prompt for Code Agent:**
```
As a UI engineer, your task is to update our codebase to remove all deprecated PixiJS API calls, which are causing numerous console warnings and potential styling issues.

**Context:**
- We have upgraded to `pixi.js@8.12.0`, and the console is flooded with deprecation warnings from older API usage (e.g., `beginFill`, `drawRect`, `new PIXI.Text()`).

**Requirements:**
1.  Search the codebase, particularly in `src/renderer/layers/` and `src/ui/`, for all deprecated PixiJS methods mentioned in the console warnings.
2.  Replace them with their modern equivalents as suggested by the warnings:
    - `graphics.beginFill(...)` and `graphics.endFill()` should be replaced with a single call to `graphics.fill(...)`.
    - `graphics.drawRect(...)` should be replaced with `graphics.rect(...)`.
    - `new PIXI.Text("text", style)` should be replaced with `new PIXI.Text({ text: "text", style: style })`.
    - `graphics.lineStyle(...)` should be replaced with `graphics.setStrokeStyle(...)`.
    - `container.addChild(nonContainer)` should be reviewed to ensure only `Container`-like objects are added.
3.  After your changes, the application should render identically to before, but without any PixiJS deprecation warnings in the console.
```

### **Task 3.3 (Sequential): Silence Tauri Environment Noise**

**Prompt for Code Agent:**
```
As a software engineer, your task is to clean up console noise by making our Tauri API wrapper more robust when running in a non-Tauri environment.

**Context:**
- The console is filled with "[TauriApi] Not in Tauri environment" messages because the code attempts to register event listeners even when not running in Tauri.

**Requirements:**
1.  Modify the `listen` function in `src/ui/utils/tauriApi.ts`.
2.  Before attempting to call the Tauri `listen` function, add a check to verify that the code is actually running in a Tauri environment.
3.  If it is not a Tauri environment, the function should return immediately without trying to register a listener and without logging an error. This will significantly clean up the console during web-based development.
```

### **Verification for Turn 3:**
- [ ] The application loads without the `TypeError ... (reading 'canvas')` error.
- [ ] The PixiJS canvas renders correctly.
- [ ] The console is free of PixiJS deprecation warnings.
- [ ] The console is free of "[TauriApi] Not in Tauri environment" messages.
- [ ] The application is stable and visually correct.

---

*This runbook will be extended with subsequent turns once the current ones are completed and verified.*