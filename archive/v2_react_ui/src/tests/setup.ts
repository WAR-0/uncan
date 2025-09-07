import '@testing-library/jest-dom';
import 'vitest/globals';
import { vi } from 'vitest';

// Mock Tauri API
vi.mock('@tauri-apps/api', () => ({
  invoke: vi.fn(),
  event: {
    listen: vi.fn(),
    emit: vi.fn(),
    once: vi.fn(),
  },
  tauri: {
    invoke: vi.fn(),
  },
}));

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// Setup global test utilities
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

// Setup performance.now() for deterministic tests
let mockTime = 0;
global.performance = {
  ...global.performance,
  now: vi.fn(() => mockTime++),
};

// Reset mocks between tests
beforeEach(() => {
  mockTime = 0;
  vi.clearAllMocks();
});