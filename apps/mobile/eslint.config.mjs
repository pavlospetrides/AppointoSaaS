import { createRequire } from 'node:module';
import { defineConfig, globalIgnores } from 'eslint/config';

const require = createRequire(import.meta.url);
const expoConfig = require('eslint-config-expo/flat');

export default defineConfig([expoConfig, globalIgnores(['dist/**', '.expo/**'])]);
