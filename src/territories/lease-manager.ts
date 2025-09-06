import { Territory } from './mapper';
import { Agent } from '../agents/agent';
import * as PIXI from 'pixi.js';

export interface Lease {
  id: string;
  agentId: string;
  territoryPath: string;
  startTime: number;
  duration: number;
  priority: number;
  status: 'active' | 'pending' | 'expired' | 'contested';
}

export interface LeaseConflict {
  territoryPath: string;
  requestingAgents: string[];
  currentHolder?: string;
  resolution?: 'negotiating' | 'escalated' | 'resolved';
}

export interface LeaseVisual {
  boundary: PIXI.Graphics;
  pulseAnimation?: PIXI.Ticker;
  conflictIndicator?: PIXI.Graphics;
}

export class LeaseManager {
  private leases: Map<string, Lease> = new Map();
  private leasesByTerritory: Map<string, string> = new Map(); // territory path -> lease id
  private leasesByAgent: Map<string, Set<string>> = new Map(); // agent id -> set of lease ids
  private conflicts: Map<string, LeaseConflict> = new Map();
  private visuals: Map<string, LeaseVisual> = new Map();
  private container: PIXI.Container;

  constructor() {
    this.container = new PIXI.Container();
  }

  // Request a lease on a territory
  requestLease(agent: Agent, territory: Territory, duration: number = 5000): Lease | null {
    const existingLeaseId = this.leasesByTerritory.get(territory.path);
    
    // Check if territory is already leased
    if (existingLeaseId) {
      const existingLease = this.leases.get(existingLeaseId);
      if (existingLease && this.isLeaseActive(existingLease)) {
        // Territory is occupied, create conflict
        this.createConflict(agent.id, territory.path, existingLease.agentId);
        return null;
      }
    }

    // Create new lease
    const lease: Lease = {
      id: this.generateLeaseId(),
      agentId: agent.id,
      territoryPath: territory.path,
      startTime: Date.now(),
      duration,
      priority: this.calculatePriority(agent),
      status: 'active'
    };

    this.leases.set(lease.id, lease);
    this.leasesByTerritory.set(territory.path, lease.id);
    
    // Track agent's leases
    if (!this.leasesByAgent.has(agent.id)) {
      this.leasesByAgent.set(agent.id, new Set());
    }
    this.leasesByAgent.get(agent.id)!.add(lease.id);

    return lease;
  }

  // Release a lease
  releaseLease(leaseId: string): boolean {
    const lease = this.leases.get(leaseId);
    if (!lease) return false;

    // Clean up mappings
    this.leasesByTerritory.delete(lease.territoryPath);
    const agentLeases = this.leasesByAgent.get(lease.agentId);
    if (agentLeases) {
      agentLeases.delete(leaseId);
    }

    // Remove visual
    this.removeLeaseVisual(lease.territoryPath);

    // Mark as expired
    lease.status = 'expired';
    this.leases.delete(leaseId);

    // Check if there are pending requests for this territory
    this.resolvePendingRequests(lease.territoryPath);

    return true;
  }

  // Check if a lease is still active
  isLeaseActive(lease: Lease): boolean {
    if (lease.status !== 'active') return false;
    const elapsed = Date.now() - lease.startTime;
    return elapsed < lease.duration;
  }

  // Create a conflict when multiple agents want the same territory
  private createConflict(requestingAgentId: string, territoryPath: string, currentHolderId: string): void {
    let conflict = this.conflicts.get(territoryPath);
    
    if (!conflict) {
      conflict = {
        territoryPath,
        requestingAgents: [requestingAgentId],
        currentHolder: currentHolderId,
        resolution: 'negotiating'
      };
      this.conflicts.set(territoryPath, conflict);
    } else {
      if (!conflict.requestingAgents.includes(requestingAgentId)) {
        conflict.requestingAgents.push(requestingAgentId);
      }
    }

    // Trigger negotiation
    this.startNegotiation(conflict);
  }

