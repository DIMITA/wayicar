import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  rootDir: '.',
  testRegex: '.*\\.e2e-spec\\.ts$',
  testTimeout: 120_000,
  forceExit: true,
  globalSetup: '<rootDir>/test/setup-env.ts',
};

export default config;
