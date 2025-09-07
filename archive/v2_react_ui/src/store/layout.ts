import { create } from 'zustand';

export type AnchorZone = 'left' | 'right' | 'top' | 'bottom' | 'center' | 'overlay';

export interface PanelState {
  id: string;
  anchor: AnchorZone;
  isOpen: boolean;
  width?: number; // for left/right
  height?: number; // for top/bottom
  persistKey?: string;
}

interface LayoutState {
  panels: Record<string, PanelState>;
  registerPanel: (panel: PanelState) => void;
  unregisterPanel: (id: string) => void;
  openPanel: (id: string) => void;
  closePanel: (id: string) => void;
  togglePanel: (id: string) => void;
  setPanelSize: (id: string, size: { width?: number; height?: number }) => void;
  // Global right-rail controls
  rightRailWidth: number;
  setRightRailWidth: (width: number) => void;
  activeRightPanelId: string | null;
  setActiveRightPanel: (id: string | null) => void;
}

function loadPersisted(panel: PanelState): PanelState {
  if (!panel.persistKey) return panel;
  try {
    const raw = localStorage.getItem(`layout:${panel.persistKey}`);
    if (!raw) return panel;
    const parsed = JSON.parse(raw);
    return { ...panel, ...parsed };
  } catch {
    return panel;
  }
}

function persist(panel: PanelState) {
  if (!panel.persistKey) return;
  try {
    localStorage.setItem(
      `layout:${panel.persistKey}`,
      JSON.stringify({ isOpen: panel.isOpen, width: panel.width, height: panel.height })
    );
  } catch {}
}

export const useLayout = create<LayoutState>((set, get) => ({
  panels: {},
  rightRailWidth: 520,
  activeRightPanelId: null,
  registerPanel: (panel) =>
    set((state) => {
      const hydrated = loadPersisted(panel);
      const next = { ...state.panels, [panel.id]: hydrated };
      return { panels: next };
    }),
  unregisterPanel: (id) => set((state) => {
    const next = { ...state.panels };
    delete next[id];
    return { panels: next };
  }),
  openPanel: (id) => set((state) => {
    const p = state.panels[id];
    if (!p) return {} as any;
    const updated = { ...p, isOpen: true };
    persist(updated);
    return { panels: { ...state.panels, [id]: updated } };
  }),
  closePanel: (id) => set((state) => {
    const p = state.panels[id];
    if (!p) return {} as any;
    const updated = { ...p, isOpen: false };
    persist(updated);
    return { panels: { ...state.panels, [id]: updated } };
  }),
  togglePanel: (id) => set((state) => {
    const p = state.panels[id];
    if (!p) return {} as any;
    const updated = { ...p, isOpen: !p.isOpen };
    persist(updated);
    return { panels: { ...state.panels, [id]: updated } };
  }),
  setPanelSize: (id, size) => set((state) => {
    const p = state.panels[id];
    if (!p) return {} as any;
    const updated = { ...p, ...size };
    persist(updated);
    return { panels: { ...state.panels, [id]: updated } };
  }),
  setRightRailWidth: (width) => set(() => ({ rightRailWidth: width })),
  setActiveRightPanel: (id) => set(() => ({ activeRightPanelId: id }))
}));


