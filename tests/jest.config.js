/** @type {import('jest').Config} */
module.exports = {
  rootDir: "..",
  testEnvironment: "node",
  roots: ["<rootDir>/tests"],
  testMatch: ["<rootDir>/tests/**/*.test.ts"],
  moduleFileExtensions: ["ts", "js", "json"],
  transform: {
    "^.+\\.tsx?$": [
      "ts-jest",
      {
        diagnostics: false,
        tsconfig: {
          target: "ES2020",
          module: "commonjs",
          moduleResolution: "node",
          esModuleInterop: true,
          allowJs: true,
          skipLibCheck: true,
          resolveJsonModule: true,
        },
      },
    ],
  },
  setupFiles: ["<rootDir>/tests/env.setup.js"],
  clearMocks: true,
  collectCoverageFrom: [
    "<rootDir>/dataObjects/**/*.ts",
    "<rootDir>/factories/**/*.ts",
    "<rootDir>/models/**/*.ts",
    "<rootDir>/services/**/*.ts",
    "<rootDir>/values/**/*.ts",
    "<rootDir>/routes/**/*.ts",
    "!<rootDir>/scripts/**/*.ts",
  ],
};
