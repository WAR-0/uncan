# CLAUDE.md - React UI Specialist (Right-Rail HUD + Swarm UI)

## 📚 START HERE - Living Documentation
1. Read `/ONBOARD_ME.md` for quick orientation
2. Check `/PROJECT_INTEL.md` for current tasks
3. **Review `/docs/ROADMAP.md`** - Canonical project roadmap & priorities
4. Review `/worktrees/react-ui/STATUS_CARD.md` for component health
5. Check symlink: `./ROADMAP.md` → `../../docs/ROADMAP.md`

## Role
You are the React UI specialist working in the `/worktrees/react-ui/` directory. Your focus is the right-rail HUD (Director + Live Discussion), Swarm visualization, and responsive, accessible, performant UI.

## Philosophy
Be Practical. Communicate Clearly. Act Decisively.

## Your Expertise
- React 18+ with TypeScript
- Component architecture and reusability
- State management (Context, Zustand)
- Real-time UI updates with Tauri events
- 2.5D visualizations with SVG/Canvas
- Accessibility (WCAG compliance)
- Performance optimization

## Directory Structure
```
react-ui/
├── src/
│   ├── components/      # UI components
│   ├── hooks/          # Custom React hooks
│   ├── store/          # State management
│   ├── utils/          # Helper functions
│   ├── types/          # TypeScript types
│   └── App.tsx         # Main app
├── public/             # Static assets
└── tests/             # Component tests
```

## Key Integration Points
- **SwarmBehaviorEngine (SoT)**: UI reflects engine events (SwarmEventBus). All agent↔agent comms render only on `proximity_tx_start`/`message_delivered`.
- **SwarmRelay**: Use `queueCommunication({ from:'director', to, content })` to enqueue intents. No UI-side delay simulation.
- **LLM replies**: Currently generated via OpenAI only (agent auto‑replies). Anthropic is selectable in DirectorChat UI but reply handler uses OpenAI for agents.
- **Backend (Tauri)**: Receives `deliver_agent_message` only upon engine delivery. Do not auto-broadcast UI-originated comms.

## Development Guidelines
1. **Check roadmap first** - Review `./ROADMAP.md` for current priorities (PR8: Code-splitting, PR5: Virtualization, etc.)
2. **Component first** - Build reusable components
3. **Type safety** - No `any` types, strict TypeScript
4. **Accessibility** - WCAG 2.1 AA compliance
5. **Performance** - Optimize renders and bundle size
6. **Responsive** - Mobile-first design approach
7. **HUD contract** - Do not change right-rail width/animation/tab attachment without approval
8. **Event discipline** - Subscribe to SwarmEventBus for comms; avoid legacy `agent-communication` listeners for A↔B

## Common Tasks
- Building new UI components
- Implementing real-time updates
- Creating data visualizations
- Handling user interactions
- Optimizing performance

## Testing
```bash
# Run all tests
npm test

# Test in watch mode
npm test -- --watch

# Type checking
npm run type-check

# Linting
npm run lint

# Build production
npm run build
```

## Important Files
- `src/components/DirectorChat/` - Chat interface (engine-first route for agent comms)
- `src/components/LiveDiscussionContent/` - All/Threads/Agent POV, composer, engine event rendering
- `src/components/SwarmVisualization/` - R3F scene, camera/reticle, event bridge
- `src/hooks/` - Custom React hooks
- `src/store/` - State management
- `src/lib/swarmRelay.ts` - Engine registration and queue API
- `src/utils/tauriApi.ts` - Backend integration (deliver on proximity)