import { existsSync, readFileSync } from 'node:fs';

const required = [
  'public/index.html',
  'public/404.html',
  'public/apps/recall/index.html',
  'public/apps/recall/app.js',
  'public/apps/recall/styles.css',
  'wrangler.jsonc',
];

const missing = required.filter((path) => !existsSync(path));
if (missing.length) {
  console.error(`Missing required files: ${missing.join(', ')}`);
  process.exit(1);
}

for (const path of required.filter((path) => path.endsWith('.html'))) {
  const html = readFileSync(path, 'utf8');
  if (!html.includes('<!doctype html>') && !html.includes('<!DOCTYPE html>')) {
    console.error(`${path} is missing a doctype`);
    process.exit(1);
  }
}

console.log(`check: ${required.length} required files present`);
