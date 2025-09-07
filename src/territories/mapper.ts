import * as PIXI from 'pixi.js';
import { testFilesystem, type FileNode } from './test-data';
import { TerritoryGradientStyle } from '../renderer/visual-style';

export interface Territory {
  id: string;
  path: string;
  name: string;
  type: 'file' | 'directory';
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  color: number;
  parent?: Territory;
  children: Territory[];
  visual?: PIXI.Graphics;
}

export class TerritoryMapper {
  territories: Map<string, Territory> = new Map();
  rootTerritory: Territory | null = null;
  container: PIXI.Container;
  useOrganicStyle: boolean = true; // Match renderer style
  
  // Default color scheme
  private colors = {
    directory: 0x0088FF,
    typescript: 0x3178C6,
    javascript: 0xF7DF1E,
    react: 0x61DAFB,
    json: 0x00C853,
    markdown: 0x666666,
    yaml: 0xFF6B6B,
    default: 0x888888
  };
  
  // Organic style color scheme (more muted, organic)
  private organicColors = {
    directory: 0x4A6FA5,
    typescript: 0x5E8CC7,
    javascript: 0xE6C07B,
    react: 0x7DBCDA,
    json: 0x98C379,
    markdown: 0x9A9A9A,
    yaml: 0xE06C75,
    default: 0xABB2BF
  };
  
  constructor() {
    this.container = new PIXI.Container();
  }
  
  async initialize(screenWidth?: number, screenHeight?: number): Promise<void> {
    console.log('Mapping territories from test data...');
    this.generateSpatialLayout(testFilesystem, screenWidth, screenHeight);
    console.log('Territories mapped:', this.territories.size);
  }
  
  private generateSpatialLayout(root: FileNode, providedWidth?: number, providedHeight?: number): void {
    const screenWidth = providedWidth || window.innerWidth || 1600;
    const screenHeight = providedHeight || window.innerHeight || 900;
    
    console.log('Territory Mapper: Screen dimensions:', screenWidth, 'x', screenHeight);
    
    // Calculate content size for centering
    const contentWidth = screenWidth * 0.8; // Use 80% of screen width
    const contentHeight = screenHeight * 0.8; // Use 80% of screen height
    
    // Use world-space coordinates (centered at 0,0) to match other layers
    const bounds = {
      x: -contentWidth / 2,
      y: -contentHeight / 2,
      width: contentWidth,
      height: contentHeight
    };
    
    console.log('Territory Mapper: World-space bounds:', bounds);
    
    this.rootTerritory = this.layoutNode(root, bounds, 0, null);
  }
  
  private layoutNode(
    node: FileNode,
    bounds: { x: number; y: number; width: number; height: number },
    depth: number,
    parent: Territory | null
  ): Territory {
    const territory: Territory = {
      id: this.generateId(),
      path: node.path,
      name: node.name,
      type: node.type,
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      depth,
      color: this.getColorForFile(node.name, node.type),
      parent: parent || undefined,
      children: []
    };
    
    this.territories.set(territory.path, territory);
    
    if (node.children && node.children.length > 0) {
      const childTerritories = this.layoutChildren(node.children, bounds, depth + 1, territory);
      territory.children = childTerritories;
    }
    
    return territory;
  }
  
