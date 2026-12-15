// Shared helpers for maintainer tools.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DICT_FILE = path.join(ROOT, 'zh-cn', 'dict.json');
export const IGNORE_FILE = path.join(ROOT, 'i18n', 'ignore.json');
export const WORK = path.join(ROOT, '.work');

// Since 2.41 the server adds a cache key to script and stylesheet URLs.
// Keep the query on the request, never on the local filename.
export function bundleAssets(html) {
  const assets = new Map();
  for (const [, tag, attrs] of html.matchAll(/<(script|link)\b([^>]*)>/gi)) {
    const script = tag.toLowerCase() === 'script';
    const attr = script ? /\ssrc\s*=\s*["']([^"']+)["']/i : /\shref\s*=\s*["']([^"']+)["']/i;
    const url = attr.exec(attrs)?.[1];
    if (!url || !/^\/(?!\/)/.test(url) || url.includes('\\')) continue;
    const pathname = url.split(/[?#]/, 1)[0];
    if (!pathname.endsWith(script ? '.js' : '.css')) continue;
    const name = path.posix.basename(pathname);
    assets.set(name, url.split('#', 1)[0].replaceAll('&amp;', '&'));
  }
  for (const name of ['main.js', 'compiled_tailwind.css']) {
    if (!assets.has(name)) throw new Error('Missing Antigravity UI resource in HTML: ' + name);
  }
  return assets;
}

export const readJson = (f, dflt) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : dflt);
export const writeJson = (f, o) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(o, null, 2) + '\n');
};

export const norm = (s) => s.replace(/\s+/g, ' ').trim();

// Antigravity 2.41 uses Chrome-style message IDs. The DOM translator sees
// substitutions in display order, and rich text spans as separate nodes.
export function catalogStrings(message, slots = new Set()) {
  const plural = /^\{\w+,\s*plural,\s*(.*)\}$/s.exec(message);
  let variants = [message];
  if (plural) {
    const forms = /(?:=\d+|zero|one|two|few|many|other)\s*\{((?:[^{}]|\{\w+\})*)\}/g;
    variants = [...plural[1].matchAll(forms)].map((m) => m[1].replaceAll('#', '{COUNT}'));
    if (!variants.length || plural[1].replace(forms, '').trim()) throw new Error('Unsupported plural message: ' + message);
  }
  const strings = new Set();
  for (const value of variants) {
    const nodes = value.replace(/\$(\w+)\$/g, (raw, name) => /^(START|END)_/i.test(name) || slots.has(name) ? '\0' : raw);
    for (const part of nodes.split('\0')) {
      let n = 0;
      const text = norm(part.replace(/\$\w+\$|\{\w+\}/g, () => '{' + n++ + '}'));
      if (/[a-zA-Z]/.test(text)) strings.add(text);
    }
  }
  return strings;
}
export const placeholders = (s) => (s.match(/\{\d+\}/g) || []).sort().join(',');
export const isTemplate = (s) => /\{\d+\}/.test(s);

const sortObj = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));

export function loadDict() {
  const d = readJson(DICT_FILE, {});
  return { exact: d.exact || {}, templates: d.templates || {}, context: d.context || [] };
}

export function saveDict(d) {
  writeJson(DICT_FILE, { exact: sortObj(d.exact), templates: sortObj(d.templates), context: d.context });
}

export function loadIgnore() {
  return new Set(readJson(IGNORE_FILE, []));
}

export function saveIgnore(set) {
  writeJson(IGNORE_FILE, [...set].sort((a, b) => a.localeCompare(b)));
}

/** Every English key already handled (translated or intentionally ignored). */
export function knownKeys() {
  const d = loadDict();
  const set = new Set([...Object.keys(d.exact), ...Object.keys(d.templates), ...loadIgnore()]);
  for (const [en] of d.context) set.add(en);
  return set;
}

/** Problems with a translation pair, or [] when fine. */
export function validatePair(en, zh) {
  const errs = [];
  if (typeof zh !== 'string' || !zh.trim()) errs.push('empty translation');
  else if (placeholders(en) !== placeholders(zh)) errs.push(`placeholder mismatch: ${placeholders(en)} vs ${placeholders(zh)}`);
  return errs;
}
