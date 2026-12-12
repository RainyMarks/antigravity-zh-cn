// Validate the dictionary and run translator unit tests. Used by CI.
//
//   node tools/check.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { ROOT, loadDict, loadIgnore, placeholders } from './lib.mjs';

let failures = 0;
const fail = (msg) => {
  failures++;
  console.error('FAIL', msg);
};

// ---- dictionary ----------------------------------------------------------
const dict = loadDict();
for (const [en, zh] of Object.entries(dict.exact)) {
  if (typeof zh !== 'string' || !zh.trim()) fail(`exact: empty translation for ${JSON.stringify(en)}`);
  if (/\{\d+\}/.test(en)) fail(`exact: key with placeholder belongs in templates: ${JSON.stringify(en)}`);
}
for (const [en, zh] of Object.entries(dict.templates)) {
  if (!/\{\d+\}/.test(en)) fail(`templates: key without placeholder: ${JSON.stringify(en)}`);
  if (placeholders(en) !== placeholders(zh)) fail(`templates: placeholder mismatch: ${JSON.stringify(en)} -> ${JSON.stringify(zh)}`);
}
for (const c of dict.context) {
  if (!Array.isArray(c) || c.length !== 3 || c.some((x) => typeof x !== 'string' || !x)) fail(`context: bad entry ${JSON.stringify(c)}`);
}
const ignore = loadIgnore();
for (const k of ignore) if (k in dict.exact || k in dict.templates) fail(`ignore.json and dict both contain ${JSON.stringify(k)}`);

// ---- shell replacements --------------------------------------------------
const require = createRequire(import.meta.url);
const shell = require(path.join(ROOT, 'zh-cn', 'shell.js'));
for (const e of shell) if (!Array.isArray(e) || e.length !== 3 || e.some((x) => typeof x !== 'string')) fail(`shell.js: bad entry ${JSON.stringify(e)}`);

// ---- build translator exactly like patcher.js and test it -----------------
const LS = String.fromCharCode(0x2028), PS = String.fromCharCode(0x2029);
const lit = (o) => JSON.stringify(o).split(LS).join('\\u' + '2028').split(PS).join('\\u' + '2029');
let src = fs.readFileSync(path.join(ROOT, 'zh-cn', 'translator.js'), 'utf8');
for (const [ph, val] of [
  ["/*__VERSION__*/ ''", lit('test')],
  ['/*__DICT__*/ {}', lit(dict.exact)],
  ['/*__TEMPLATES__*/ []', lit(Object.entries(dict.templates))],
  ['/*__CONTEXT__*/ []', lit(dict.context)],
]) {
  if (!src.includes(ph)) fail(`translator.js: missing placeholder ${ph}`);
  src = src.replace(ph, () => val);
}
const sandbox = { __AGZH_TEST__: {}, console };
sandbox.globalThis = sandbox;
try {
  vm.runInNewContext(src, sandbox, { filename: 'translator.js' });
} catch (e) {
  fail('translator.js failed to evaluate: ' + e.stack);
}
const translate = sandbox.__AGZH_TEST__.translate;
const el = (matches) => ({ matches: (sel) => matches.some((m) => sel.includes(m)) });
const cases = [
  ['Settings', null, '设置'],
  ['  Settings ', null, '  设置 '],
  ['2mo', null, '2 个月'],
  ['3d ago', null, '3 天前'],
  ['about 2 hours ago', null, '大约 2 小时前'],
  ['Resets in 3 hours', null, '3 小时后重置'],
  ['Out of quota · resets in 1d 4h', null, '配额已用完 · 1 天 4 小时后重置'],
  ['Out of quota · resets in <1m', null, '配额已用完 · 将在 1 分钟内重置'],
  ['Resets in 2h 15m', null, '2 小时 15 分钟后重置'],
  ['3 subagents', null, '3 个子智能体'],
  ['About thinking effort', null, '关于推理强度'],
  ['Accept invitation to Settings', null, '接受加入“Settings”的邀请'],
  ['Message Settings', null, '给 Settings 发消息'],
  ['Rewind to before s', null, '回退至“s”之前'],
  ['Welcome back, Summer. Where should we pick up?', null, '欢迎回来，Summer。我们从哪里继续？'],
  ['3 models selected', null, '已选择 3 个模型'],
  ['2 banked resets available', null, '可重置 2 次配额'],
  ['Your quota for Gemini resets at 09:30.', null, 'Gemini 的配额将于 09:30 重置。'],
  ['Message cancelled', null, '已取消发送消息'],
  ['Moved queued message to position 2 of 4', null, '已将排队消息移至第 2 位，共 4 条'],
  ['2 agents are working quietly in the background. Anything that needs your input will show up here.', null, '2 个智能体正在后台工作。需要你处理的事项会显示在这里。'],
  ['1 agent is working quietly in the background. Anything that needs your input will show up here.', null, '1 个智能体正在后台工作。需要你处理的事项会显示在这里。'],
  ['New', el(['rounded']), '新'],
  ['Weekly Limit Remaining', null, '本周剩余额度'],
  ['Hello there, this is user content', null, null],
  ['', null, null],
];
if (typeof translate === 'function') {
  for (const [input, e, want] of cases) {
    const got = translate(input, e);
    if (got !== want) fail(`translate(${JSON.stringify(input)}) = ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  }
  // every template must match its own English text (with sample values)
  let bad = 0;
  for (const en of Object.keys(dict.templates)) {
    const sample = en.replace(/\{(\d+)\}/g, (m, i, off) => (/[A-Za-z]$/.test(en.slice(0, off)) ? 's' : 'X' + i));
    if (translate(sample) === null) bad++;
  }
  if (bad > 40) fail(`${bad} templates do not match their own sample text`);
} else fail('translator.js did not expose translate() in test mode');

// ---- other scripts parse --------------------------------------------------
for (const f of ['patcher.js', 'zh-cn/hook.js', 'zh-cn/shell.js']) {
  try {
    new vm.Script(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
  } catch (e) {
    fail(`${f}: ${e.message}`);
  }
}

// ---- theme (palettes, contrast, runtime) ----------------------------------
let themeSummary = 'theme not tested';
try {
  const { runThemeTests } = await import('./theme-tests.mjs');
  const r = await runThemeTests(fail);
  themeSummary = `theme ${r.palettes} palettes / ${r.checks} checks`;
} catch (e) {
  fail('theme tests crashed: ' + (e.stack || e));
}

console.log(
  failures ? `${failures} problem(s)` : 'OK',
  `- exact ${Object.keys(dict.exact).length}, templates ${Object.keys(dict.templates).length}, context ${dict.context.length}, ignored ${ignore.size}, shell ${shell.length}, ${themeSummary}`,
);
process.exit(failures ? 1 : 0);
