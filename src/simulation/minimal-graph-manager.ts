import * as PIXI from 'pixi.js';

// Minimal node and link interfaces
interface MinimalNode {
  id: string;
  x: number;
  y: number;
  radius: number;
}

interface MinimalLink {
  source: MinimalNode;
  target: MinimalNode;
}

// Simple force simulation replacement
class SimpleForceSimulation {
  private nodes: MinimalNode[] = [];
  private links: MinimalLink[] = [];
  private width: number;
  private height: number;

  constructor(nodes: any[], links: any[], options: { width: number; height: number }) {
    this.width = options.width;
    this.height = options.height;
    
    // Convert input data to minimal format
    this.nodes = nodes.map((node) => ({
      id: node.id,
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      radius: 5
    }));

    // Create links between nodes
    this.links = links.map(link => {
      const source = this.nodes.find(n => n.id === link.source);
      const target = this.nodes.find(n => n.id === link.target);
      return { source: source!, target: target! };
    }).filter(link => link.source && link.target);

    // Start simple physics simulation
    this.animate();
  }

  private animate = () => {
    // Simple spring physics
    this.links.forEach(link => {
      const dx = link.target.x - link.source.x;
      const dy = link.target.y - link.source.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const targetDistance = 100;
      
      if (distance > 0) {
        const force = (distance - targetDistance) * 0.01;
        const fx = (dx / distance) * force;
        const fy = (dy / distance) * force;
        
        link.source.x += fx;
        link.source.y += fy;
        link.target.x -= fx;
        link.target.y -= fy;
      }
    });

    // Center force
    const centerX = this.width / 2;
    const centerY = this.height / 2;
    
    this.nodes.forEach(node => {
      const dx = centerX - node.x;
      const dy = centerY - node.y;
      node.x += dx * 0.001;
      node.y += dy * 0.001;
      
      // Boundary constraints
      node.x = Math.max(50, Math.min(this.width - 50, node.x));
      node.y = Math.max(50, Math.min(this.height - 50, node.y));
    });

    this.onTick(this.nodes);
    requestAnimationFrame(this.animate);
  };

  onTick = (_nodes: MinimalNode[]) => {
    // Override this
  };
}

// Minimal topology renderer
class MinimalTopologyLayer extends PIXI.Container {
  private linkGraphics = new PIXI.Graphics();
  private nodeContainer = new PIXI.Container();

  constructor() {
    super();
    this.addChild(this.linkGraphics);
    this.addChild(this.nodeContainer);
  }

  renderGraph(nodes: MinimalNode[], links: MinimalLink[]) {
    this.clearGraph();

    // Draw links
    this.linkGraphics.clear();
    this.linkGraphics.setStrokeStyle({ width: 1, color: 0x0088FF, alpha: 0.4 });
    
    links.forEach(link => {
      this.linkGraphics.moveTo(link.source.x, link.source.y);
      this.linkGraphics.lineTo(link.target.x, link.target.y);
      this.linkGraphics.stroke();
    });

    // Draw nodes
    nodes.forEach(node => {
      const nodeGraphic = new PIXI.Graphics();
      
      // Multiple blur levels for glow effect
      for (let i = 3; i > 0; i--) {
        const radius = node.radius * (i / 3) * 2;
        const alpha = 0.1 * (1 / i);
        nodeGraphic.circle(0, 0, radius);
        nodeGraphic.fill({ color: 0x0088FF, alpha: alpha * 0.5 });
      }

      // Add blur filter
      const blur = new PIXI.BlurFilter({ strength: 4 });
      nodeGraphic.filters = [blur];
      
      nodeGraphic.position.set(node.x, node.y);
      this.nodeContainer.addChild(nodeGraphic);
    });
  }

  clearGraph() {
    this.linkGraphics.clear();
    this.nodeContainer.removeChildren();
  }
}

// Minimal graph manager
export class MinimalGraphManager {
  private simulation: SimpleForceSimulation;
  public view: MinimalTopologyLayer;

  constructor(app: PIXI.Application) {
    // Create mock data
    const fileStructure = {
      name: 'uncan-v8',
      children: [
        { 
          name: 'src', 
          children: [
            { name: 'ui', children: [{ name: 'App.tsx' }, { name: 'components' }] },
            { name: 'simulation', children: [{ name: 'graph-manager.ts' }] },
            { name: 'physics', children: [{ name: 'engine.ts' }] }
          ] 
        },
        { name: 'docs', children: [{ name: 'v8' }, { name: 'architecture.md' }] },
        { name: 'package.json' },
        { name: 'tsconfig.json' },
        { name: 'README.md' }
      ],
    };

    const { nodes, links } = this.createGraphFromStructure(fileStructure);

    // Create renderer
    this.view = new MinimalTopologyLayer();

    // Create simulation
    this.simulation = new SimpleForceSimulation(nodes, links, {
      width: app.screen.width,
      height: app.screen.height,
    });

    // Connect simulation to renderer
    this.simulation.onTick = (layoutNodes: MinimalNode[]) => {
      const renderLinks = links.map(l => ({
        source: layoutNodes.find(n => n.id === l.source)!,
        target: layoutNodes.find(n => n.id === l.target)!,
      })).filter(l => l.source && l.target);

      this.view.renderGraph(layoutNodes, renderLinks);
    };
  }

  private createGraphFromStructure(structure: any) {
    const _nodes: { id: string; }[] = [];
    const links: { source: string; target: string; }[] = [];

    const traverse = (obj: any, parent: string | null) => {
      const id = parent ? `${parent}/${obj.name}` : obj.name;
      _nodes.push({ id });

      if (parent) {
        links.push({ source: parent, target: id });
      }

      if (obj.children) {
        obj.children.forEach((child: any) => traverse(child, id));
      }
    };

    traverse(structure, null);
    return { nodes: _nodes, links };
  }
}