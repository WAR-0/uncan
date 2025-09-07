# Uncan.AI V8 Quick Start Guide

## GPU Requirements Check (30 seconds)

**CRITICAL**: V8 requires WebGPU. No fallback available.

```javascript
// Quick check in browser console
if (navigator.gpu) {
  console.log('✅ WebGPU Available');
  navigator.gpu.requestAdapter().then(adapter => {
    adapter.requestDevice().then(device => {
      console.log('✅ GPU Device Ready');
      console.log('Features:', device.features);
    });
  });
} else {
  console.log('❌ WebGPU Not Available - Use Chrome 113+ or Edge 113+');
}
```

### Browser Compatibility

| Browser | Version | Status |
|---------|---------|--------|
| Chrome | 113+ | ✅ Full Support |
| Edge | 113+ | ✅ Full Support |
| Firefox | Nightly | ⚠️ Experimental |
| Safari | 17+ | ⚠️ Experimental |

### Enabling WebGPU

```bash
# Chrome/Edge
chrome://flags/#enable-unsafe-webgpu
→ Set to "Enabled"
→ Restart browser

# Firefox
about:config
→ dom.webgpu.enabled = true
→ Restart browser
```

## Installation (2 minutes)

**Prerequisites:**
- [Node.js](https://nodejs.org/) version 20 or higher
- [Git](https://git-scm.com/)
- Modern browser with WebGPU support

Verify prerequisites:
```bash
node --version  # Should show v20.x.x or higher
npm --version   # Should show 10.x.x or higher
git --version   # Should show 2.30 or higher
```

```bash
# Clone repository (replace with your repository URL)
git clone https://github.com/[YOUR_USERNAME]/uncan-v8.git
cd uncan-v8

# Install dependencies
npm install

# Additional V8 dependencies with explanations:
# chokidar@4.0.0 - Filesystem monitoring for energy/heat visualization
# gl-matrix@3.4.3 - Vector math operations for physics calculations
# comlink@4.4.1 - WebWorker communication for GPU/CPU coordination
npm install chokidar@4.0.0 gl-matrix@3.4.3 comlink@4.4.1

# Build application
npm run build
```

## First Run (1 minute)

```bash
# Start development server
npm run dev

# Opens at http://localhost:5173
# GPU initialization happens automatically
```

## What You'll See

### V8 Initial View

When V8 starts, you'll see:

1. **Field Topology**: Blue-white gravitational contours showing your filesystem mass
2. **Agent Swarm**: Glowing ships affected by field forces
3. **Energy Heatmap**: Real-time visualization of file I/O activity
4. **GPU Indicator**: Top bar shows "GPU: Active, 14ms/frame"
5. **Control Mode**: "HYBRID" mode active by default

### Visual Differences from V7

| Feature | V7 | V8 |
|---------|----|----|
| Background | Static stars | Dynamic field topology |
| Agent Movement | Direct paths | Curved trajectories |
| File Activity | Static borders | Pulsing heat signatures |
| Forces | None visible | Vector field arrows |

## Quick Test Sequence

### 1. Verify GPU Physics (30 seconds)

```
1. Look for blue-white contours (mass field)
2. Agents should drift toward bright areas
3. Top bar shows GPU timing (should be <20ms)
```

### 2. Test Control Modes (1 minute)

```
Direct Mode (F1):
- Select agent (left click)
- Right-click to move
- Agent ignores field, moves straight

Hybrid Mode (F2) - Default:
- Select agent
- Right-click to move
- Agent curves following field

Gardener Mode (F3):
- Select agent
- Cannot directly command
- Press F to make it follow field
```

### 3. Toggle Visualization Layers (30 seconds)

```
Press 1: Toggle topology (mass contours)
Press 2: Toggle heatmap (file activity)
Press 3: Toggle vectors (force arrows)
Press 0: Minimal view (agents only)
```

### 4. Test File Activity (1 minute)

```bash
# In another terminal, modify a file
echo "test" >> src/main.ts

# You should see:
- Red-yellow heat burst at file location
- Ripple wave propagating outward
- Agents attracted to activity
```

### 5. Set Agent Intention (1 minute)

```
1. Select an agent
2. Press I (Intention panel)
3. Set:
   - Field Following: 80%
   - Speed: 50%
   - Behavior: Swarm
4. Click Apply
5. Agent now follows field autonomously
```

## Control Mode Guide

### Starting in Hybrid Mode

Hybrid mode is default and recommended for beginners:

```
- Direct commands work (V7 style)
- Physics influences movement
- Best of both worlds
```

### Quick Mode Test

```
F1 - Direct Mode:
  Right-click → Straight line movement
  
F2 - Hybrid Mode:
  Right-click → Curved path following field
  
F3 - Gardener Mode:
  Right-click → Nothing happens
  Press F → Agent follows field
```

## Essential Shortcuts

```
MUST KNOW:
F2        - Hybrid mode (default)
1,2,3     - Toggle visualization layers
I         - Set agent intention
S         - Stop agents
Space     - Center on selection

PHYSICS CONTROL:
F         - Follow field
O         - Orbital mode
M         - Cycle mass strategy

PERFORMANCE:
[         - Reduce grid resolution
3         - Toggle vectors (heavy)
```

## First Tasks

### Task 1: Command an Agent Swarm

```
1. Drag-select 5+ agents
2. Press Ctrl+1 (save as group)
3. Right-click to move swarm
4. Notice how they maintain formation via physics
5. Press 1 to reselect group
```

### Task 2: Create Field Disturbance

```
1. Double right-click in empty space
2. Observe wave ripple propagate
3. Watch agents react to wave
4. See wave speed vary with field strength
```

### Task 3: Observe Emergent Behavior

```
1. Press F3 (Gardener mode)
2. Select all agents (Ctrl+A)
3. Press F (follow field)
4. Watch swarm self-organize
5. Modify a file to inject energy
6. Observe swarm response
```

## Performance Check

### GPU Metrics

```
Top bar should show:
- GPU: 10-20ms (Good)
- GPU: 20-30ms (Acceptable)
- GPU: >30ms (Reduce quality)

If slow:
1. Press [ to reduce grid size
2. Press 3 to disable vectors
3. Use F1 (Direct mode)
```

### Expected Performance

| Hardware | Grid Size | Agents | FPS |
|----------|-----------|--------|-----|
| RTX 3060+ | 256x256 | 50 | 60 |
| RTX 2060+ | 256x256 | 30 | 60 |
| GTX 1660+ | 128x128 | 20 | 60 |
| Integrated | 128x128 | 10 | 30-60 |

## Troubleshooting

### "WebGPU Not Available"

```
Solution:
1. Update Chrome/Edge to latest
2. Enable flag: chrome://flags/#enable-unsafe-webgpu
3. Restart browser
4. Try different browser
```

### Low FPS / Stuttering

```
Quick fixes:
1. Press [ (reduce grid to 128x128)
2. Press 3 (disable vector layer)
3. Press 0 (minimal visualization)
4. Press F1 (disable physics, V7 mode)
```

### Agents Not Moving

```
Check:
1. Current mode (F1/F2/F3)
2. If F3, you can't command directly
3. Press S to stop, then retry
4. Check GPU indicator is green
```

### Field Too Strong/Weak

```
Adjust:
1. Select agents
2. Press I (intentions)
3. Adjust "Field Following" slider
4. Or press K to adjust screening
```

## Next Steps

### Explore Physics

1. Read `uncan_physics_v8.md` for deep dive
2. Experiment with mass accumulation (M key)
3. Try orbital modes (O key)
4. Create wave interference patterns

### Master Intentions

1. Press I to set complex intentions
2. Try different templates (Explorer/Swarm/Guardian)
3. Chain intentions for complex behaviors
4. Let physics do the work

### Customize Visualization

1. Adjust layer opacity (L key)
2. Find your preferred layer combination
3. Use Shift+Q for quality settings
4. Create visual presets

## Quick Reference Card

```
╔════════════════════════════════════╗
║         UNCAN V8 QUICK REF         ║
╠════════════════════════════════════╣
║ MODES                              ║
║ F1 Direct | F2 Hybrid | F3 Garden  ║
╠════════════════════════════════════╣
║ LAYERS                             ║
║ 1 Topology | 2 Heat | 3 Vectors    ║
╠════════════════════════════════════╣
║ CONTROL                            ║
║ I Intention | F Follow | S Stop    ║
╠════════════════════════════════════╣
║ SELECTION                          ║
║ Click Select | Drag Box | Ctrl+A   ║
╠════════════════════════════════════╣
║ PERFORMANCE                        ║
║ [ Reduce Grid | 0 Minimal | 3 Off  ║
╚════════════════════════════════════╝
```

## Upgrading from V7

If you're coming from V7:

1. **Your code still works** - All V7 commands supported
2. **Start in F1 mode** - Familiar direct control
3. **Gradually explore F2** - Add physics assistance
4. **Try F3 for fun** - Pure emergent behavior

Key differences:
- Agents now have mass and screening
- Movement influenced by fields
- File changes create energy/waves
- Intentions persist vs one-time commands

## Getting Help

- **GPU Issues**: Check chrome://gpu
- **Performance**: Start with [ key (smaller grid)
- **Controls**: This guide + interface_v8.md
- **Physics**: See physics_v8.md for details

---

**Ready to explore the physics-governed universe? Your agents await in the Liminal Space!**
