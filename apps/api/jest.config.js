/**
 * Integration tests only, for now. They run against a live API + seeded DB:
 *   npm run seed && npm run dev   (in another terminal)
 *   npm run test:tenancy
 */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  testMatch: ['<rootDir>/test/**/*.spec.ts'],
  testTimeout: 15000,
};
