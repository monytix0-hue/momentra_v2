import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import { register } from 'node:module';

const require = createRequire(import.meta.url);
const dotenv = require('dotenv');

const DISPOSABLE = {
  PORT: '3010',
  BIZ_V1_RUNTIME_ENABLED: 'true',
  DATABASE_URL: 'postgresql://postgres:postgres@127.0.0.1:55432/momentra_nxt_b02',
  DATABASE_URL_DIRECT: 'postgresql://postgres:postgres@127.0.0.1:55432/momentra_nxt_b02',
  REDIS_URL: 'redis://127.0.0.1:56380/0',
  ALLOW_DEV_AUTH: 'true',
  MOMENTRA_ENV: 'local',
  NODE_ENV: 'development',
  CORS_ORIGINS: '*',
};

function applyDisposable() {
  Object.assign(process.env, DISPOSABLE);
}

const orig = dotenv.config.bind(dotenv);
dotenv.config = (opts) => {
  const result = orig(opts);
  applyDisposable();
  return result;
};
applyDisposable();

require('tsx/cjs/api').register();
await import(pathToFileURL(new URL('../src/index.ts', import.meta.url).pathname).href);
