#!/usr/bin/env node
/**
 * check-i18n-parity.mjs — Verify VI/EN i18n key parity for Xuân Tôi.
 *
 * Flattens both vi.json and en.json, then reports keys present in one
 * but missing in the other. Exits 1 if any mismatch found.
 *
 * Usage:
 *   node scripts/check-i18n-parity.mjs
 *   pnpm check:i18n
 */

import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const viPath = resolve(ROOT, 'apps/web/src/i18n/vi.json');
const enPath = resolve(ROOT, 'apps/web/src/i18n/en.json');

function flatKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (Array.isArray(v)) {
      keys.push(full, ...flatKeys(v, full));
    } else if (v !== null && typeof v === 'object') {
      keys.push(...flatKeys(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
}

const vi = JSON.parse(readFileSync(viPath, 'utf8'));
const en = JSON.parse(readFileSync(enPath, 'utf8'));

const viKeys = new Set(flatKeys(vi));
const enKeys = new Set(flatKeys(en));

const missingInEn = [...viKeys].filter((k) => !enKeys.has(k));
const missingInVi = [...enKeys].filter((k) => !viKeys.has(k));
const DIRECT_TRANSLATION = /(?<![\w.])(?:\$t|t)\(\s*(['"])([A-Za-z][\w.-]*)\1(?=\s*[,)]|\s*\?)/g;
const webSrc = resolve(ROOT, 'apps/web/src');
const missingReferences = [];
for (const area of ['views', 'components']) {
  const folder = resolve(webSrc, area);
  for (const path of readdirSync(folder, { recursive: true })) {
    if (!path.endsWith('.vue')) continue;
    const file = resolve(folder, path);
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(DIRECT_TRANSLATION)) {
      const key = match[2];
      if (viKeys.has(key) && enKeys.has(key)) continue;
      const line = source.slice(0, match.index).split('\n').length;
      missingReferences.push(`${relative(ROOT, file)}:${line} ${key}`);
    }
  }
}

console.log(`[i18n-parity] VI keys: ${viKeys.size} | EN keys: ${enKeys.size}`);

if (missingInEn.length === 0 && missingInVi.length === 0 && missingReferences.length === 0) {
  console.log('[i18n-parity] ✓ Both catalogs match and all direct Vue translation keys are defined.');
  process.exit(0);
}

if (missingInEn.length > 0) {
  console.error(`[i18n-parity] ✗ ${missingInEn.length} key(s) in VI but missing in EN:`);
  for (const k of missingInEn.slice(0, 20)) console.error(`  - ${k}`);
  if (missingInEn.length > 20) console.error(`  ... and ${missingInEn.length - 20} more`);
}

if (missingInVi.length > 0) {
  console.error(`[i18n-parity] ✗ ${missingInVi.length} key(s) in EN but missing in VI:`);
  for (const k of missingInVi.slice(0, 20)) console.error(`  - ${k}`);
  if (missingInVi.length > 20) console.error(`  ... and ${missingInVi.length - 20} more`);
}

if (missingReferences.length > 0) {
  console.error(`[i18n-parity] ${missingReferences.length} Vue references use missing translation keys:`);
  for (const reference of missingReferences) console.error(`  - ${reference}`);
}

process.exit(1);