  // Start negotiation process for a conflict
  private startNegotiation(conflict: LeaseConflict): void {
    // Simple priority-based negotiation for now
    // In a full implementation, this would involve agent communication
    
    const currentLeaseId = this.leasesByTerritory.get(conflict.territoryPath);
    if (!currentLeaseId) return;

    const currentLease = this.leases.get(currentLeaseId);
    if (!currentLease) return;

    // Check if current lease is expiring soon
    const timeRemaining = currentLease.duration - (Date.now() - currentLease.startTime);
    if (timeRemaining < 1000) {
      // Lease is about to expire, queue the highest priority requester
      conflict.resolution = 'resolved';
      return;
    }

    // Mark lease as contested
    currentLease.status = 'contested';
  }

  // Resolve pending requests after a lease is released
  private resolvePendingRequests(territoryPath: string): void {
    const conflict = this.conflicts.get(territoryPath);
    if (!conflict || conflict.requestingAgents.length === 0) return;

    // Award to first requester (could be priority-based)
    const nextAgentId = conflict.requestingAgents.shift();
    if (nextAgentId) {
      // In a full implementation, would grant lease to next agent
      console.log(`Territory ${territoryPath} now available for agent ${nextAgentId}`);
    }

    if (conflict.requestingAgents.length === 0) {
      this.conflicts.delete(territoryPath);
    }
  }

  // Calculate priority based on agent role
  private calculatePriority(agent: Agent): number {
    const rolePriorities = {
      'coordinator': 100,
      'guardian': 90,
      'builder': 70,
      'reviewer': 60,
      'explorer': 50
    };
    return rolePriorities[agent.role] || 50;
  }

  // Create visual representation of a lease
  createLeaseVisual(territory: Territory, lease: Lease, agentColor: number): LeaseVisual {
    const boundary = new PIXI.Graphics();
    
    // Draw animated boundary
    this.drawLeaseBoundary(boundary, territory, agentColor, lease.status === 'contested');
    
    // Position at territory location
    boundary.position.set(territory.x, territory.y);
    
    const visual: LeaseVisual = {
      boundary
    };

    // Add conflict indicator if contested
    if (lease.status === 'contested') {
      const conflictIndicator = this.createConflictIndicator(territory);
      visual.conflictIndicator = conflictIndicator;
      boundary.addChild(conflictIndicator);
    }

    this.visuals.set(territory.path, visual);
    this.container.addChild(boundary);
    
    return visual;
  }

  // Draw the lease boundary with animation
  private drawLeaseBoundary(
    graphics: PIXI.Graphics, 
    territory: Territory, 
    color: number,
    isContested: boolean
  ): void {
    graphics.clear();
    
    const lineWidth = isContested ? 3 : 2;
    const alpha = isContested ? 0.8 : 0.6;
    
    // Animated dashed line effect
    const dashLength = 10;
    const gapLength = 5;
    const totalLength = (territory.width + territory.height) * 2;
    const dashCount = Math.floor(totalLength / (dashLength + gapLength));
    
    // Draw dashed border
    for (let i = 0; i < dashCount; i++) {
      const offset = i * (dashLength + gapLength);
      
      // Top edge
      if (offset < territory.width) {
        graphics.moveTo(offset, 0);
        graphics.lineTo(Math.min(offset + dashLength, territory.width), 0);
      }
      
      // Right edge
      const rightStart = offset - territory.width;
      if (rightStart >= 0 && rightStart < territory.height) {
        graphics.moveTo(territory.width, rightStart);
        graphics.lineTo(territory.width, Math.min(rightStart + dashLength, territory.height));
      }
      
      // Bottom edge
      const bottomStart = offset - territory.width - territory.height;
      if (bottomStart >= 0 && bottomStart < territory.width) {
        graphics.moveTo(territory.width - bottomStart, territory.height);
        graphics.lineTo(Math.max(territory.width - bottomStart - dashLength, 0), territory.height);
      }
      
      // Left edge
      const leftStart = offset - territory.width * 2 - territory.height;
      if (leftStart >= 0 && leftStart < territory.height) {
        graphics.moveTo(0, territory.height - leftStart);
        graphics.lineTo(0, Math.max(territory.height - leftStart - dashLength, 0));
      }
    }
    
    graphics.stroke({ width: lineWidth, color, alpha });
    
    // Add inner glow
    graphics.rect(2, 2, territory.width - 4, territory.height - 4);
    graphics.fill({ color, alpha: 0.1 });
    
    // Add corner indicators
    const cornerSize = 8;
    graphics.rect(0, 0, cornerSize, cornerSize);
    graphics.fill({ color, alpha: 0.3 });
    
    graphics.rect(territory.width - cornerSize, 0, cornerSize, cornerSize);
    graphics.fill({ color, alpha: 0.3 });
    
    graphics.rect(0, territory.height - cornerSize, cornerSize, cornerSize);
    graphics.fill({ color, alpha: 0.3 });
    
    graphics.rect(territory.width - cornerSize, territory.height - cornerSize, cornerSize, cornerSize);
    graphics.fill({ color, alpha: 0.3 });
  }

