import { create } from 'zustand';
import { LayerType } from '../renderer/layer-manager';

interface UIState {
  // Camera state
  cameraPosition: { x: number; y: number };
  cameraZoom: number;
  
  // Selected agents
  selectedAgents: number[];
  
  // Visualization modes
  visualizationMode: 'standard' | 'organic' | 'jellyfish' | 'heatmap';
  
  // Layer visibility
  layerVisibility: Record<LayerType, boolean>;
  
  // Actions
  setCameraPosition: (x: number, y: number) => void;
  setCameraZoom: (zoom: number) => void;
  setSelectedAgents: (agents: number[]) => void;
  toggleVisualizationMode: (mode: 'organic' | 'jellyfish' | 'heatmap') => void;
  toggleLayer: (layer: LayerType) => void;
}

export const useUIStore = create<UIState>((set) => ({
  // Initial state
  cameraPosition: { x: 0, y: 0 },
  cameraZoom: 1,
  selectedAgents: [],
  visualizationMode: 'standard',
  layerVisibility: {
    [LayerType.BACKGROUND]: true,
    [LayerType.GRID]: true,
    [LayerType.TERRITORIES]: true,
    [LayerType.TOPOLOGY]: false,
    [LayerType.AGENTS]: true,
    [LayerType.HEATMAP]: false,
    [LayerType.EFFECTS]: true,
    [LayerType.UI_OVERLAY]: true,
  },
  
  // Actions
  setCameraPosition: (x, y) => set({ cameraPosition: { x, y } }),
  setCameraZoom: (zoom) => set({ cameraZoom: zoom }),
  setSelectedAgents: (agents) => set({ selectedAgents: agents }),
  toggleVisualizationMode: (mode) => set((state) => ({
    visualizationMode: state.visualizationMode === mode ? 'standard' : mode
  })),
  toggleLayer: (layer) => set((state) => ({
    layerVisibility: {
      ...state.layerVisibility,
      [layer]: !state.layerVisibility[layer]
    }
  }))
}));