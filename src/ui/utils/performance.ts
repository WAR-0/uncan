import { listen } from './tauriApi';

interface PerformanceMetrics {
  terminalLatency: number[];
  agentResponseTime: number[];
  renderFPS: number[];
  lastUpdate: Date;
}

class PerformanceMonitor {
  private metrics: PerformanceMetrics = {
    terminalLatency: [],
    agentResponseTime: [],
    renderFPS: [],
    lastUpdate: new Date(),
  };

  private frameCount = 0;
  private lastFrameTime = performance.now();
  private fpsInterval: number | null = null;
  private latencyListeners: Array<() => void> = [];

  constructor() {
    this.setupListeners();
    this.startFPSMonitoring();
  }

  private async setupListeners() {
    try {
      // Measure terminal output latency
      const terminalLatencyUnlisten = await this.measureLatency('terminal_output', (latency) => {
        this.metrics.terminalLatency.push(latency);
        // Keep only last 100 measurements
        if (this.metrics.terminalLatency.length > 100) {
          this.metrics.terminalLatency.shift();
        }
      });

      // Measure agent response latency
      const agentLatencyUnlisten = await this.measureLatency('agent_responses', (latency) => {
        this.metrics.agentResponseTime.push(latency);
        if (this.metrics.agentResponseTime.length > 100) {
          this.metrics.agentResponseTime.shift();
        }
      });

      this.latencyListeners.push(terminalLatencyUnlisten, agentLatencyUnlisten);
    } catch (error) {
      // Fallback: generate mock data for development
      this.startMockDataGeneration();
    }
  }

  private async measureLatency(
    eventName: string,
    callback: (latency: number) => void
  ): Promise<() => void> {
    try {
      const timestamps = new Map<string, number>();

      // Listen for start events
      const startUnlisten = await listen<{ id?: string }>(`${eventName}_start`, (event) => {
        const id = event.payload.id || Date.now().toString();
        timestamps.set(id, performance.now());
      });

      // Listen for end events
      const endUnlisten = await listen<{ id?: string }>(`${eventName}_end`, (event) => {
        const id = event.payload.id || Date.now().toString();
        const startTime = timestamps.get(id);
        if (startTime) {
          const latency = performance.now() - startTime;
          callback(latency);
          timestamps.delete(id);
        }
      });

      // Also measure based on the event itself for simpler cases
      const directUnlisten = await listen(eventName, () => {
        // For direct measurement, we track the time between JS event loop ticks
        const now = performance.now();
        if (this.lastEventTime) {
          const latency = now - this.lastEventTime;
          if (latency < 1000) { // Ignore large gaps
            callback(latency);
          }
        }
        this.lastEventTime = now;
      });

      return () => {
        startUnlisten();
        endUnlisten();
        directUnlisten();
      };
    } catch (error) {
      // Return no-op function for failed listeners
      return () => {};
    }
  }

  private lastEventTime?: number;

  private startMockDataGeneration() {
    // Generate realistic mock data for development without Tauri
    setInterval(() => {
      // Mock terminal latency (10-50ms)
      this.metrics.terminalLatency.push(10 + Math.random() * 40);
      if (this.metrics.terminalLatency.length > 100) {
        this.metrics.terminalLatency.shift();
      }

      // Mock agent response time (50-200ms)
      this.metrics.agentResponseTime.push(50 + Math.random() * 150);
      if (this.metrics.agentResponseTime.length > 100) {
        this.metrics.agentResponseTime.shift();
      }
    }, 2000); // Update every 2 seconds
  }

  private startFPSMonitoring() {
    const measureFPS = () => {
      this.frameCount++;
      requestAnimationFrame(measureFPS);
    };

    // Start the frame counter
    requestAnimationFrame(measureFPS);

    // Calculate FPS every second
    this.fpsInterval = window.setInterval(() => {
      const now = performance.now();
      const elapsed = now - this.lastFrameTime;
      const fps = Math.round((this.frameCount * 1000) / elapsed);
      
      this.metrics.renderFPS.push(fps);
      if (this.metrics.renderFPS.length > 60) { // Keep last 60 seconds
        this.metrics.renderFPS.shift();
      }

      this.frameCount = 0;
      this.lastFrameTime = now;
      this.metrics.lastUpdate = new Date();
    }, 1000);
  }

  public getMetrics(): PerformanceMetrics & {
    averages: {
      terminalLatency: number;
      agentResponseTime: number;
      renderFPS: number;
    };
  } {
    const avg = (arr: number[]) => 
      arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

    return {
      ...this.metrics,
      averages: {
        terminalLatency: avg(this.metrics.terminalLatency),
        agentResponseTime: avg(this.metrics.agentResponseTime),
        renderFPS: avg(this.metrics.renderFPS),
      },
    };
  }

  public getLatestMetrics() {
    const latest = (arr: number[]) => arr[arr.length - 1] || 0;
    
    return {
      terminalLatency: latest(this.metrics.terminalLatency),
      agentResponseTime: latest(this.metrics.agentResponseTime),
      renderFPS: latest(this.metrics.renderFPS),
    };
  }

  public destroy() {
    if (this.fpsInterval) {
      clearInterval(this.fpsInterval);
    }
    this.latencyListeners.forEach(unlisten => unlisten());
  }
}

// Singleton instance
let performanceMonitor: PerformanceMonitor | null = null;

export function getPerformanceMonitor(): PerformanceMonitor {
  if (!performanceMonitor) {
    performanceMonitor = new PerformanceMonitor();
  }
  return performanceMonitor;
}

// Utility functions for easy access
export function measureTerminalLatency(): number {
  return getPerformanceMonitor().getLatestMetrics().terminalLatency;
}

export function measureAgentResponseTime(): number {
  return getPerformanceMonitor().getLatestMetrics().agentResponseTime;
}

export function measureRenderPerformance(): number {
  return getPerformanceMonitor().getLatestMetrics().renderFPS;
}

export function getPerformanceReport() {
  const metrics = getPerformanceMonitor().getMetrics();
  
  return {
    summary: {
      avgTerminalLatency: `${metrics.averages.terminalLatency.toFixed(2)}ms`,
      avgAgentResponse: `${metrics.averages.agentResponseTime.toFixed(2)}ms`,
      avgFPS: `${metrics.averages.renderFPS.toFixed(0)} FPS`,
    },
    current: {
      terminalLatency: `${measureTerminalLatency().toFixed(2)}ms`,
      agentResponse: `${measureAgentResponseTime().toFixed(2)}ms`,
      fps: `${measureRenderPerformance()} FPS`,
    },
    health: {
      terminalHealth: metrics.averages.terminalLatency < 50 ? '✅' : '⚠️',
      agentHealth: metrics.averages.agentResponseTime < 100 ? '✅' : '⚠️',
      renderHealth: metrics.averages.renderFPS > 30 ? '✅' : '⚠️',
    },
  };
}