# Uncan.AI V7 Quick Start Guide

## Prerequisites (30 seconds)
- Node.js 20+ installed
- Git installed
- 4GB RAM minimum
- Modern browser (Chrome/Firefox/Safari)

## Installation (2 minutes)

```bash
# Clone the repository
git clone https://github.com/yourusername/uncan-v7.git
cd uncan

# Install dependencies
npm install

# Build the application
npm run build
```

## First Run (1 minute)

```bash
# Start development server
npm run dev

# Application opens at http://localhost:5173
```

## What You'll See

When the application starts, you'll immediately see:

- **Space Universe**: A beautiful starfield background with nebula effects
- **AI Agents**: Glowing ships moving through space
- **Territories**: Your filesystem mapped as space regions
- **Performance Metrics**: FPS counter in top-right (should show 60)
- **Mini-map**: Bottom-right corner showing full universe

## Basic Controls

### Mouse Controls
- **Left Click**: Select single agent
- **Right Click**: Issue move command to selected agents
- **Drag Select**: Draw box to select multiple agents
- **Scroll Wheel**: Zoom in/out
- **Middle Mouse**: Pan camera (or hold Space + drag)

### Keyboard Shortcuts
- **WASD**: Pan camera around universe
- **1-9**: Select control group
- **Ctrl+1-9**: Create control group
- **Space**: Center camera on selection
- **S**: Stop selected agents
- **Delete**: Remove selected agents

## Quick Test Checklist

Verify everything works:

- [ ] Application launches without errors
- [ ] FPS counter shows ~60 FPS
- [ ] Agents (ships) visible and moving smoothly
- [ ] Can left-click to select an agent (glows brighter)
- [ ] Can right-click to command movement
- [ ] Can drag-select multiple agents
- [ ] Zoom in/out works smoothly
- [ ] Territories show file structure

## First Tasks

### 1. Select and Command an Agent
1. Left-click on any glowing ship
2. Right-click somewhere else in space
3. Watch the agent navigate to that position

### 2. Create a Control Group
1. Drag-select 3-4 agents
2. Press Ctrl+1 to assign them to group 1
3. Click elsewhere, then press 1 to reselect the group

### 3. Explore a Territory
1. Use WASD or middle-mouse to pan to a territory
2. Zoom in with scroll wheel
3. Observe file structure visualization

## Troubleshooting

### Application won't start
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
npm run dev
```

### Low FPS
- Check Chrome DevTools Performance tab
- Reduce agent count in settings
- Disable particle effects if needed

### Agents not moving
- Ensure physics engine initialized (check console)
- Verify no errors in browser console

## Next Steps

1. Read `uncan_architecture_v7.md` to understand the system
2. Check `uncan_interface_v7.md` for advanced controls
3. See `uncan_api_v7.md` to program your own agents

## Support

- GitHub Issues: [Report problems here]
- Documentation: `/docs` folder
- Discord: [Community support]

---

**Ready to explore the universe? Your AI agents await your commands!**