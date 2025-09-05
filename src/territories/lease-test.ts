import { PhysicsEngine } from '../physics/engine';
import { TerritoryMapper } from './mapper';

export class LeaseTestScenario {
  private physics: PhysicsEngine;
  private territories: TerritoryMapper;
  
  constructor(physics: PhysicsEngine, territories: TerritoryMapper) {
    this.physics = physics;
    this.territories = territories;
  }
  
  // Create a scenario where multiple agents compete for territories
  startCompetitionScenario(): void {
    const agents = Array.from(this.physics.agents.values());
    const fileTerritoriesArray = Array.from(this.territories.territories.values())
      .filter(t => t.type === 'file');
    
    if (agents.length < 3 || fileTerritoriesArray.length < 2) {
      console.warn('Not enough agents or territories for competition scenario');
      return;
    }
    
    console.log('Starting Lease Competition Scenario');
    console.log('========================');
    
    // Scenario 1: Two agents target the same territory
    setTimeout(() => {
      const territory1 = fileTerritoriesArray[0];
      const agent1 = agents[0];
      const agent2 = agents[1];
      
      console.log(`Scenario 1: Agents ${agent1.name} and ${agent2.name} targeting ${territory1.name}`);
      
      const centerX = territory1.x + territory1.width / 2;
      const centerY = territory1.y + territory1.height / 2;
      
      agent1.setTargetTerritory(territory1.path, { x: centerX, y: centerY });
      agent2.setTargetTerritory(territory1.path, { x: centerX, y: centerY });
    }, 1000);
    
    // Scenario 2: Agent tries to claim occupied territory
    setTimeout(() => {
      const territory2 = fileTerritoriesArray[1];
      const agent3 = agents[2];
      
      console.log(`Scenario 2: Agent ${agent3.name} targeting potentially occupied ${territory2.name}`);
      
      const centerX = territory2.x + territory2.width / 2;
      const centerY = territory2.y + territory2.height / 2;
      
      agent3.setTargetTerritory(territory2.path, { x: centerX, y: centerY });
    }, 3000);
    
    // Scenario 3: Multiple agents converge on high-value territory
    setTimeout(() => {
      if (agents.length >= 5 && fileTerritoriesArray.length >= 3) {
        const valuableTerritory = fileTerritoriesArray[2];
        
        console.log(`Scenario 3: Multiple agents converging on ${valuableTerritory.name}`);
        
        const centerX = valuableTerritory.x + valuableTerritory.width / 2;
        const centerY = valuableTerritory.y + valuableTerritory.height / 2;
        
        for (let i = 3; i < Math.min(6, agents.length); i++) {
          agents[i].setTargetTerritory(valuableTerritory.path, { 
            x: centerX + (Math.random() - 0.5) * 20, 
            y: centerY + (Math.random() - 0.5) * 20 
          });
        }
      }
    }, 5000);
    
    // Monitor lease statistics
    setInterval(() => {
      const stats = this.physics.leaseManager.getStats();
      console.log(`Lease Stats - Active: ${stats.activeLeases}, Conflicts: ${stats.conflicts}, Territories: ${stats.leasedTerritories}`);
    }, 2000);
  }
  
  // Create a patrol scenario where agents claim territories in sequence
  startPatrolScenario(): void {
    const agents = Array.from(this.physics.agents.values());
    const fileTerritoriesArray = Array.from(this.territories.territories.values())
      .filter(t => t.type === 'file');
    
    console.log('Starting Lease Patrol Scenario');
    console.log('========================');
    
    agents.forEach((agent, index) => {
      if (index < fileTerritoriesArray.length) {
        // Assign each agent to patrol different territories
        const territories = [
          fileTerritoriesArray[index % fileTerritoriesArray.length],
          fileTerritoriesArray[(index + 1) % fileTerritoriesArray.length],
          fileTerritoriesArray[(index + 2) % fileTerritoriesArray.length]
        ];
        
        let currentTarget = 0;
        
        const patrol = () => {
          const territory = territories[currentTarget];
          const centerX = territory.x + territory.width / 2;
          const centerY = territory.y + territory.height / 2;
          
          agent.setTargetTerritory(territory.path, { x: centerX, y: centerY });
          currentTarget = (currentTarget + 1) % territories.length;
          
          // Continue patrol
          setTimeout(patrol, 8000 + Math.random() * 4000);
        };
        
        // Start patrol with random delay
        setTimeout(patrol, index * 1000);
      }
    });
  }
}