import { test, expect, Page } from '@playwright/test';

interface ReplayFrame {
  tick: number;
  timestamp: number;
  state_hash: string;
  events: Array<{ type: string; data: any }>;
  rng_seed?: number;
}

interface SwarmState {
  agents: Array<{
    id: string;
    position: { x: number; y: number };
    velocity: { x: number; y: number };
    status: string;
  }>;
  active_chases: Array<{
    chaser: string;
    target: string;
    progress: number;
  }>;
  message_queue: Array<{
    id: string;
    priority: number;
    queued_at: number;
  }>;
}

// Helper to capture a replay frame
async function captureReplayFrame(page: Page, tick: number): Promise<ReplayFrame> {
  return await page.evaluate((t) => {
    const engine = (window as any).swarmEngine;
    if (!engine) throw new Error('SwarmEngine not available');

    const state = engine.getState();
    const events = engine.getEventsSinceLastFrame();
    
    // Simple hash of state for determinism checking
    const stateString = JSON.stringify(state, Object.keys(state).sort());
    let hash = 0;
    for (let i = 0; i < stateString.length; i++) {
      const char = stateString.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    return {
      tick: t,
      timestamp: performance.now(),
      state_hash: hash.toString(16),
      events,
      rng_seed: engine.getCurrentSeed?.(),
    };
  }, tick);
}

// Helper to replay scenario with same seed
async function replayScenario(page: Page, seed: number, commands: string[]): Promise<ReplayFrame[]> {
  // Reset engine with deterministic seed
  await page.evaluate((s) => {
    const engine = (window as any).swarmEngine;
    if (engine) {
      engine.reset();
      engine.setSeed(s);
    }
  }, seed);

  const frames: ReplayFrame[] = [];
  
  for (let i = 0; i < commands.length; i++) {
    const command = commands[i];
    
    // Execute command
    const chatInput = page.locator('[data-testid="director-chat-input"]');
    await chatInput.fill(command);
    await chatInput.press('Enter');
    
    // Wait for processing
    await page.waitForTimeout(100);
    
    // Capture frame
    const frame = await captureReplayFrame(page, i);
    frames.push(frame);
  }

  return frames;
}

test.describe('Deterministic Replay Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="swarm-visualization"]', { timeout: 10000 });
    
    // Enable deterministic mode
    await page.evaluate(() => {
      const engine = (window as any).swarmEngine;
      if (engine) {
        engine.enableDeterministicMode(true);
      }
    });
  });

  test('C3: Same seed produces identical replay', async ({ page }) => {
    const seed = 12345;
    const commands = [
      'Alice, check system status',
      'Bob, analyze the logs',
      '/all Team meeting in 5 minutes',
    ];

    // Run scenario twice with same seed
    const replay1 = await replayScenario(page, seed, commands);
    const replay2 = await replayScenario(page, seed, commands);

    // Should have same number of frames
    expect(replay1.length).toBe(replay2.length);

    // Each frame should be identical
    for (let i = 0; i < replay1.length; i++) {
      const frame1 = replay1[i];
      const frame2 = replay2[i];

      expect(frame1.tick).toBe(frame2.tick);
      expect(frame1.state_hash).toBe(frame2.state_hash);
      expect(frame1.events.length).toBe(frame2.events.length);
      
      // Compare events
      for (let j = 0; j < frame1.events.length; j++) {
        expect(frame1.events[j].type).toBe(frame2.events[j].type);
        expect(JSON.stringify(frame1.events[j].data)).toBe(
          JSON.stringify(frame2.events[j].data)
        );
      }
    }
  });

  test('Different seeds produce different replays', async ({ page }) => {
    const commands = ['Alice, urgent task'];
    
    const replay1 = await replayScenario(page, 11111, commands);
    const replay2 = await replayScenario(page, 22222, commands);

    // Should have same structure but different outcomes
    expect(replay1.length).toBe(replay2.length);
    
    // At least one frame should be different
    let foundDifference = false;
    for (let i = 0; i < replay1.length; i++) {
      if (replay1[i].state_hash !== replay2[i].state_hash) {
        foundDifference = true;
        break;
      }
    }
    
    expect(foundDifference).toBe(true);
  });

  test('Replay can be saved and loaded', async ({ page }) => {
    const seed = 54321;
    const commands = [
      'Bob, start the process',
      'Charlie, monitor the output',
    ];

    // Record original replay
    const originalReplay = await replayScenario(page, seed, commands);

    // Export replay data
    const replayData = await page.evaluate(() => {
      const engine = (window as any).swarmEngine;
      return engine?.exportReplay();
    });

    expect(replayData).toBeTruthy();
    expect(replayData).toHaveProperty('seed');
    expect(replayData).toHaveProperty('frames');

    // Reset and load replay
    await page.evaluate((data) => {
      const engine = (window as any).swarmEngine;
      if (engine) {
        engine.reset();
        engine.loadReplay(data);
      }
    }, replayData);

    // Verify state matches
    const loadedState = await page.evaluate(() => {
      const engine = (window as any).swarmEngine;
      return engine?.getState();
    });

    const originalFinalFrame = originalReplay[originalReplay.length - 1];
    const loadedStateHash = await page.evaluate((state) => {
      const stateString = JSON.stringify(state, Object.keys(state).sort());
      let hash = 0;
      for (let i = 0; i < stateString.length; i++) {
        const char = stateString.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
      }
      return hash.toString(16);
    }, loadedState);

    expect(loadedStateHash).toBe(originalFinalFrame.state_hash);
  });

  test('Replay maintains chase physics consistency', async ({ page }) => {
    const seed = 98765;
    
    // Configure consistent physics
    await page.evaluate(() => {
      const engine = (window as any).swarmEngine;
      if (engine) {
        engine.updateChaseConfig({
          base_speed: 100,
          deceleration_distance: 50,
          proximity_threshold: 10,
          intercept_prediction: true,
        });
      }
    });

    const commands = ['Alice, come to position (200, 300)'];
    const replay = await replayScenario(page, seed, commands);

    // Verify physics properties maintained throughout replay
    for (const frame of replay) {
      for (const event of frame.events) {
        if (event.type === 'chase_started') {
          const { start_position, target_position } = event.data;
          
          // Distance should be positive
          const distance = Math.sqrt(
            (target_position.x - start_position.x) ** 2 +
            (target_position.y - start_position.y) ** 2
          );
          expect(distance).toBeGreaterThan(0);
        }
        
        if (event.type === 'proximity_tx_start') {
          const { distance } = event.data;
          
          // Should be within proximity threshold
          expect(distance).toBeLessThanOrEqual(10);
        }
        
        if (event.type === 'message_delivered') {
          const { delivery_time } = event.data;
          
          // Delivery time should be reasonable
          expect(delivery_time).toBeGreaterThan(0);
          expect(delivery_time).toBeLessThan(10000); // 10 seconds max
        }
      }
    }
  });

  test('Replay with chaos injection is deterministic', async ({ page }) => {
    const seed = 13579;
    
    // Enable deterministic chaos
    await page.evaluate(() => {
      const engine = (window as any).swarmEngine;
      if (engine) {
        engine.enableChaos({
          drop_rate: 0.2,
          duplicate_rate: 0.1,
          delay_ms: { min: 100, max: 500 },
          corruption_rate: 0.05,
          enabled: true,
        });
      }
    });

    const commands = [
      'Alice, urgent message 1',
      'Bob, urgent message 2',
      'Charlie, urgent message 3',
    ];

    // Run twice with same seed
    const replay1 = await replayScenario(page, seed, commands);
    const replay2 = await replayScenario(page, seed, commands);

    // Chaos should be deterministic with same seed
    expect(replay1.length).toBe(replay2.length);
    
    for (let i = 0; i < replay1.length; i++) {
      expect(replay1[i].state_hash).toBe(replay2[i].state_hash);
    }
  });

  test('Complex multi-agent scenario replay', async ({ page }) => {
    const seed = 24680;
    
    const commands = [
      '/all Everyone gather at coordinates (100, 100)',
      'Alice, you lead the discussion',
      'Bob, take notes of everything',
      'Charlie, monitor system metrics',
      'Dana, prepare the report',
    ];

    // Record complex scenario
    const replay = await replayScenario(page, seed, commands);
    
    // Verify we captured significant activity
    let totalEvents = 0;
    let uniqueEventTypes = new Set();
    
    for (const frame of replay) {
      totalEvents += frame.events.length;
      frame.events.forEach(event => uniqueEventTypes.add(event.type));
    }
    
    // Should have meaningful activity
    expect(totalEvents).toBeGreaterThan(10);
    expect(uniqueEventTypes.size).toBeGreaterThan(3);
    
    // Should include key event types
    expect(Array.from(uniqueEventTypes)).toContain('agent_intent');
    expect(Array.from(uniqueEventTypes)).toContain('chase_started');
    
    // Re-run for consistency
    const replayVerification = await replayScenario(page, seed, commands);
    
    // Should produce identical results
    expect(replay.length).toBe(replayVerification.length);
    for (let i = 0; i < replay.length; i++) {
      expect(replay[i].state_hash).toBe(replayVerification[i].state_hash);
    }
  });

  test('Performance benchmark replay consistency', async ({ page }) => {
    const seed = 11223;
    
    // Large batch of messages for performance testing
    const commands = Array.from({ length: 20 }, (_, i) => 
      `Agent${i % 4 + 1}, process task ${i}`
    );

    const startTime = Date.now();
    const replay = await replayScenario(page, seed, commands);
    const duration = Date.now() - startTime;

    // Should complete in reasonable time
    expect(duration).toBeLessThan(30000); // 30 seconds max
    
    // Should have processed all commands
    expect(replay.length).toBe(commands.length);
    
    // Verify no frame took too long (incremental timestamps)
    for (let i = 1; i < replay.length; i++) {
      const frameDelta = replay[i].timestamp - replay[i-1].timestamp;
      expect(frameDelta).toBeLessThan(5000); // 5 seconds per frame max
    }
  });
});