  private layoutChildren(
    children: FileNode[],
    parentBounds: { x: number; y: number; width: number; height: number },
    depth: number,
    parent: Territory
  ): Territory[] {
    const result: Territory[] = [];
    const padding = 10;
    
    if (children.length === 0) return result;
    
    // Treemap layout algorithm (simplified)
    const totalSize = children.reduce((sum, child) => sum + (child.size || 1000), 0);
    let currentX = parentBounds.x + padding;
    let currentY = parentBounds.y + padding;
    const availableWidth = parentBounds.width - padding * 2;
    const availableHeight = parentBounds.height - padding * 2;
    
    // Layout in rows
    let rowHeight = availableHeight;
    let rowWidth = 0;
    let rowChildren: FileNode[] = [];
    
    children.forEach(child => {
      const childSize = child.size || 1000;
      const childRatio = childSize / totalSize;
      const childWidth = availableWidth * childRatio;
      
      if (rowWidth + childWidth > availableWidth && rowChildren.length > 0) {
        // Layout current row
        this.layoutRow(rowChildren, currentX - rowWidth, currentY, rowWidth, rowHeight, depth, parent, result);
        
        // Start new row
        currentY += rowHeight + padding;
        rowHeight = availableHeight - (currentY - parentBounds.y - padding);
        rowWidth = 0;
        rowChildren = [];
      }
      
      rowWidth += childWidth;
      rowChildren.push(child);
      currentX += childWidth;
    });
    
    // Layout remaining children
    if (rowChildren.length > 0) {
      this.layoutRow(rowChildren, currentX - rowWidth, currentY, rowWidth, rowHeight, depth, parent, result);
    }
    
    return result;
  }
  
  private layoutRow(
    children: FileNode[],
    x: number,
    y: number,
    width: number,
    height: number,
    depth: number,
    parent: Territory,
    result: Territory[]
  ): void {
    let currentX = x;
    const totalSize = children.reduce((sum, child) => sum + (child.size || 1000), 0);
    
    children.forEach(child => {
      const childSize = child.size || 1000;
      const childWidth = (childSize / totalSize) * width;
      
      const childBounds = {
        x: currentX,
        y: y,
        width: childWidth - 2,
        height: height - 2
      };
      
      const childTerritory = this.layoutNode(child, childBounds, depth, parent);
      result.push(childTerritory);
      
      currentX += childWidth;
    });
  }
  
  private getColorForFile(filename: string, type: 'file' | 'directory'): number {
    const colorScheme = this.useOrganicStyle ? this.organicColors : this.colors;
    
    if (type === 'directory') {
      return colorScheme.directory;
    }
    
    const ext = filename.split('.').pop()?.toLowerCase();
    
    switch (ext) {
      case 'ts': return colorScheme.typescript;
      case 'tsx': return colorScheme.react;
      case 'js': return colorScheme.javascript;
      case 'jsx': return colorScheme.react;
      case 'json': return colorScheme.json;
      case 'md': return colorScheme.markdown;
      case 'yml':
      case 'yaml': return colorScheme.yaml;
      default: return colorScheme.default;
    }
  }
  
  createTerritoryVisual(territory: Territory): PIXI.Graphics {
    const g = new PIXI.Graphics();
    
    if (this.useOrganicStyle) {
      // Use gradient fills and sketchy borders for organic style
      const lighterColor = this.lightenColor(territory.color);
      TerritoryGradientStyle.createGradientFill(
        g,
        { x: 0, y: 0, width: territory.width, height: territory.height },
        territory.color,
        lighterColor,
        territory.type === 'directory' ? 0.15 : 0.25
      );
      
      // Add sketchy border
      TerritoryGradientStyle.createSketchyBorder(
        g,
        { x: 0, y: 0, width: territory.width, height: territory.height },
        territory.color,
        territory.depth === 0 ? 3 : 1.5
      );
    } else {
      // Original style
      // Draw border
      g.rect(0, 0, territory.width, territory.height);
      g.stroke({ width: territory.depth === 0 ? 3 : 1, color: territory.color, alpha: 0.6 });
      
      // Draw fill
      g.rect(0, 0, territory.width, territory.height);
      g.fill({ color: territory.color, alpha: territory.type === 'directory' ? 0.05 : 0.1 });
    }
    
    // Add label for larger territories
    if (territory.width > 50 && territory.height > 30) {
      const fontSize = Math.min(14, Math.max(8, territory.width / 10));
      const label = new PIXI.Text({
        text: territory.name,
        style: {
          fontSize,
          fill: territory.color,
          fontFamily: 'Arial',
          fontWeight: territory.type === 'directory' ? 'bold' : 'normal'
        }
      });
      
      label.x = 5;
      label.y = 5;
      
      // Truncate label if too wide
      if (label.width > territory.width - 10) {
        const maxChars = Math.floor((territory.width - 10) / (fontSize * 0.6));
        label.text = territory.name.substring(0, maxChars) + '...';
      }
      
      g.addChild(label);
    }
    
    g.position.set(territory.x, territory.y);
    
    // Make interactive
    g.eventMode = 'static';
    g.cursor = 'pointer';
    
    // Add hover effect
    g.on('pointerover', () => {
      g.tint = 0xFFFFFF;
      g.alpha = 1.2;
    });
    
    g.on('pointerout', () => {
      g.tint = 0xFFFFFF;
      g.alpha = 1;
    });
    
    territory.visual = g;
    return g;
  }
  
