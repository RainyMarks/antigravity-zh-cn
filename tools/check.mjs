// Validate the dictionary and run translator unit tests. Used by CI.
//
//   node tools/check.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { ROOT, bundleAssets, catalogStrings, loadDict, loadIgnore, placeholders } from './lib.mjs';

let failures = 0;
const fail = (msg) => {
  failures++;
  console.error('FAIL', msg);
};

// ---- UI resource URLs ----------------------------------------------------
const assets = bundleAssets('<script src="/main.js?v=42"></script><link href="/compiled_tailwind.css?v=12">' +
  '<script src="/prism_bundle.js"></script><link href="https://example.org/other.css">');
if (assets.size !== 3 || assets.get('main.js') !== '/main.js?v=42' || assets.get('compiled_tailwind.css') !== '/compiled_tailwind.css?v=12' ||
    assets.get('prism_bundle.js') !== '/prism_bundle.js') fail('UI assets must retain query strings only on fetch URLs');

const plural = catalogStrings('{COUNT, plural, =0 {No changes} =1 {# change in {FILE}} other {# changes in {FILE}}}');
if ([...plural].join('|') !== 'No changes|{0} change in {1}|{0} changes in {1}') fail('Catalog plural forms or slots lost');
const rich = catalogStrings('Open $TITLE$ in $START_LINK$$APP_NAME$ settings$END_LINK$');
if ([...rich].join('|') !== 'Open {0} in|{0} settings') fail('Catalog link fragments must number each text node separately');
const slot = catalogStrings('Commit $COUNT$ changes to $BRANCH$', new Set(['BRANCH']));
if ([...slot].join('|') !== 'Commit {0} changes to') fail('Catalog slots should split adjacent React nodes');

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

const interpolations = (s) => (s.match(/\$\{[^{}]+\}/g) || []).sort().join('\n');
for (const [file, before, after] of shell) {
  if (interpolations(before) !== interpolations(after)) fail('shell.js: changed dynamic values in ' + file + ': ' + before);
}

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
  ['Refresh plan and quota', null, '刷新套餐和配额'],
  ['Open image 2 of 5, Settings, 3 more', null, '打开第 2 张图片，共 5 张，Settings，另有 3 张'],
  ['Are you sure you want to delete the project Settings?', null, '确定要删除项目“Settings”吗？'],
  ['Searched web for "Settings"', null, '已在网上搜索“Settings”'],
  ['Yes, allow Downloads in this conversation', null, '是，在此对话中允许 Downloads'],
  ['1,250 projects', null, '1,250 个项目'],
  ['3 images', null, '3 张图片'],
  ['2 accounts', null, '2 个账户'],
  ['2 on', null, '已启用 2 项'],
  ['3 tools enabled', null, '已启用 3 个工具'],
  ['Example project', null, null],
  ['Unknown account', null, null],
  ['Gemini Flash Lite', null, null],
  ['3 apps', null, '3 个应用'],
  ['Example app', null, null],
  ['2 cookies', null, '2 个 Cookie'],
  ['Session cookie', null, null],
  ['3 removed', null, '已移除 3 个'],
  ['Branch removed', null, null],
  ['2 auto-updated', null, '已自动更新 2 个'],
  ['Plugin auto-updated', null, null],
  ['Conversation: Settings', null, '对话：Settings'],
  ['Settings (archived)', null, 'Settings（已归档）'],
  ['Searched github.com for "Settings"', null, '已在 github.com 搜索“Settings”'],
  ['Using computer · Thinking (12s)…', null, '正在使用计算机 · 正在思考（12 秒）…'],
  ['Imported 3 cookies for example.com from Chrome Default.', null, '已从 Chrome Default 为 example.com 导入 3 个 Cookie。'],
  ['Model unavailable, retrying in 3s (attempt 2/5)', null, '模型不可用，将在 3 秒后重试（第 2/5 次）'],
  ['Message pending. 2 messages pending. Sends after the current step.', null, '有 2 条消息待发送，将在当前步骤结束后发出。'],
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