  // Create conflict indicator animation
  private createConflictIndicator(territory: Territory): PIXI.Graphics {
    const indicator = new PIXI.Graphics();
    
    // Warning triangle
    const size = 20;
    const x = territory.width / 2;
    const y = territory.height / 2;
    
    indicator.moveTo(x, y - size);
    indicator.lineTo(x - size * 0.866, y + size * 0.5);
    indicator.lineTo(x + size * 0.866, y + size * 0.5);
    indicator.closePath();
    
    indicator.fill({ color: 0xFFAA00, alpha: 0.8 });
    indicator.stroke({ width: 2, color: 0xFF6600, alpha: 1 });
    
    // Exclamation mark
    indicator.rect(x - 2, y - 8, 4, 10);
    indicator.fill({ color: 0xFFFFFF });
    
    indicator.circle(x, y + 6, 2);
    indicator.fill({ color: 0xFFFFFF });
    
    return indicator;
  }

  // Update lease visuals (for animations)
  updateVisuals(_deltaTime: number): void {
    this.leases.forEach((lease, leaseId) => {
      if (!this.isLeaseActive(lease)) {
        this.releaseLease(leaseId);
        return;
      }

      const visual = this.visuals.get(lease.territoryPath);
      if (visual && visual.boundary) {
        // Pulse animation for contested leases
        if (lease.status === 'contested') {
          const pulse = Math.sin(Date.now() * 0.005) * 0.2 + 0.8;
          visual.boundary.alpha = pulse;
        }

        // Fade out expiring leases
        const timeRemaining = lease.duration - (Date.now() - lease.startTime);
        if (timeRemaining < 1000) {
          visual.boundary.alpha = timeRemaining / 1000;
        }
      }
    });
  }

  // Remove lease visual
  private removeLeaseVisual(territoryPath: string): void {
    const visual = this.visuals.get(territoryPath);
    if (visual) {
      this.container.removeChild(visual.boundary);
      if (visual.conflictIndicator) {
        visual.boundary.removeChild(visual.conflictIndicator);
      }
      this.visuals.delete(territoryPath);
    }
  }

  // Get all active leases for an agent
  getAgentLeases(agentId: string): Lease[] {
    const leaseIds = this.leasesByAgent.get(agentId);
    if (!leaseIds) return [];
    
    const leases: Lease[] = [];
    leaseIds.forEach(leaseId => {
      const lease = this.leases.get(leaseId);
      if (lease && this.isLeaseActive(lease)) {
        leases.push(lease);
      }
    });
    
    return leases;
  }

  // Check if a territory is available
  isTerritoryAvailable(territoryPath: string): boolean {
    const leaseId = this.leasesByTerritory.get(territoryPath);
    if (!leaseId) return true;
    
    const lease = this.leases.get(leaseId);
    return !lease || !this.isLeaseActive(lease);
  }

  // Get container for rendering
  getContainer(): PIXI.Container {
    return this.container;
  }

  // Generate unique lease ID
  private generateLeaseId(): string {
    return `lease_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Get statistics
  getStats(): {
    activeLeases: number;
    conflicts: number;
    leasedTerritories: number;
  } {
    let activeLeases = 0;
    this.leases.forEach(lease => {
      if (this.isLeaseActive(lease)) activeLeases++;
    });

    return {
      activeLeases,
      conflicts: this.conflicts.size,
      leasedTerritories: this.leasesByTerritory.size
    };
  }
}