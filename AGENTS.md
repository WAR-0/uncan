# Repository Guidelines

## Project Structure & Module Organization
- `src/agents`: Agent types and behaviors (see `agent.ts`).
- `src/physics`: Rapier2D engine and vector types.
- `src/renderer`: PixiJS rendering, layers, and styles.
- `src/controls`: RTS input and selection logic.
- `src/territories`: Filesystem mapping and lease system.
- `src/ui`: React UI components and store.
- `src/server`: Dev heatmap WebSocket server.
- `sandbox/`: Safe workspace for file activity visualization.
- `docs/`, `.uncan/`, `worktrees/`: Docs, config, experiments.

## Build, Test, and Development Commands
- `npm run dev`: Start Vite dev server (http://localhost:5173).
- `npm run build`: Type-check (`tsc`) then bundle with Vite.
- `npm run preview`: Preview production build.
- `npm run heatmap-server`: Start filesystem heatmap WebSocket server.
- `npm run test:physics`: Quick physics harness (node).

## Coding Style & Naming Conventions
- **Language**: TypeScript (strict). Prefer explicit return types and pure functions.
- **Indentation**: 2 spaces; semicolons.
- **Imports**: ES modules; use `import type { … }` for type-only imports.
- **Types**: Prefer `type` aliases; use `interface` only when merging improves clarity. Consider branded IDs for new domains.
- **Files**: Non-React modules kebab-case (`lease-manager.ts`); React components PascalCase (`ControlPanel.tsx`).
- **Formatting/Lint**: No ESLint/Prettier—match existing style in `src/*`.

## Testing Guidelines
- **Tests**: Colocate `*.test.ts`/`*.spec.ts`; separate pure logic from integration.
- **Harnesses**: Use `sandbox/` (file events) and `src/test/physics-canvas.html` (visual checks); `npm run test:physics` for quick validation.
- **Evidence**: No coverage gate; attach screenshots/GIFs or FPS/step metrics for visual/physics changes.

## Commit & Pull Request Guidelines
- **Commits**: Conventional Commits (`feat:`, `fix:`, `docs:`, etc.); no AI attribution in messages.
  - Examples: `feat: enhance territory mapping`, `fix: correct coordinate centering`.
- **PRs**: Clear scope and before/after context; link issues; include screenshots/videos (UI) or FPS/step timings (engine); note config/script changes.

## Security & Configuration Tips
- Never commit secrets; store keys in `.env` (future LLM use). Verify `.gitignore` coverage.
- Validate external inputs and prefer secure defaults.
- Local dev settings in `.uncan/`; document new flags in PRs.

## Agent-Specific Notes
- New roles/behaviors: extend `AgentRole`, update `getRoleColor()`, and relevant state transitions in `src/agents/agent.ts`.
- New visuals: integrate via `renderer/layer-manager.ts`; expose toggles in `UniverseRenderer` for discoverability.

## Quality Checks (Before PR)
- `tsc` passes with zero errors; dev build runs.
- Follows naming and style conventions above.
- Visual/physics changes include metrics or GIFs.

## Turn Completion Protocol
**After completing each assigned task or runbook section:**

1. **Implementation Verification**
   - Complete all functionality specified in runbook/task
   - Run `npm run build` to verify TypeScript compilation
   - Test core functionality manually if applicable
   - Address any build errors or warnings

2. **Commit Creation**
   - Create atomic commit with conventional format:
     - `feat(scope): description` for new features
     - `fix(scope): description` for bug fixes
     - `docs(scope): description` for documentation
     - `refactor(scope): description` for code restructuring
   - Never mention AI/Claude/Anthropic in commit messages
   - Focus on what was accomplished and why

3. **Turn Completion Report**
   ```
   ✅ Turn [N] Complete: [Brief Summary]
   - [Major accomplishment 1]
   - [Major accomplishment 2]
   - [Major accomplishment 3] 
   - Build status: ✅ / Errors: None
   - Commit: [hash] "[commit message]"
   - Ready for next: [brief next step description]
   ```

4. **Await Instructions**
   - Stop work after reporting completion
   - Wait for confirmation before proceeding to next turn
   - Be prepared to address feedback or refinements
