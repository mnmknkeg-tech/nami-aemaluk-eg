/**
 * Jest في وضع projects:
 *  - root:      اختبارات الجذر التاريخية (test/) مع mapper الداشبورد على @/
 *  - storefront: اختبارات واجهة المتجر المنشورة مع mapper الخاص بها على @/
 *               (الجذر كان سيوجه '@/lib/site-cart' خطأً إلى الداشبورد).
 * الخيارات العالمية (التغطية + تجاهل مخرجات البناء) فوق القائمة — لا تُقبل داخل مشروع.
 */
const rootProject = {
  displayName: 'root',
  preset: 'ts-jest',
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/jest.setup.js'],
  roots: ['<rootDir>/test'],
  testMatch: ['**/__tests__/**/*.ts', '**/?(*.)+(spec|test).ts'],
  transform: {
    '^.+\\.ts$': 'ts-jest',
    '^.+\\.tsx$': 'ts-jest',
  },
  moduleNameMapper: {
    '^@ray-eg/shared/(.*)$': '<rootDir>/packages/shared/src/$1',
    // Marketplace lib helpers under test (security regression tests).
    '^@marketplace-lib/(.*)$': '<rootDir>/apps/marketplace-next/src/lib/$1',
    // Dashboard web alias mapping
    '^@/(.*)$': '<rootDir>/apps/dashboard-web/src/$1',
  },
  collectCoverageFrom: [
    'packages/shared/src/lib/**/*.ts',
    'packages/shared/src/hooks/**/*.ts',
    '!**/*.d.ts',
    '!**/*.spec.ts',
    '!**/*.test.ts',
  ],
  testTimeout: 30000,
};

const storefrontProject = {
  displayName: 'storefront',
  preset: 'ts-jest',
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/jest.setup.js'],
  roots: ['<rootDir>/apps/merchant-storefront'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  transform: {
    '^.+\\.(ts|tsx)$': [
      'ts-jest',
      {
        tsconfig: {
          esModuleInterop: true,
          jsx: 'react-jsx',
          target: 'ES2022',
          module: 'commonjs',
          moduleResolution: 'node',
          strict: false,
          allowJs: true,
          skipLibCheck: true,
          resolveJsonModule: true,
        },
      },
    ],
  },
  moduleNameMapper: {
    '^@ray-eg/shared/(.*)$': '<rootDir>/packages/shared/src/$1',
    // Storefront web alias mapping
    '^@/(.*)$': '<rootDir>/apps/merchant-storefront/src/$1',
  },
  testTimeout: 30000,
};

module.exports = {
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  modulePathIgnorePatterns: [
    '<rootDir>/apps/merchant-storefront/.next/',
    '<rootDir>/apps/dashboard-web/.next/',
  ],
  projects: [rootProject, storefrontProject],
};
