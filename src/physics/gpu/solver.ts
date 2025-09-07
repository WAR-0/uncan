/**
 * GPUPhysics - WebGPU compute pipeline for V8 physics engine
 */
export class GPUPhysics {
  private device: GPUDevice | null = null;
  private gridSize = 256;
  private gridElements = this.gridSize * this.gridSize;
  
  // GPU Buffers (Structure of Arrays for coalesced access)
  private buffers: {
    massGrid: GPUBuffer | null;
    potential: GPUBuffer | null;
    gradientX: GPUBuffer | null;
    gradientY: GPUBuffer | null;
    waveU: GPUBuffer | null;
    waveV: GPUBuffer | null;
    metric: GPUBuffer | null;
    // Test buffers for pass-through shader
    testInput: GPUBuffer | null;
    testOutput: GPUBuffer | null;
  } = {
    massGrid: null,
    potential: null,
    gradientX: null,
    gradientY: null,
    waveU: null,
    waveV: null,
    metric: null,
    testInput: null,
    testOutput: null,
  };
  
  // Compute pipeline objects
  private passThroughPipeline: GPUComputePipeline | null = null;
  private passThroughBindGroup: GPUBindGroup | null = null;
  
  constructor() {
    // Initialization will be async
  }
  
  /**
   * Initialize WebGPU device and create buffers
   */
  async initialize(): Promise<boolean> {
    try {
      // Check for WebGPU support
      if (!navigator.gpu) {
        console.error('WebGPU is not supported in this browser');
        return false;
      }
      
      // Request adapter
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) {
        console.error('Failed to get WebGPU adapter');
        return false;
      }
      
      // Request device
      this.device = await adapter.requestDevice({
        requiredFeatures: [],
        requiredLimits: {
          maxStorageBufferBindingSize: this.gridElements * 4 * 2, // float32 * 2 for complex numbers
          maxComputeWorkgroupSizeX: 256,
          maxComputeWorkgroupSizeY: 256,
          maxComputeInvocationsPerWorkgroup: 256,
        },
      });
      
      if (!this.device) {
        console.error('Failed to get WebGPU device');
        return false;
      }
      
      // Handle device lost
      this.device.lost.then((info) => {
        console.error(`WebGPU device was lost: ${info.message}`);
        this.device = null;
      });
      
      // Create buffers
      this.createBuffers();
      
      // Create pass-through compute pipeline for testing
      await this.createPassThroughPipeline();
      
      console.log('GPUPhysics initialized successfully');
      return true;
      
    } catch (error) {
      console.error('Failed to initialize GPUPhysics:', error);
      return false;
    }
  }
  
  /**
   * Create GPU buffers for field computations
   */
  private createBuffers(): void {
    if (!this.device) return;
    
    const floatBufferSize = this.gridElements * 4; // 4 bytes per float32
    const atomicBufferSize = this.gridElements * 4; // 4 bytes per u32 (for atomic operations)
    
    // Mass grid buffer (atomic u32 for thread-safe accumulation)
    this.buffers.massGrid = this.device.createBuffer({
      label: 'Mass Grid Buffer',
      size: atomicBufferSize,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });
    
    // Potential field buffer
    this.buffers.potential = this.device.createBuffer({
      label: 'Potential Buffer',
      size: floatBufferSize,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });
    
    // Gradient X buffer
    this.buffers.gradientX = this.device.createBuffer({
      label: 'Gradient X Buffer',
      size: floatBufferSize,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });
    
    // Gradient Y buffer
    this.buffers.gradientY = this.device.createBuffer({
      label: 'Gradient Y Buffer',
      size: floatBufferSize,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });
    
    // Wave amplitude buffer
    this.buffers.waveU = this.device.createBuffer({
      label: 'Wave U Buffer',
      size: floatBufferSize,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });
    
    // Wave velocity buffer
    this.buffers.waveV = this.device.createBuffer({
      label: 'Wave V Buffer',
      size: floatBufferSize,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });
    
    // Metric (wave speed) buffer
    this.buffers.metric = this.device.createBuffer({
      label: 'Metric Buffer',
      size: floatBufferSize,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });
    
    // Test buffers for pass-through shader
    this.buffers.testInput = this.device.createBuffer({
      label: 'Test Input Buffer',
      size: floatBufferSize,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      mappedAtCreation: true,
    });
    
    // Initialize test input with some data
    const testData = new Float32Array(this.buffers.testInput.getMappedRange());
    for (let i = 0; i < this.gridElements; i++) {
      testData[i] = i / this.gridElements; // Simple gradient
    }
    this.buffers.testInput.unmap();
    
    this.buffers.testOutput = this.device.createBuffer({
      label: 'Test Output Buffer',
      size: floatBufferSize,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    });
  }
  
  /**
   * Create a simple pass-through compute shader for testing
   */
  private async createPassThroughPipeline(): Promise<void> {
    if (!this.device || !this.buffers.testInput || !this.buffers.testOutput) return;
    
    // Simple pass-through WGSL shader
    const passThroughShader = `
      @group(0) @binding(0) var<storage, read> input_buffer: array<f32>;
      @group(0) @binding(1) var<storage, read_write> output_buffer: array<f32>;
      
      @compute @workgroup_size(64)
      fn main(@builtin(global_invocation_id) global_id: vec3<u32>) {
        let index = global_id.x;
        
        // Check bounds
        if (index >= arrayLength(&input_buffer)) {
          return;
        }
        
        // Pass through: copy input to output
        output_buffer[index] = input_buffer[index];
      }
    `;
    
    // Create shader module
    const shaderModule = this.device.createShaderModule({
      label: 'Pass-through Shader',
      code: passThroughShader,
    });
    
    // Create compute pipeline
    this.passThroughPipeline = this.device.createComputePipeline({
      label: 'Pass-through Pipeline',
      layout: 'auto',
      compute: {
        module: shaderModule,
        entryPoint: 'main',
      },
    });
    
    // Create bind group
    this.passThroughBindGroup = this.device.createBindGroup({
      label: 'Pass-through Bind Group',
      layout: this.passThroughPipeline.getBindGroupLayout(0),
      entries: [
        {
          binding: 0,
          resource: {
            buffer: this.buffers.testInput,
          },
        },
        {
          binding: 1,
          resource: {
            buffer: this.buffers.testOutput,
          },
        },
      ],
    });
  }
  
  /**
   * Run the test pass-through compute shader
   */
  async runTestPass(): Promise<void> {
    if (!this.device || !this.passThroughPipeline || !this.passThroughBindGroup) {
      throw new Error('GPUPhysics not properly initialized');
    }
    
    // Create command encoder
    const commandEncoder = this.device.createCommandEncoder({
      label: 'Test Pass Command Encoder',
    });
    
    // Create compute pass
    const computePass = commandEncoder.beginComputePass({
      label: 'Test Pass Compute Pass',
    });
    
    // Set pipeline and bind group
    computePass.setPipeline(this.passThroughPipeline);
    computePass.setBindGroup(0, this.passThroughBindGroup);
    
    // Dispatch work
    const workgroupCount = Math.ceil(this.gridElements / 64); // 64 is workgroup size
    computePass.dispatchWorkgroups(workgroupCount);
    
    // End pass
    computePass.end();
    
    // Submit commands to queue
    const commandBuffer = commandEncoder.finish();
    this.device.queue.submit([commandBuffer]);
    
    // Wait for completion
    await this.device.queue.onSubmittedWorkDone();
    
    console.log('Test pass completed successfully');
  }
  
  /**
   * Cleanup resources
   */
  destroy(): void {
    // Destroy all buffers
    Object.values(this.buffers).forEach(buffer => {
      if (buffer) {
        buffer.destroy();
      }
    });
    
    // Clear references
    this.device = null;
    this.passThroughPipeline = null;
    this.passThroughBindGroup = null;
  }
}