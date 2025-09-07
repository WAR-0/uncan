# UI Cleanup Plan - Component Boundaries & Store Consolidation

## Executive Summary
This plan identifies legacy UI components for removal, prop drilling patterns to eliminate, and store boundaries to consolidate. The RightPanel component is the source of truth for the right-rail HUD panels.

## 1. Right-Dock as Source of Truth (SoT)

### Current State
- **RightPanel** (`/components/RightPanel/RightPanel.tsx`) - Primary container
  - DirectorChat tab
  - LiveDiscussion tab  
  - Agents tab
- Uses sliding animation with attached tabs
- Manages state for: `isOpen`, `activeTab`, `rightRailWidth`

### Panels Properly Integrated
✅ DirectorChat - Working within RightPanel
✅ LiveDiscussionContent - Working within RightPanel
✅ AgentsPanel - Working within RightPanel

## 2. Legacy Components for Removal

### DELETE - Obsolete/Duplicate Components
These components duplicate functionality now in RightPanel or are no longer used:

```
ui/src/components/
├── CommandCenter/           # DELETE - Left panel removed for MVP
├── RightDockTabs/          # DELETE - Returns null, tabs now attached to panels
├── AgentManagement/        # DELETE - Replaced by AgentsPanel
├── CrossTalkPanel/         # DELETE - Obsolete, replaced by LiveDiscussion
├── ThreadView/             # DELETE - Replaced by LiveDiscussion threads
├── ConnectionStatus/       # DELETE - Status shown in header
├── AgentOrchestrationPanel/ # DELETE - Duplicate of agent management
├── AgentThreadViewer/      # DELETE - Replaced by LiveDiscussion
├── DirectorChatRail/       # DELETE - Old rail version
├── LiveDiscussionRail/     # DELETE - Old rail version
├── ChatExample/            # DELETE - Example code
├── AgentChat/              # DELETE - Replaced by DirectorChat
```

### ARCHIVE - May have utility but not in current flow
```
ui/src/components/
├── OrchestrationView/      # ARCHIVE - Wave 3 feature
├── ApprovalsDiffPanel/     # ARCHIVE - Not in MVP
├── SessionManager/         # ARCHIVE - Memory system feature
├── TestRunner/            # ARCHIVE - Testing utility
├── TabBar/                # ARCHIVE - Terminal tabs not in MVP
├── TaskTreeView/          # ARCHIVE - Not in current flow
├── PerformanceMonitor/    # ARCHIVE - Dev tool
```

### KEEP - Core Components
```
ui/src/components/
├── RightPanel/            # KEEP - Primary panel container
├── DirectorChat/          # KEEP - Director interface
├── LiveDiscussionContent/ # KEEP - Live discussion
├── AgentsPanel/           # KEEP - Agent management
├── SwarmVisualization/    # KEEP - Main visualization
├── SystemStatus/          # KEEP - System metrics
├── LLMStatusChip/         # KEEP - LLM connection status  
├── TimelineControls/      # KEEP - Timeline UI
├── ErrorDisplay/          # KEEP - Error handling
├── SettingsDialog/        # KEEP - Settings UI
```

## 3. Prop Drilling & Side Effects

### Current Problems

#### A. App.tsx State Management
- Too much local state in App.tsx (lines 25-46)
- Manual panel visibility toggles
- Direct state for: `showAgentThread`, `showAgentStatus`, `showSessionManager`, etc.

#### B. Event Listener Proliferation
- 45 useEffect hooks across components
- Multiple components listening to same events
- No centralized event bus management

#### C. Store Fragmentation
```
store/
├── index.ts (useAppStore) - BLOATED with 317 lines
├── agents.ts - Duplicate of agents-refactored.ts
├── Multiple small stores with overlapping concerns
```

### Solutions

#### A. Consolidate Panel State
Move all panel visibility to layout store:
```typescript
// store/layout.ts - Extend with:
interface LayoutState {
  panels: Record<PanelId, PanelConfig>;
  activePanels: Set<PanelId>;
  openPanel: (id: PanelId) => void;
  closePanel: (id: PanelId) => void;
  togglePanel: (id: PanelId) => void;
}
```

#### B. Event Bus Pattern
Create centralized event management:
```typescript
// utils/eventBus.ts
class UIEventBus {
  private listeners = new Map();
  emit(event: string, data: any) { /* ... */ }
  on(event: string, handler: Function) { /* ... */ }
  off(event: string, handler: Function) { /* ... */ }
}
```

#### C. Store Boundaries
Proposed store slices:

