module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/src/**/*.test.tsx'],
  moduleNameMapper: {
    '^@rantelio/api-client/customer-react$': '<rootDir>/../../packages/api-client/src/customer-react.ts',
    '^@rantelio/(.*)$': '<rootDir>/../../packages/$1/src',
  },
};
