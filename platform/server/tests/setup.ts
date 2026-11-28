import { applyTestEnv } from './testEnv.js';

// Runs in each test worker before any app module (and so env.ts) is imported.
applyTestEnv();
