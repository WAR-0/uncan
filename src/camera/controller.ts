import * as PIXI from 'pixi.js';

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  targetX?: number;
  targetY?: number;
  targetZoom?: number;
}

export class CameraController {
  private viewport: PIXI.Container;
  private app: PIXI.Application;
  
  // Camera state
  private state: CameraState = {
    x: 0,
    y: 0,
    zoom: 1
  };
  
  // Control settings
  private zoomSpeed = 0.1;
  private minZoom = 0.1;
  private maxZoom = 3;
  private panSpeed = 10;
  private smoothing = 0.15;
  
  // Interaction state
  private isDragging = false;
  private lastMousePos = { x: 0, y: 0 };
  private dragStart = { x: 0, y: 0 };
  private cameraStart = { x: 0, y: 0 };
  
  // Universe boundaries (will be set based on territories)
  private boundaries = {
    minX: -2000,
    maxX: 2000,
    minY: -2000,
    maxY: 2000
  };
  
  // Visual boundary indicator
  private boundaryVisual?: PIXI.Graphics;
  
  constructor(viewport: PIXI.Container, app: PIXI.Application) {
    this.viewport = viewport;
    this.app = app;
    
    this.setupEventListeners();
    this.createBoundaryVisual();
  }
  
  private setupEventListeners(): void {
    const canvas = this.app.canvas as HTMLCanvasElement;
    
    // Mouse wheel for zoom
    canvas.addEventListener('wheel', this.handleWheel.bind(this));
    
    // Mouse drag for pan
    canvas.addEventListener('mousedown', this.handleMouseDown.bind(this));
    canvas.addEventListener('mousemove', this.handleMouseMove.bind(this));
    canvas.addEventListener('mouseup', this.handleMouseUp.bind(this));
    canvas.addEventListener('mouseleave', this.handleMouseUp.bind(this));
    
    // Keyboard controls
    document.addEventListener('keydown', this.handleKeyDown.bind(this));
    document.addEventListener('keyup', this.handleKeyUp.bind(this));
    
    // Touch controls for mobile/trackpad
    canvas.addEventListener('touchstart', this.handleTouchStart.bind(this));
    canvas.addEventListener('touchmove', this.handleTouchMove.bind(this));
    canvas.addEventListener('touchend', this.handleTouchEnd.bind(this));
  }
  
