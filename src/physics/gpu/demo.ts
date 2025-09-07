/**
 * Demo file showing how to use the GPUPhysics class
 * This can be run in a browser environment with WebGPU support
 */
import { GPUPhysics } from './solver';

async function runGPUPhysicsDemo() {
  console.log('Starting GPUPhysics demo...');
  
  // Create GPUPhysics instance
  const gpuPhysics = new GPUPhysics();
  
  try {
    // Initialize WebGPU
    const initialized = await gpuPhysics.initialize();
    
    if (!initialized) {
      console.error('Failed to initialize GPUPhysics. WebGPU may not be supported.');
      return;
    }
    
    console.log('GPUPhysics initialized successfully!');
    
    // Run the test pass-through shader
    console.log('Running test pass-through compute shader...');
    await gpuPhysics.runTestPass();
    console.log('Test pass completed successfully!');
    
    // In a real application, you would now:
    // 1. Update agent positions
    // 2. Run physics simulation steps
    // 3. Read back forces for agent updates
    // 4. Repeat at 10Hz
    
    console.log('Demo completed successfully!');
    
  } catch (error) {
    console.error('Error during demo:', error);
  } finally {
    // Clean up resources
    gpuPhysics.destroy();
    console.log('Resources cleaned up.');
  }
}

// Export for use in browser or other modules
export { runGPUPhysicsDemo };

// If running directly in browser, attach to window
if (typeof window !== 'undefined') {
  (window as any).runGPUPhysicsDemo = runGPUPhysicsDemo;
}