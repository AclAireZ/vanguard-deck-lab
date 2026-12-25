// Browser and stand-in servers for the tests. Once per computer: npm install, then npx playwright install chromium.
// PW=<path to playwright/index.mjs> uses a copy installed somewhere else (as CI does).
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
export const { chromium } = await import(process.env.PW ? pathToFileURL(path.resolve(process.env.PW)).href : 'playwright');
export const SRV = name => fileURLToPath(new URL('./srv/' + name, import.meta.url));   // file path of a script in test/srv
