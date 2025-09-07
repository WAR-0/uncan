import { WebSocketServer, WebSocket } from 'ws';
import { watch, FSWatcher } from 'chokidar';
import * as http from 'http';
import * as path from 'path';
import * as fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

interface HeatPoint {
  path: string;
  x: number;
  y: number;
  intensity: number;
  timestamp: number;
  type: 'add' | 'change' | 'unlink';
}

interface FileNode {
  path: string;
  name: string;
  type: 'file' | 'directory';
  size: number;
  children?: FileNode[];
}

class HeatmapServer {
  private wss: WebSocketServer;
  private watcher: FSWatcher | null = null;
  private clients: Set<WebSocket> = new Set();
  private heat: Map<string, HeatPoint> = new Map();
  private sandboxPath: string;
  private decayInterval: NodeJS.Timeout | null = null;
  private decayRate = 0.96;

  constructor(port: number = 8080) {
    this.sandboxPath = path.resolve(__dirname, '../../sandbox');
    
    // Create WebSocket server
    const server = http.createServer();
    this.wss = new WebSocketServer({ server });
    
    this.wss.on('connection', (ws) => {
      console.log('[HeatmapServer] Client connected');
      this.clients.add(ws);
      
      // Send filesystem structure to new client
      const structure = this.scanFilesystem(this.sandboxPath);
      ws.send(JSON.stringify({
        type: 'structure',
        root: structure
      }));
      
      // Send current heat state to new client
      if (this.heat.size > 0) {
        ws.send(JSON.stringify({
          type: 'initial',
          points: Array.from(this.heat.values())
        }));
      }
      
      ws.on('close', () => {
        console.log('[HeatmapServer] Client disconnected');
        this.clients.delete(ws);
      });
      
      ws.on('error', (err) => {
        console.error('[HeatmapServer] WebSocket error:', err);
        this.clients.delete(ws);
      });
    });
    
    server.listen(port, () => {
      console.log(`[HeatmapServer] WebSocket server listening on port ${port}`);
      this.initializeWatcher();
    });
  }

  private initializeWatcher(): void {
    console.log(`[HeatmapServer] Monitoring sandbox: ${this.sandboxPath}`);
    
    // Watch filesystem
    this.watcher = watch(this.sandboxPath, {
      persistent: true,
      ignoreInitial: true,
      ignored: /(^|[\/\\])\../, // Ignore dotfiles
      depth: 5,
    });
    
    this.watcher
      .on('add', path => this.addHeat(path, 0.6, 'add'))
      .on('change', path => this.addHeat(path, 1.0, 'change'))
      .on('unlink', path => this.addHeat(path, 0.4, 'unlink'))
      .on('error', error => console.error('[HeatmapServer] Watcher error:', error));
    
    // Start decay loop
    this.decayInterval = setInterval(() => this.decay(), 50);
    
    console.log('[HeatmapServer] Filesystem monitoring initialized');
  }

  private addHeat(filePath: string, intensity: number, type: 'add' | 'change' | 'unlink'): void {
    const existing = this.heat.get(filePath);
    const currentIntensity = existing ? existing.intensity : 0;
    const newIntensity = Math.min(1.0, currentIntensity + intensity);
    
    const point: HeatPoint = {
      path: filePath,
      x: this.pathToX(filePath),
      y: this.pathToY(filePath),
      intensity: newIntensity,
      timestamp: Date.now(),
      type
    };
    
    this.heat.set(filePath, point);
    
    // Broadcast to all connected clients
    this.broadcast({
      type: 'heat',
      point
    });
    
    if (intensity >= 0.8) {
      const filename = filePath.split('/').pop();
      console.log(`[HeatmapServer] High activity: ${filename} (${type})`);
    }
  }

  private decay(): void {
    let hasChanges = false;
    const decayedPoints: HeatPoint[] = [];
    
    this.heat.forEach((point, path) => {
      point.intensity *= this.decayRate;
      if (point.intensity < 0.01) {
        this.heat.delete(path);
      } else {
        decayedPoints.push(point);
      }
      hasChanges = true;
    });
    
    if (hasChanges && decayedPoints.length > 0) {
      this.broadcast({
        type: 'decay',
        points: decayedPoints
      });
    }
  }

  private pathToX(path: string): number {
    const relativePath = path.replace(this.sandboxPath, '');
    const depth = relativePath.split('/').filter(p => p).length;
    const hash = this.hashPath(relativePath);
    
    // Create a spiral layout
    const angle = (hash % 360) * (Math.PI / 180);
    const radius = 100 + depth * 80 + (hash % 50);
    
    return Math.cos(angle) * radius;
  }

  private pathToY(path: string): number {
    const relativePath = path.replace(this.sandboxPath, '');
    const depth = relativePath.split('/').filter(p => p).length;
    const hash = this.hashPath(relativePath);
    
    // Create a spiral layout
    const angle = (hash % 360) * (Math.PI / 180);
    const radius = 100 + depth * 80 + (hash % 50);
    
    return Math.sin(angle) * radius;
  }

  private hashPath(path: string): number {
    let hash = 0;
    for (let i = 0; i < path.length; i++) {
      const char = path.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  private scanFilesystem(dirPath: string, name: string = 'sandbox'): FileNode {
    const stats = fs.statSync(dirPath);
    const node: FileNode = {
      path: dirPath,
      name: name,
      type: 'directory',
      size: stats.size
    };

    if (stats.isDirectory()) {
      try {
        const entries = fs.readdirSync(dirPath);
        node.children = entries
          .filter(entry => !entry.startsWith('.')) // Skip hidden files
          .map(entry => {
            const fullPath = path.join(dirPath, entry);
            try {
              const childStats = fs.statSync(fullPath);
              if (childStats.isDirectory()) {
                return this.scanFilesystem(fullPath, entry);
              } else {
                return {
                  path: fullPath,
                  name: entry,
                  type: 'file' as const,
                  size: childStats.size
                };
              }
            } catch (e) {
              // Skip inaccessible files
              return null;
            }
          })
          .filter(child => child !== null) as FileNode[];
      } catch (e) {
        console.error(`[HeatmapServer] Error scanning ${dirPath}:`, e);
        node.children = [];
      }
    }

    return node;
  }

  private broadcast(message: any): void {
    const data = JSON.stringify(message);
    this.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(data);
      }
    });
  }

  dispose(): void {
    if (this.watcher) {
      this.watcher.close();
    }
    if (this.decayInterval) {
      clearInterval(this.decayInterval);
    }
    this.clients.forEach(client => client.close());
    this.wss.close();
  }
}

// Start the server
const server = new HeatmapServer(8080);

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n[HeatmapServer] Shutting down...');
  server.dispose();
  process.exit(0);
});

console.log('[HeatmapServer] V8 Heatmap Server started');
console.log('[HeatmapServer] Press Ctrl+C to stop');