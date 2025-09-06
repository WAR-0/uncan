import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { invoke } from '@/utils/tauriApi';

interface ProjectSettings {
  projectDirectory: string;
  // Ollama settings removed for MVP - OpenAI only
}

interface SettingsStore {
  settings: ProjectSettings;
  isInitialized: boolean;
  updateProjectDirectory: (path: string) => void;
  // Ollama methods removed for MVP
  updateSettings: (settings: Partial<ProjectSettings>) => void;
  initializeSettings: () => Promise<void>;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set, get) => ({
      settings: {
        projectDirectory: '/Users/aaronlax', // Default fallback - will be updated by initializeSettings
        // Ollama settings removed for MVP
      },
      isInitialized: false,
      updateProjectDirectory: (path) =>
        set((state) => ({
          settings: { ...state.settings, projectDirectory: path },
        })),
      // Ollama update methods removed for MVP
      updateSettings: (newSettings) =>
        set((state) => ({
          settings: { ...state.settings, ...newSettings },
        })),
      
      initializeSettings: async () => {
        const { isInitialized } = get()
        if (isInitialized) return

        try {
          // Get home directory from Tauri
          const homeDir = await invoke('get_home_dir')
          if (homeDir) {
            set((state) => ({
              settings: { ...state.settings, projectDirectory: homeDir },
              isInitialized: true
            }))
          } else {
            // Keep the fallback if Tauri call fails
            set({ isInitialized: true })
          }
        } catch (error) {
          set({ isInitialized: true })
        }
      },
    }),
    {
      name: 'uncan-settings',
    }
  )
);
