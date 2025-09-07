import { create } from 'zustand'
import { invoke } from '@/utils/tauriApi'

export interface ProjectConfig {
  name: string
  description?: string
  version?: string
  path: string
  hasUncanConfig: boolean
}

export interface ProjectState {
  config: ProjectConfig | null
  isLoading: boolean
  error: string | null
  fetchProject: () => Promise<void>
  setError: (error: string | null) => void
}

export const useProjectStore = create<ProjectState>((set, _get) => ({
  config: null,
  isLoading: false,
  error: null,

  fetchProject: async () => {
    set({ isLoading: true, error: null })
    
    try {
      // Try to get real project configuration
      const projectInfo = await invoke('get_project_info', {})
      
      if (projectInfo) {
        // Get current directory as fallback if path is not provided
        let projectPath = projectInfo.path
        if (!projectPath) {
          try {
            projectPath = await invoke('get_current_dir') || '/unknown'
          } catch (dirError) {
            projectPath = '/unknown'
          }
        }

        set({ 
          config: {
            name: projectInfo.name || 'Unknown Project',
            description: projectInfo.description,
            version: projectInfo.version,
            path: projectPath,
            hasUncanConfig: projectInfo.has_uncan_config || false
          },
          isLoading: false,
          error: null
        })
      } else {
        // Fallback: detect from current directory using Tauri
        let currentDir = '/unknown'
        try {
          currentDir = await invoke('get_current_dir') || '/unknown'
        } catch (dirError) {
        }
        
        set({
          config: {
            name: 'No Configuration Found',
            description: 'Please initialize .uncan configuration',
            path: currentDir,
            hasUncanConfig: false
          },
          isLoading: false,
          error: 'No .uncan configuration found'
        })
      }
    } catch (error: any) {
      
      // Show actual error instead of fake progress
      set({
        config: null,
        isLoading: false,
        error: `Configuration Error: ${error.message || 'Unable to detect project'}`
      })
    }
  },

  setError: (error: string | null) => {
    set({ error })
  }
}))

// Export a hook for easy component usage
export const useProject = () => {
  const store = useProjectStore()
  
  // Auto-fetch on first use if not already loaded
  if (!store.config && !store.isLoading && !store.error) {
    store.fetchProject()
  }
  
  return store
}