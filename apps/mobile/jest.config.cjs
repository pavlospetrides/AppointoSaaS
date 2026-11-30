module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/src/**/*.test.tsx'],
  moduleNameMapper: {
    '^@rantelio/(.*)$': '<rootDir>/../../packages/$1/src',
  },
};
