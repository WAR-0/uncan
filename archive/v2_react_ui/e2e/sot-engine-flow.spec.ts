import { test, expect, Page } from '@playwright/test';

// Helper to wait for engine events
async function waitForEngineEvent(page: Page, eventType: string, timeout = 5000) {
  return page.evaluate((evt) => {
    return new Promise((resolve) => {
      const handler = (event: CustomEvent) => {
        if (event.detail?.event === evt) {
          window.removeEventListener('swarm-event', handler);
          resolve(event.detail);
        }
      };
      window.addEventListener('swarm-event', handler);
      setTimeout(() => {
        window.removeEventListener('swarm-event', handler);
        resolve(null);
      }, timeout);
    });
  }, eventType);
}

test.describe('SoT Engine Flow Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Wait for app to initialize
    await page.waitForSelector('[data-testid="swarm-visualization"]', { timeout: 10000 });
  });

  test('T1: UI → Engine → Deliver → LLM flow', async ({ page }) => {
    // Step 1: User types message in DirectorChat
    const chatInput = page.locator('[data-testid="director-chat-input"]');
    await chatInput.fill('Hello Alice, please analyze the logs');
    
    // Step 2: Submit triggers SwarmRelay.queueCommunication
    await chatInput.press('Enter');
    
    // Step 3: Verify agent_intent event emitted
    const intentEvent = await waitForEngineEvent(page, 'agent_intent');
    expect(intentEvent).toBeTruthy();
    expect(intentEvent.data.from).toBe('director');
    expect(intentEvent.data.to).toBe('alice');
    expect(intentEvent.data.intent_type).toBe('command');
    
    // Step 4: Verify chase_started event
    const chaseEvent = await waitForEngineEvent(page, 'chase_started');
    expect(chaseEvent).toBeTruthy();
    expect(chaseEvent.data.chaser).toBe('director');
    expect(chaseEvent.data.target).toBe('alice');
    
    // Step 5: Verify proximity_tx_start event
    const proximityEvent = await waitForEngineEvent(page, 'proximity_tx_start');
    expect(proximityEvent).toBeTruthy();
    expect(proximityEvent.data.from).toBe('director');
    expect(proximityEvent.data.to).toBe('alice');
    
    // Step 6: Verify message_delivered event
    const deliveredEvent = await waitForEngineEvent(page, 'message_delivered');
    expect(deliveredEvent).toBeTruthy();
    expect(deliveredEvent.data.from).toBe('director');
    expect(deliveredEvent.data.to).toBe('alice');
    
    // Step 7: Verify LLM response appears in Live Discussion
    await page.waitForSelector('[data-testid="live-discussion-message"]', {
      state: 'visible',
      timeout: 10000,
    });
    
    const messages = await page.locator('[data-testid="live-discussion-message"]').all();
    expect(messages.length).toBeGreaterThan(0);
    
    // Verify message content
    const lastMessage = messages[messages.length - 1];
    const messageText = await lastMessage.textContent();
    expect(messageText).toContain('alice');
  });

  test('T2: Broadcast expansion in UI', async ({ page }) => {
    // Step 1: Type broadcast command
    const chatInput = page.locator('[data-testid="director-chat-input"]');
    await chatInput.fill('/all Team meeting in 5 minutes');
    await chatInput.press('Enter');
    
    // Step 2: Verify UI expands broadcast to individual messages
    const agents = ['alice', 'bob', 'charlie', 'dana'];
    for (const agent of agents) {
      const intentEvent = await waitForEngineEvent(page, 'agent_intent');
      expect(intentEvent).toBeTruthy();
      expect(intentEvent.data.to).toBe(agent);
      expect(intentEvent.data.intent_type).toBe('broadcast');
    }
    
    // Step 3: Verify all chases start
    const chaseEvents = [];
    for (let i = 0; i < agents.length; i++) {
      const chaseEvent = await waitForEngineEvent(page, 'chase_started');
      chaseEvents.push(chaseEvent);
    }
    expect(chaseEvents).toHaveLength(agents.length);
  });

  test('T3: Agent POV filtering', async ({ page }) => {
    // Step 1: Send messages to different agents
    const chatInput = page.locator('[data-testid="director-chat-input"]');
    
    await chatInput.fill('Alice, report status');
    await chatInput.press('Enter');
    await page.waitForTimeout(500);
    
    await chatInput.fill('Bob, check systems');
    await chatInput.press('Enter');
    await page.waitForTimeout(500);
    
    // Step 2: Switch to Alice POV
    await page.click('[data-testid="agent-pov-selector"]');
    await page.click('[data-testid="agent-pov-alice"]');
    
    // Step 3: Verify only Alice's messages visible
    const visibleMessages = await page.locator('[data-testid="live-discussion-message"]:visible').all();
    for (const message of visibleMessages) {
      const text = await message.textContent();
      expect(text?.toLowerCase()).toMatch(/alice|director/);
      expect(text?.toLowerCase()).not.toContain('bob');
    }
    
    // Step 4: Switch to All Activity
    await page.click('[data-testid="view-all-activity"]');
    
    // Step 5: Verify all messages visible
    const allMessages = await page.locator('[data-testid="live-discussion-message"]').all();
    const messageTexts = await Promise.all(allMessages.map(m => m.textContent()));
    
    const hasAliceMessage = messageTexts.some(t => t?.includes('Alice'));
    const hasBobMessage = messageTexts.some(t => t?.includes('Bob'));
    
    expect(hasAliceMessage).toBe(true);
    expect(hasBobMessage).toBe(true);
  });
});