  private handleWheel(e: WheelEvent): void {
    e.preventDefault();
    
    // Get mouse position relative to canvas
    const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    // Calculate zoom
    const delta = e.deltaY > 0 ? -this.zoomSpeed : this.zoomSpeed;
    const newZoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.state.zoom + delta));
    
    if (newZoom !== this.state.zoom) {
      // Calculate world position under mouse before zoom
      const worldX = (mouseX - this.app.screen.width / 2) / this.state.zoom + this.state.x;
      const worldY = (mouseY - this.app.screen.height / 2) / this.state.zoom + this.state.y;
      
      // Update zoom
      this.state.zoom = newZoom;
      
      // Adjust camera position to keep mouse position fixed
      this.state.x = worldX - (mouseX - this.app.screen.width / 2) / this.state.zoom;
      this.state.y = worldY - (mouseY - this.app.screen.height / 2) / this.state.zoom;
      
      this.clampToBoundaries();
      this.updateViewport();
    }
  }
  
  private handleMouseDown(e: MouseEvent): void {
    // Middle mouse or Space + Left mouse for pan
    if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
      e.preventDefault();
      this.isDragging = true;
      this.dragStart = { x: e.clientX, y: e.clientY };
      this.cameraStart = { x: this.state.x, y: this.state.y };
      (e.target as HTMLElement).style.cursor = 'grabbing';
    }
  }
  
  private handleMouseMove(e: MouseEvent): void {
    this.lastMousePos = { x: e.clientX, y: e.clientY };
    
    if (this.isDragging) {
      const dx = (e.clientX - this.dragStart.x) / this.state.zoom;
      const dy = (e.clientY - this.dragStart.y) / this.state.zoom;
      
      this.state.x = this.cameraStart.x - dx;
      this.state.y = this.cameraStart.y - dy;
      
      this.clampToBoundaries();
      this.updateViewport();
    }
  }
  
  private handleMouseUp(e: MouseEvent): void {
    if (this.isDragging) {
      this.isDragging = false;
      (e.target as HTMLElement).style.cursor = 'default';
    }
  }
  
  private handleKeyDown(e: KeyboardEvent): void {
    const moveAmount = this.panSpeed / this.state.zoom;
    
    switch(e.key) {
      case 'w':
      case 'W':
      case 'ArrowUp':
        this.state.y -= moveAmount;
        break;
      case 's':
      case 'S':
      case 'ArrowDown':
        this.state.y += moveAmount;
        break;
      case 'a':
      case 'A':
      case 'ArrowLeft':
        this.state.x -= moveAmount;
        break;
      case 'd':
      case 'D':
      case 'ArrowRight':
        this.state.x += moveAmount;
        break;
      case '=':
      case '+':
        this.zoomIn();
        break;
      case '-':
      case '_':
        this.zoomOut();
        break;
      case '0':
        this.resetCamera();
        break;
      case 'Home':
        this.centerOnPoint(0, 0);
        break;
    }
    
    this.clampToBoundaries();
    this.updateViewport();
  }
  
  private handleKeyUp(e: KeyboardEvent): void {
    // Could implement smooth movement here if needed
  }
  
  private handleTouchStart(e: TouchEvent): void {
    if (e.touches.length === 1) {
      this.isDragging = true;
      this.dragStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      this.cameraStart = { x: this.state.x, y: this.state.y };
    }
  }
  
  private handleTouchMove(e: TouchEvent): void {
    if (e.touches.length === 1 && this.isDragging) {
      e.preventDefault();
      const dx = (e.touches[0].clientX - this.dragStart.x) / this.state.zoom;
      const dy = (e.touches[0].clientY - this.dragStart.y) / this.state.zoom;
      
      this.state.x = this.cameraStart.x - dx;
      this.state.y = this.cameraStart.y - dy;
      
      this.clampToBoundaries();
      this.updateViewport();
    }
  }
  
  private handleTouchEnd(e: TouchEvent): void {
    this.isDragging = false;
  }
  
  private createBoundaryVisual(): void {
    this.boundaryVisual = new PIXI.Graphics();
    
    // Draw boundary rectangle
    this.boundaryVisual.rect(
      this.boundaries.minX,
      this.boundaries.minY,
      this.boundaries.maxX - this.boundaries.minX,
      this.boundaries.maxY - this.boundaries.minY
    );
    this.boundaryVisual.stroke({ width: 3, color: 0x444466, alpha: 0.5 });
    
    // Draw corner markers
    const markerSize = 20;
    const corners = [
      { x: this.boundaries.minX, y: this.boundaries.minY },
      { x: this.boundaries.maxX, y: this.boundaries.minY },
      { x: this.boundaries.maxX, y: this.boundaries.maxY },
      { x: this.boundaries.minX, y: this.boundaries.maxY }
    ];
    
    corners.forEach(corner => {
      this.boundaryVisual!.moveTo(corner.x, corner.y);
      this.boundaryVisual!.lineTo(corner.x + (corner.x > 0 ? -markerSize : markerSize), corner.y);
      this.boundaryVisual!.moveTo(corner.x, corner.y);
      this.boundaryVisual!.lineTo(corner.x, corner.y + (corner.y > 0 ? -markerSize : markerSize));
      this.boundaryVisual!.stroke({ width: 3, color: 0x6666FF, alpha: 0.8 });
    });
    
    // Add to viewport at the lowest layer
    this.viewport.addChildAt(this.boundaryVisual, 0);
  }
  
  public setBoundaries(minX: number, maxX: number, minY: number, maxY: number): void {
    this.boundaries = { minX, maxX, minY, maxY };
    
    // Recreate boundary visual
    if (this.boundaryVisual) {
      this.viewport.removeChild(this.boundaryVisual);
    }
    this.createBoundaryVisual();
    
    // Ensure camera is within boundaries
    this.clampToBoundaries();
    this.updateViewport();
  }
  
  public getBoundaries(): { minX: number; maxX: number; minY: number; maxY: number } {
    return { ...this.boundaries };
  }
  
  private clampToBoundaries(): void {
    // Calculate visible area
    const halfWidth = (this.app.screen.width / 2) / this.state.zoom;
    const halfHeight = (this.app.screen.height / 2) / this.state.zoom;
    
    // Clamp position to keep view within boundaries
    this.state.x = Math.max(
      this.boundaries.minX + halfWidth,
      Math.min(this.boundaries.maxX - halfWidth, this.state.x)
    );
    
    this.state.y = Math.max(
      this.boundaries.minY + halfHeight,
      Math.min(this.boundaries.maxY - halfHeight, this.state.y)
    );
  }
  
  private updateViewport(): void {
    // Apply zoom
    this.viewport.scale.set(this.state.zoom);
    
    // Apply position (centered on screen)
    this.viewport.position.set(
      this.app.screen.width / 2 - this.state.x * this.state.zoom,
      this.app.screen.height / 2 - this.state.y * this.state.zoom
    );
  }
  
  public update(deltaTime: number): void {
    // Smooth camera movement if we have targets
    if (this.state.targetX !== undefined && this.state.targetY !== undefined) {
      this.state.x += (this.state.targetX - this.state.x) * this.smoothing;
      this.state.y += (this.state.targetY - this.state.y) * this.smoothing;
      
      // Clear targets when close enough
      if (Math.abs(this.state.targetX - this.state.x) < 0.1 &&
          Math.abs(this.state.targetY - this.state.y) < 0.1) {
        this.state.targetX = undefined;
        this.state.targetY = undefined;
      }
    }
    
    if (this.state.targetZoom !== undefined) {
      this.state.zoom += (this.state.targetZoom - this.state.zoom) * this.smoothing;
      
      if (Math.abs(this.state.targetZoom - this.state.zoom) < 0.01) {
        this.state.targetZoom = undefined;
      }
    }
    
    this.updateViewport();
  }
  
  public zoomIn(): void {
    this.state.zoom = Math.min(this.maxZoom, this.state.zoom + this.zoomSpeed);
    this.updateViewport();
  }
  
  public zoomOut(): void {
    this.state.zoom = Math.max(this.minZoom, this.state.zoom - this.zoomSpeed);
    this.updateViewport();
  }
  
  public resetCamera(): void {
    this.state.targetX = 0;
    this.state.targetY = 0;
    this.state.targetZoom = 1;
  }
  
  public centerOnPoint(x: number, y: number, instant = false): void {
    if (instant) {
      this.state.x = x;
      this.state.y = y;
    } else {
      this.state.targetX = x;
      this.state.targetY = y;
    }
  }
  
  public fitToArea(x: number, y: number, width: number, height: number): void {
    // Calculate zoom to fit area
    const screenAspect = this.app.screen.width / this.app.screen.height;
    const areaAspect = width / height;
    
    let zoom: number;
    if (screenAspect > areaAspect) {
      zoom = this.app.screen.height / height;
    } else {
      zoom = this.app.screen.width / width;
    }
    
    // Apply some padding
    zoom *= 0.9;
    
    // Center on area
    this.centerOnPoint(x + width / 2, y + height / 2, true);
    this.state.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, zoom));
    this.updateViewport();
  }
  
  public screenToWorld(screenX: number, screenY: number): { x: number; y: number } {
    return {
      x: (screenX - this.app.screen.width / 2) / this.state.zoom + this.state.x,
      y: (screenY - this.app.screen.height / 2) / this.state.zoom + this.state.y
    };
  }
  
  public worldToScreen(worldX: number, worldY: number): { x: number; y: number } {
    return {
      x: (worldX - this.state.x) * this.state.zoom + this.app.screen.width / 2,
      y: (worldY - this.state.y) * this.state.zoom + this.app.screen.height / 2
    };
  }
  
  public getState(): CameraState {
    return { ...this.state };
  }
}