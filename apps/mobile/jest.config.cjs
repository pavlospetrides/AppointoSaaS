/* global __dirname */
const {prepareJestDependencies}=require('../../scripts/prepare-jest-dependencies.mjs');
module.exports = {
  preset: 'jest-expo',
  passWithNoTests: false,
  testMatch: ['**/src/**/*.test.tsx'],
  moduleNameMapper: {
    '^css-select$':prepareJestDependencies(__dirname),
    '^@rantelio/api-client/feedback$': '<rootDir>/../../packages/api-client/src/feedback.ts',
    '^@rantelio/api-client/feedback-react$': '<rootDir>/../../packages/api-client/src/feedback-react.tsx',
    '^@rantelio/api-client/customer-react$': '<rootDir>/../../packages/api-client/src/customer-react.ts',
    '^@rantelio/(.*)$': '<rootDir>/../../packages/$1/src',
  },
};
