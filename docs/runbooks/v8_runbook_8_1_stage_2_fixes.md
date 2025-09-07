# [SYSTEM] Runbook 8.1: Stage 2 - Code Logic & API Fixes

## Mission

This runbook addresses the remaining TypeScript errors in the `main` branch. It provides specific, line-by-line fixes for all issues identified in the last build log. Completing this runbook will result in a clean, fully compilable `main` branch, concluding our project health reset.

**This runbook is to be executed on the `main` branch.**

--- 

## Part 1: Fixing Unused Variables (TS6133)

We will address the unused variable warnings. To preserve intent for variables that might be used later, we will prefix them with an underscore (`_`).

### Turn 8.1.1: Fix `src/camera/controller.ts`

-   **Action:** Modify the file to address the unused `lastMousePos`, `e`, and `deltaTime` variables.

    ```typescript
    // src/camera/controller.ts

    // Change this:
    private lastMousePos: { x: number; y: number } | null = null;
    // To this:
    private _lastMousePos: { x: number; y: number } | null = null;

    // Change this:
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    // To this:
    canvas.addEventListener('contextmenu', _e => _e.preventDefault());

    // Change this:
    public update(deltaTime: number): void {
    // To this:
    public update(_deltaTime: number): void {
    ```

### Turn 8.1.2: Fix `src/controls/rts-controller.ts`

-   **Action:** Modify the file to address the unused `deltaTime`.

    ```typescript
    // src/controls/rts-controller.ts

    // Change this:
    public update(deltaTime: number): void {
    // To this:
    public update(_deltaTime: number): void {
    ```

### Turn 8.1.3: Fix `src/main.ts`

-   **Action:** Modify the file to address the unused `id` variables in two loops.

    ```typescript
    // src/main.ts

    // Change this:
    this.physics.getAgents().forEach((agent, id) => {
    // To this:
    this.physics.getAgents().forEach((agent, _id) => {

    // Change this:
    this.renderer.agents.forEach((visual, id) => {
    // To this:
    this.renderer.agents.forEach((visual, _id) => {
    ```

### Turn 8.1.4: Fix `src/territories/lease-manager.ts`

-   **Action:** Modify the file to address the unused `deltaTime`.

    ```typescript
    // src/territories/lease-manager.ts

    // Change this:
    public update(deltaTime: number): void {
    // To this:
    public update(_deltaTime: number): void {
    ```

--- 

## Part 2: Fixing API Mismatches (TS2345 & TS2554)

We will refactor the code to use the correct, updated APIs for PixiJS.

### Turn 8.1.5: Fix `src/renderer/jellyfish-agent.ts`

-   **Action:** Update all `lineStyle` calls to use the modern object-based syntax.

    ```typescript
    // src/renderer/jellyfish-agent.ts

    // Replace all instances of the old lineStyle, for example:
    // this.gfx.lineStyle(this.lineWidth, color, 1, 0.5, true);
    // with the new object syntax:
    this.gfx.lineStyle({ width: this.lineWidth, color: color, alpha: 1, cap: 'round', join: 'round' });

    // Do this for all four lineStyle errors in the file.
    ```

### Turn 8.1.6: Fix `src/renderer/visual-style.ts`

-   **Action:** Fix the incorrect function calls and update the `lineStyle` calls.

    ```typescript
    // src/renderer/visual-style.ts

    // Fix TS2554: Expected 2 arguments, but got 1.
    // Change this:
    this.primaryColor = new Color(config.primaryColor || '#00FF00');
    this.secondaryColor = new Color(config.secondaryColor || '#FF00FF');
    // To this (assuming Color can be constructed from a number):
    this.primaryColor = new Color(config.primaryColor || 0x00FF00);
    this.secondaryColor = new Color(config.secondaryColor || 0xFF00FF);

    // Fix the lineStyle errors (TS2345) by using the object syntax, for example:
    // Replace this:
    // graphics.lineStyle(2, this.primaryColor.toNumber(), 0.8);
    // With this:
    graphics.lineStyle({ width: 2, color: this.primaryColor.toNumber(), alpha: 0.8, cap: 'round' });

    // Also fix the unused deltaTime variable:
    public update(deltaTime: number): void {
    // Becomes:
    public update(_deltaTime: number): void {
    ```

--- 

## Part 3: Final Verification

### Turn 8.1.7: The Final Build

After applying all the fixes from this runbook, the project should finally be free of compilation errors.

**Action:** Run the build command from the project root.

```bash
npm run build
```

**Success Criterion:** The build must complete with **0 errors**.

### Turn 8.1.8: Commit the Healthy Branch

Once the build is successful, commit the clean `main` branch.

**Action:**

```bash
git add .
git commit -m "fix(system): resolve all remaining TS errors in main branch"
```

Once this runbook is complete, the "Great Reset" is over. Our `main` branch will be healthy, stable, and ready for the integration of the components from our feature territories.