test.describe('Chase Behavior Tests', () => {
  test('C1: Chase intercept prediction', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="swarm-visualization"]');
    
    // Enable intercept prediction
    await page.evaluate(() => {
      window.swarmEngine?.updateChaseConfig({
        intercept_prediction: true,
        base_speed: 100,
      });
    });
    
    // Send message to moving target
    const chatInput = page.locator('[data-testid="director-chat-input"]');
    await chatInput.fill('Alice, urgent task');
    await chatInput.press('Enter');
    
    // Verify chase uses prediction
    const chaseEvent = await waitForEngineEvent(page, 'chase_started');
    expect(chaseEvent).toBeTruthy();
    
    // Check that target position is predicted (not current)
    const agentPosition = await page.evaluate(() => {
      return window.swarmEngine?.getAgentPosition('alice');
    });
    
    expect(chaseEvent.data.target_position).not.toEqual(agentPosition);
  });

  test('C2: Chase deceleration near target', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="swarm-visualization"]');
    
    // Configure deceleration
    await page.evaluate(() => {
      window.swarmEngine?.updateChaseConfig({
        deceleration_distance: 50,
        proximity_threshold: 10,
      });
    });
    
    // Start a chase
    const chatInput = page.locator('[data-testid="director-chat-input"]');
    await chatInput.fill('Bob, come here');
    await chatInput.press('Enter');
    
    // Monitor chase progress
    let previousDistance = Infinity;
    let decelerating = false;
    
    for (let i = 0; i < 10; i++) {
      await page.waitForTimeout(100);
      
      const chaseState = await page.evaluate(() => {
        return window.swarmEngine?.getActiveChases()?.[0];
      });
      
      if (chaseState) {
        const distance = chaseState.distance;
        const velocity = chaseState.velocity;
        
        if (distance < 50 && distance < previousDistance) {
          // Should be decelerating
          expect(velocity).toBeLessThan(chaseState.base_speed);
          decelerating = true;
        }
        
        previousDistance = distance;
      }
    }
    
    expect(decelerating).toBe(true);
  });
});

test.describe('Chaos Injection Tests', () => {
  test('C3: Message drop chaos', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="swarm-visualization"]');
    
    // Enable chaos with 50% drop rate
    await page.evaluate(() => {
      window.swarmEngine?.enableChaos({
        drop_rate: 0.5,
        duplicate_rate: 0,
        delay_ms: { min: 0, max: 0 },
        corruption_rate: 0,
        enabled: true,
      });
    });
    
    // Send 10 messages
    const chatInput = page.locator('[data-testid="director-chat-input"]');
    const sentMessages = [];
    
    for (let i = 0; i < 10; i++) {
      const msg = `Test message ${i}`;
      sentMessages.push(msg);
      await chatInput.fill(msg);
      await chatInput.press('Enter');
      await page.waitForTimeout(100);
    }
    
    // Wait for processing
    await page.waitForTimeout(2000);
    
    // Count delivered messages
    const deliveredCount = await page.evaluate(() => {
      return window.swarmEngine?.getMetrics()?.messages_delivered || 0;
    });
    
    // With 50% drop rate, expect 3-7 messages delivered (allowing variance)
    expect(deliveredCount).toBeGreaterThanOrEqual(3);
    expect(deliveredCount).toBeLessThanOrEqual(7);
  });

  test('C4: Message duplication chaos', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="swarm-visualization"]');
    
    // Enable chaos with duplication
    await page.evaluate(() => {
      window.swarmEngine?.enableChaos({
        drop_rate: 0,
        duplicate_rate: 0.3,
        delay_ms: { min: 0, max: 0 },
        corruption_rate: 0,
        enabled: true,
      });
    });
    
    // Send a unique message
    const chatInput = page.locator('[data-testid="director-chat-input"]');
    const uniqueMsg = `Unique-${Date.now()}`;
    await chatInput.fill(uniqueMsg);
    await chatInput.press('Enter');
    
    // Wait for processing
    await page.waitForTimeout(1000);
    
    // Check for duplicates in Live Discussion
    const messages = await page.locator('[data-testid="live-discussion-message"]').all();
    const messageTexts = await Promise.all(messages.map(m => m.textContent()));
    
    const matchingMessages = messageTexts.filter(t => t?.includes(uniqueMsg));
    
    // With 30% duplicate rate, might see 1-2 copies
    expect(matchingMessages.length).toBeGreaterThanOrEqual(1);
    expect(matchingMessages.length).toBeLessThanOrEqual(2);
  });

  test('C5: Message delay chaos', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="swarm-visualization"]');
    
    // Enable chaos with delays
    await page.evaluate(() => {
      window.swarmEngine?.enableChaos({
        drop_rate: 0,
        duplicate_rate: 0,
        delay_ms: { min: 500, max: 1500 },
        corruption_rate: 0,
        enabled: true,
      });
    });
    
    // Send message and measure delivery time
    const chatInput = page.locator('[data-testid="director-chat-input"]');
    const startTime = Date.now();
    
    await chatInput.fill('Delayed message test');
    await chatInput.press('Enter');
    
    // Wait for delivery
    const deliveredEvent = await waitForEngineEvent(page, 'message_delivered', 3000);
    const deliveryTime = Date.now() - startTime;
    
    expect(deliveredEvent).toBeTruthy();
    expect(deliveryTime).toBeGreaterThanOrEqual(500);
    expect(deliveryTime).toBeLessThanOrEqual(2000);
  });
});