  renderTerritories(worldContainer: PIXI.Container): void {
    // Render from root to leaves (parent directories first)
    const renderTerritory = (territory: Territory) => {
      const visual = this.createTerritoryVisual(territory);
      this.container.addChild(visual);
      
      // Render children
      territory.children.forEach(child => renderTerritory(child));
    };
    
    if (this.rootTerritory) {
      renderTerritory(this.rootTerritory);
    }
    
    worldContainer.addChild(this.container);
  }
  
  getBounds(): { minX: number; maxX: number; minY: number; maxY: number } {
    if (!this.rootTerritory) {
      // Return centered default bounds
      const screenWidth = window.innerWidth || 1600;
      const screenHeight = window.innerHeight || 900;
      return { 
        minX: -screenWidth / 2, 
        maxX: screenWidth / 2, 
        minY: -screenHeight / 2, 
        maxY: screenHeight / 2 
      };
    }
    
    // Add padding around the actual content
    const padding = 50;
    return {
      minX: this.rootTerritory.x - padding,
      maxX: this.rootTerritory.x + this.rootTerritory.width + padding,
      minY: this.rootTerritory.y - padding,
      maxY: this.rootTerritory.y + this.rootTerritory.height + padding
    };
  }
  
  getTerritoryAt(x: number, y: number): Territory | null {
    for (const [, territory] of this.territories) {
      if (
        x >= territory.x &&
        x <= territory.x + territory.width &&
        y >= territory.y &&
        y <= territory.y + territory.height
      ) {
        // Return the deepest territory at this position
        let deepest = territory;
        for (const child of territory.children) {
          const childResult = this.getTerritoryAtRecursive(child, x, y);
          if (childResult) deepest = childResult;
        }
        return deepest;
      }
    }
    return null;
  }
  
  private getTerritoryAtRecursive(territory: Territory, x: number, y: number): Territory | null {
    if (
      x >= territory.x &&
      x <= territory.x + territory.width &&
      y >= territory.y &&
      y <= territory.y + territory.height
    ) {
      let deepest = territory;
      for (const child of territory.children) {
        const childResult = this.getTerritoryAtRecursive(child, x, y);
        if (childResult) deepest = childResult;
      }
      return deepest;
    }
    return null;
  }
  
  highlightTerritory(territory: Territory): void {
    if (territory.visual) {
      territory.visual.tint = 0xFFFF00;
      territory.visual.alpha = 1.5;
    }
  }
  
  unhighlightTerritory(territory: Territory): void {
    if (territory.visual) {
      territory.visual.tint = 0xFFFFFF;
      territory.visual.alpha = 1;
    }
  }
  
  private generateId(): string {
    return Math.random().toString(36).substring(2, 9);
  }
  
  private lightenColor(color: number): number {
    const r = Math.min(255, ((color >> 16) & 0xFF) + 40);
    const g = Math.min(255, ((color >> 8) & 0xFF) + 40);
    const b = Math.min(255, (color & 0xFF) + 40);
    return (r << 16) | (g << 8) | b;
  }
}