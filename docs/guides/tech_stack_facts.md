# Uncan V8 Tech Stack Facts

This document contains simple, undeniable facts about our technology stack to ensure all agents operate with the correct information. This is a source of truth.

--- 

### 1. PixiJS

-   **Version:** We are using `pixi.js` version **`8.12.0`** or higher.

-   **`lineStyle` API:** The `lineStyle` method uses a single **object** as its parameter. It does **not** use multiple arguments.

    -   **✅ Correct:** `graphics.lineStyle({ width: 2, color: 0xff0000, alpha: 1 })`
    -   **❌ Incorrect:** `graphics.lineStyle(2, 0xff0000, 1)`

-   **`drawCircle` API:** The `drawCircle` method uses separate `x`, `y`, and `radius` arguments.

    -   **✅ Correct:** `graphics.drawCircle(100, 100, 50)`

### 2. React

-   **Version:** We are using **React 19** (`^19.0.0-rc.0` or higher).
-   **Dependencies:** Libraries like `@react-three/fiber` require React 19. Do not downgrade.

### 3. TypeScript

-   **Strictness:** Our `tsconfig.json` is configured to be strict. Avoid using `any` unless absolutely necessary and defined in a runbook.
-   **Type Roots:** Custom type declarations are located in `src/types/declarations`.

--- 

*This document should be consulted by any agent before performing code modifications on the libraries mentioned above.*
