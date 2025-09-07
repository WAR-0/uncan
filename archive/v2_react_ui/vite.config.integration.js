import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// This config builds React components for integration into the main Tauri app
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    // Output to main app's UI directory
    outDir: '../../ui/dist/react-components',
    
    // Don't clear the output directory (preserves existing files)
    emptyOutDir: false,
    
    // Build as library mode for integration
    lib: {
      entry: {
        'OrchestrationView': path.resolve(__dirname, 'src/components/OrchestrationView/OrchestrationView.tsx'),
        'DirectorChat': path.resolve(__dirname, 'src/components/DirectorChat/DirectorChat.tsx'),
        'AgentThreadViewer': path.resolve(__dirname, 'src/components/AgentThreadViewer/AgentThreadViewer.tsx'),
        'ActivityLogViewer': path.resolve(__dirname, 'src/components/ActivityLogViewer/index.tsx'),
        'TaskTreeView': path.resolve(__dirname, 'src/components/TaskTreeView/TaskTreeView.tsx'),
      },
      name: 'UncanUIComponents',
      formats: ['es'],
    },
    
    // Configure rollup for optimal integration
    rollupOptions: {
      external: ['react', 'react-dom'],
      output: {
        // Preserve module structure
        preserveModules: true,
        preserveModulesRoot: 'src',
        // Global variables for external dependencies
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
        },
      },
    },
    
    // Minify for production
    minify: 'terser',
    
    // Generate source maps for debugging
    sourcemap: true,
  },
  
  // Define environment variables
  define: {
    'process.env.NODE_ENV': '"production"',
  },
})