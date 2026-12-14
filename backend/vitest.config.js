import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { setupFiles: ['./tests/setup.js'], pool: 'forks', poolOptions: { forks: { singleFork: false } }, testTimeout: 20000, hookTimeout: 30000, fileParallelism: true } });