1. **layout** - All UI layout state
2. **swarm** - Swarm visualization & engine state  
3. **agents** - Agent configurations & status
4. **communication** - Messages, threads, discussions
5. **system** - Metrics, status, errors

## 4. Implementation Steps

### Phase 1: Delete Legacy Components (Immediate)
```bash
# Delete obsolete components
rm -rf ui/src/components/CommandCenter
rm -rf ui/src/components/RightDockTabs  
rm -rf ui/src/components/AgentManagement
rm -rf ui/src/components/CrossTalkPanel
rm -rf ui/src/components/ThreadView
rm -rf ui/src/components/ConnectionStatus
rm -rf ui/src/components/AgentOrchestrationPanel
rm -rf ui/src/components/AgentThreadViewer
rm -rf ui/src/components/ChatExample
rm -rf ui/src/components/AgentChat

# Remove old rail components
rm ui/src/components/DirectorChat/DirectorChatRail.tsx
rm ui/src/components/LiveDiscussionRail/LiveDiscussionRail.tsx
```

### Phase 2: Archive Non-MVP Components
```bash
# Create archive directory
mkdir -p ui/src/components/_archive

# Move non-MVP components
mv ui/src/components/OrchestrationView ui/src/components/_archive/
mv ui/src/components/ApprovalsDiffPanel ui/src/components/_archive/
mv ui/src/components/SessionManager ui/src/components/_archive/
mv ui/src/components/TestRunner ui/src/components/_archive/
mv ui/src/components/TabBar ui/src/components/_archive/
mv ui/src/components/TaskTreeView ui/src/components/_archive/
mv ui/src/components/PerformanceMonitor ui/src/components/_archive/
```

### Phase 3: Consolidate Stores
1. Extract orchestration state from index.ts to orchestration.ts
2. Merge agents.ts and agents-refactored.ts
3. Create communication.ts for messages/threads
4. Simplify index.ts to < 100 lines

### Phase 4: Fix App.tsx
1. Remove all local panel state
2. Use layout store for panel management
3. Remove manual visibility toggles
4. Clean up unused imports

### Phase 5: Centralize Events
1. Create UIEventBus utility
2. Replace direct Tauri listeners with bus
3. Single subscription point per event type
4. Add event type definitions

## 5. Type Safety Improvements

### Current Issues
- Mixed event types between Tauri and internal
- No central event type definitions
- Loose typing on store actions

### Proposed Event Types
```typescript
// types/events.ts
export type UIEvent = 
  | { type: 'panel:open', panel: PanelId }
  | { type: 'panel:close', panel: PanelId }
  | { type: 'agent:status', agentId: string, status: AgentStatus }
  | { type: 'message:received', message: Message }
  | { type: 'swarm:event', event: SwarmEvent };
```

## 6. File Rename Plan

### Standardize Naming
- `AgentsPanel.tsx` → Keep (already correct)
- Remove all `*Rail.tsx` components
- Remove all `*Demo.tsx` components
- Remove all `*Example.tsx` components

## 7. Import Cleanup

After deletions, update imports in:
- `App.tsx` - Remove deleted component imports
- Store files - Remove references to deleted components
- Hook files - Update for new event patterns

## 8. Testing Impact

Components to update tests for:
- RightPanel (ensure tabs work)
- App.tsx (simplified state)
- Store consolidation

## 9. Performance Wins

Expected improvements:
- Reduced re-renders from consolidated state
- Fewer event listeners (45 → ~10)
- Smaller bundle without legacy components
- Cleaner React DevTools tree

## 10. Migration Checklist

### Pre-Migration
- [ ] Backup current state
- [ ] Document any custom logic in legacy components
- [ ] Identify any hidden dependencies

### Migration
- [ ] Delete legacy components
- [ ] Archive non-MVP features
- [ ] Consolidate stores
- [ ] Fix App.tsx state
- [ ] Implement event bus
- [ ] Update imports
- [ ] Fix TypeScript errors

### Post-Migration
- [ ] Test all panels open/close
- [ ] Verify swarm visualization
- [ ] Check message flow
- [ ] Performance profile
- [ ] Update documentation

## Summary

This cleanup will:
1. **Remove 14 legacy components** (reducing codebase by ~2000 lines)
2. **Consolidate 10 stores into 5** clear boundaries
3. **Reduce event listeners by 75%**
4. **Establish RightPanel as the single source of truth** for panel management
5. **Improve type safety** with centralized event types

The result will be a cleaner, more maintainable UI with clear component boundaries and predictable state management.