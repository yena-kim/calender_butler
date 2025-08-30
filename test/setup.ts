import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Chrome APIs 모킹
global.chrome = {
  runtime: {
    sendMessage: vi.fn(),
    onMessage: {
      addListener: vi.fn(),
    },
  },
  storage: {
    sync: {
      get: vi.fn(),
      set: vi.fn(),
    },
    local: {
      get: vi.fn(),
      set: vi.fn(),
    },
  },
  identity: {
    getAuthToken: vi.fn(),
  },
} as any; 