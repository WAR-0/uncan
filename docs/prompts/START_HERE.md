# Start Here - Uncan.AI V7

## What You're Building

Uncan.AI V7: An EVE Online-inspired visual development environment where AI agents navigate and modify code in a space universe.

## Critical Understanding

**THE APPLICATION IS THE ENVIRONMENT**
- No separate development tools
- No external orchestration
- Everything happens visually INSIDE the application
- Agents coordinate through the universe itself

## Quick Start for Next Assistant

### 1. Read the Main Prompt

Start with: `/Users/grey/War/projects/uncan/docs/prompts/uncan_v7_director_prompt.md`

This explains:
- The vision (EVE Online meets development)
- The architecture (Physics → Visual)
- What to build (7 turns, 8 hours)
- What NOT to build (no external tools!)

### 2. Create Documentation

Follow: `/Users/grey/War/projects/uncan/docs/prompts/v7_documentation_creation_guide.md`

Create these 5 files in `/Users/grey/War/projects/uncan/docs/`:
1. `uncan_quickstart_v7.md` - 15-minute setup
2. `uncan_architecture_v7.md` - Simple architecture
3. `uncan_implementation_v7.md` - 7-turn build plan
4. `uncan_interface_v7.md` - RTS controls
5. `uncan_api_v7.md` - Agent programming

### 3. Initialize Project

Run: `/Users/grey/War/projects/uncan/docs/prompts/init_uncan_v7.sh`

This creates:
- Project structure
- Git repository
- Package.json with dependencies
- Initial test harness

### 4. Start Building

#### Turn 1: Physics (1 hour)
- Canvas test harness
- Rapier2D physics
- 60fps with 10 agents

#### Turn 2: Universe (1 hour)
- PixiJS renderer
- Space background
- Agents as ships

#### Turn 3: Territories (1 hour)
- Map filesystem
- Visual boundaries
- Connect to physics

#### Turn 4: Controls (1 hour)
- RTS mouse controls
- Keyboard shortcuts
- Selection system

#### Turn 5: Leases (1 hour)
- File locking
- Visual boundaries
- Conflict animation

#### Turn 6: Communication (1 hour)
- Inter-agent messages
- Visual beams
- Negotiation

#### Turn 7: AI (2 hours)
- LLM integration
- Task execution
- Polish

## Reference Materials

### What to Port
- **From V6** (`/Users/grey/War/projects/uncan-ai/docs/`):
  - Tech stack (Rapier2D, PixiJS, Tauri)
  - Lease protocol (simplified, TLP only)

- **From V2** (`/Users/grey/War/projects/uncan-ai/archive/uncan.ai.v2/`):
  - UI components (chat, status)
  - Visual patterns

- **From NEXUS** (`/Users/grey/War/projects/nexus/`):
  - Canvas test harness
  - Physics as truth
  - Performance metrics

### What NOT to Include
- ❌ Multi-agent development territories
- ❌ BTLP (Build-Time Lease Protocol)
- ❌ Separate coordination platforms
- ❌ 40-turn complexity
- ❌ External orchestration tools

## Key Principles

1. **ONE APPLICATION** - Everything is inside
2. **VISUAL EVERYTHING** - If you can't see it, it doesn't exist
3. **PHYSICS IS TRUTH** - All changes flow through physics
4. **RTS CONTROLS** - Like StarCraft, not like VS Code
5. **SHIP TODAY** - Working code over perfect architecture

## Success Metrics

After 8 hours, you should have:
- ✅ Application running at 60fps
- ✅ Agents visible as ships in space
- ✅ Filesystem as territories
- ✅ Click to control agents
- ✅ Agents negotiate visually
- ✅ No external tools needed

## Common Pitfalls to Avoid

1. **Don't build dev tools** - The app IS the tool
2. **Don't add orchestration** - Agents coordinate IN the universe
3. **Don't overthink** - Canvas first, polish later
4. **Don't hide complexity** - Everything must be visual
5. **Don't delay** - Ship something working today

## The Vision in One Sentence

**"EVE Online where the spaceships are AI agents and the solar systems are your codebase."**

---

Start with the director prompt, create the docs, initialize the project, and build.
Everything else is details.

Good luck, pilot. 🚀