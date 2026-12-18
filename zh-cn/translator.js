// Antigravity 简体中文界面翻译器（由汉化补丁注入到 preload.js 末尾）。
//
// 运行在 preload 的隔离环境（isolated world）里，通过 MutationObserver 监听 DOM：
//   * 文本节点：去掉首尾空白后与词典「整段精确匹配」才替换，避免误翻用户内容；
//   * 标签、提示、输入框占位和辅助功能属性；
//   * 跳过代码块、编辑器、终端、Markdown 渲染区（智能体回复正文）等区域。
// 此外还翻译原生右键菜单、系统通知，以及页面里的 confirm/alert 对话框。
/* eslint-disable */
(function () {
  'use strict';
  if (globalThis.__agZhCnLoaded) return;
  globalThis.__agZhCnLoaded = true;

  const PATCH_VERSION = /*__VERSION__*/ '';
  const DICT = /*__DICT__*/ {};
  const TEMPLATES = /*__TEMPLATES__*/ [];
  // 同一英文在不同位置含义不同时使用：[英文, 父元素 CSS 选择器, 译文]，优先于 DICT。
  const CONTEXT = /*__CONTEXT__*/ [];

  const UNIT = { s: '秒', m: '分钟', h: '小时', d: '天', w: '周', mo: '个月', y: '年' };
  const DF_UNIT = { second: '秒', minute: '分钟', hour: '小时', day: '天', week: '周', month: '个月', year: '年' };
  const dfPhrase = (q, n, u) => {
    const num = n === 'a' || n === 'an' ? '1' : n;
    const unit = DF_UNIT[u.replace(/s$/, '')] || u;
    const pre = { about: '大约 ', over: '超过 ', almost: '将近 ', 'less than': '不到 ' }[q || ''] || '';
    return pre + num + ' ' + unit;
  };
  const DF = '(?:(about|over|almost|less than) )?(\\d+|an?) (seconds?|minutes?|hours?|days?|weeks?|months?|years?)';

  // 动态文本的手写规则（优先于模板）。
  const PATTERNS = [
    [/^(\d+)d (\d+)h$/, (_, d, h) => d + ' 天 ' + h + ' 小时'],
    [/^(\d+)h (\d+)m$/, (_, h, m) => h + ' 小时 ' + m + ' 分钟'],
    [/^<1m$/, () => '不到 1 分钟'],
    [/^(\d+)(s|m|h|d|w|mo|y)$/, (_, n, u) => n + ' ' + UNIT[u]],
    [/^(\d+)(s|m|h|d|w|mo|y) ago$/, (_, n, u) => n + ' ' + UNIT[u] + '前'],
    [/^(\d+)(s|m|h|d|w|mo|y) left$/, (_, n, u) => '剩余 ' + n + ' ' + UNIT[u]],
    [new RegExp('^' + DF + ' ago$'), (_, q, n, u) => dfPhrase(q, n, u) + '前'],
    [new RegExp('^in ' + DF + '$'), (_, q, n, u) => dfPhrase(q, n, u) + '后'],
    [new RegExp('^' + DF + '$'), (_, q, n, u) => dfPhrase(q, n, u)],
    [/^less than a minute( ago)?$/, (_, a) => '不到 1 分钟' + (a ? '前' : '')],
    [/^(\d+) (second|minute|hour|day|week|month|year)s? ago$/i, (_, n, u) => n + ' ' + DF_UNIT[u.toLowerCase()] + '前'],
    [/^(\d+(?:\.\d+)?)\s?(sec|secs|min|mins|hr|hrs)$/, (_, n, u) => n + ' ' + ({ sec: '秒', secs: '秒', min: '分钟', mins: '分钟', hr: '小时', hrs: '小时' })[u]],
    [/^(\d+) files?$/, (_, n) => n + ' 个文件'],
    [/^(\d+) (?:more|others?)$/, (_, n) => '另外 ' + n + ' 个'],
    [/^\+(\d+) more$/, (_, n) => '+' + n + ' 个'],
    [/^Step (\d+)$/, (_, n) => '第 ' + n + ' 步'],
    [/^(\d+) steps?$/, (_, n) => n + ' 个步骤'],
    [/^(\d+) agents? running$/, (_, n) => n + ' 个智能体正在运行'],
    [/^(\d+) subagents?$/, (_, n) => n + ' 个子智能体'],
    [/^(\d+) tasks?$/, (_, n) => n + ' 个任务'],
    [/^(\d+) messages?$/, (_, n) => n + ' 条消息'],
    [/^(\d+) models? selected$/, (_, n) => '已选择 ' + n + ' 个模型'],
    [/^(\d+) on$/, (_, n) => '已启用 ' + n + ' 项'],
    [/^(\d+) of (\d+)$/, (_, n, total) => '第 ' + n + ' 项，共 ' + total + ' 项'],
    [/^at (\d{1,2}:\d{2}(?: [AP]M)?)$/, (_, time) => '于 ' + time],
    [/^(\d+) conversations?$/, (_, n) => n + ' 个对话'],
    [/^(\d+) results?$/, (_, n) => n + ' 个结果'],
    [/^(\d+) comments?$/, (_, n) => n + ' 条评论'],
    [/^(\d+) tools?$/, (_, n) => n + ' 个工具'],
    [/^(\d+) items?$/, (_, n) => n + ' 项'],
    [/^(\d+) selected$/, (_, n) => '已选择 ' + n + ' 项'],
    [/^(\d+) lines?$/, (_, n) => n + ' 行'],
    [/^(\d+) changes?$/, (_, n) => n + ' 处更改'],
  ];

  // ---------------------------------------------------------------------------
  // 词典与模板
  // ---------------------------------------------------------------------------
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  const dict = new Map();
  for (const k in DICT) {
    const v = DICT[k];
    if (typeof v === 'string' && v && v !== k) dict.set(norm(k), v);
  }

  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tpls = [];
  // 用户输入、项目名、标签页名等要逐字保留，即使恰好是词典里的英文。
  const literalArgs = new Set([
    'Accept invitation to {0}', 'Decline invitation to {0}', '{0}, review project invitations',
    'Rewind to before {0}', 'Reorder: {0}', 'Cancel sending message: {0}', 'Send now: {0}',
    'Edit: {0}', 'Delete: {0}', 'Message {0}', 'Topic: {0}', 'Mute {0}', 'Unmute {0}',
    'Project: {0}', 'Model: {0}', 'Thinking effort for {0}', 'Checked out in {0}',
    'Welcome back, {0}. Where should we pick up?', "Good to see you, {0}. What's next?",
    'Hey {0}, what should we build today?', 'Hey {0}!', 'Delete side question: {0}', 'Edit side question title: {0}',
    'Your quota for {0} resets at {1}.', 'Your quota for {0} resets on {1}.',
    'Your quota for {0} will reset on {1}. Switch to another available model to continue.',
    'Select model, current: {0}', 'Switch to {0}', 'Change {0} model, currently {1}',
    'Change {0} model, currently {1}. {2}', 'Agent: {0}. Change it in the model menu.',
    'Authenticated as {0}', 'Invited by {0}', 'Joined {0}', 'Declined invite to {0}',
    'Are you sure you want to delete {0}?', 'Are you sure you want to delete {0}? This action cannot be undone.',
    'Are you sure you want to delete the project {0}?', 'Are you sure you want to delete the workspace {0}?',
    'Searched images for "{0}"', 'Searching images for "{0}"', 'Searched web for "{0}"', 'Searching web for "{0}"',
    'Clicked element "{0}"', 'Clicking element "{0}"', 'Resolved "{0}"', 'Snoozed "{0}"',
    'Hook will only trigger if the tool name matches {0} or {1}.', 'Hook will only trigger if the tool name matches {0}.',
    'Hook will only trigger if the tool name starts with {0}.', 'Agent can run {0} at ref {1}',
    'MCP server {0} requires authentication: sign in to "{1}" in the Accounts section of plugin "{2}"',
    'Commit {0} file change to {1}', 'Commit {0} file changes to {1}', 'Uploading {0}...',
    'Project {0} already exists for this combination of folders. Would you like to continue using it or make a new one?',
    'Project {0} already exists for this folder. Would you like to continue using it or make a new one?',
    'Successfully imported project: {0} from AI Studio', 'This project was created for the {0} automation.',
    'Suggested plugin: {0}', 'Managed by plugin {0}', 'Plugins environment: {0}', 'Plugins environment: {0} (Offline)',
    '{0} (archived)', '{0}, completed', '{0}, live', '{0} connected to this computer.',
    "{0} can't be controlled by Computer Use. Browser Use is disabled by your organization's administrator.",
    "{0} can't be controlled by Computer Use. Browser Use isn't available to handle web pages right now.",
    "{0} can't be controlled by Computer Use. Set up Browser Use in Browser Settings to handle web pages.",
    'Added {0}, but it failed to start', 'Added with update in {0}', 'Adds {0}', 'Adds {0} · Removes {1}',
    'Also saved in {0}', "Always allow '{0}'",
    "Always isn't offered for {0}: it runs as a standalone executable without an app bundle.",
    'An MCP server with this URL is already configured: {0}.', 'Confirm action in {0}', 'Conversation: {0}',
    "Couldn't import cookies for {0}. Try again.", 'Delete in {0}', 'Deleted {0}', 'Dismiss {0}',
    'Failed to update {0}', 'Foreground action in {0}', 'Include {0} in bundle', 'New version {0}',
    'Open {0} automation details', 'Purchase in {0}', 'Removed with update in {0}', 'Removes {0}',
    'Retry updating {0}', 'Review setup for {0}', 'Searched {0} for "{1}"', 'Searching {0} for "{1}"',
    'Send in {0}', 'Setup required to finish updating {0}', 'Share in {0}', 'Signed by {0}',
    'Unpair {0} ({1})', 'Update {0}', 'Updated {0} to {1}', 'Updated {0}; paused to review changes',
    'Updated in {0}', 'Updated with {0}', 'Updating {0}',
    'Imported {0} cookie for {1} from Chrome {2}.', 'Imported {0} cookies for {1} from Chrome {2}.',
    'Imported {0} cookie for {1} from Chrome {2}. No cookies found for {3} in Chrome.',
    'Imported {0} cookies for {1} from Chrome {2}. No cookies found for {3} in Chrome.',
    'Imported {0} cookie for {1} from Chrome.', 'Imported {0} cookies for {1} from Chrome.',
    'Imported {0} cookie for {1} from Chrome. No cookies found for {2} in Chrome.',
    'Imported {0} cookies for {1} from Chrome. No cookies found for {2} in Chrome.',
    "Imported {0} cookie for 1 site; couldn't import {1}.", "Imported {0} cookies for 1 site; couldn't import {1}.",
    'Imported {0} cookie from Chrome {1} and reloaded {2}.', 'Imported {0} cookies from Chrome {1} and reloaded {2}.',
    'Imported {0} cookie from Chrome {1}.', 'Imported {0} cookies from Chrome {1}.',
    'Imported {0} cookie from Chrome and reloaded {1}.', 'Imported {0} cookies from Chrome and reloaded {1}.',
    "Updated {0} site; couldn't import {1}.", "Updated {0} sites; couldn't import {1}.",
    'Updated {0} site. No cookies found for {1} in Chrome.', 'Updated {0} sites. No cookies found for {1} in Chrome.',
    'Your network blocked voice dictation. Ask your admin to allow HTTP/2 to {0} and exempt it from TLS inspection.',
    'Your network blocked voice dictation. Ask your admin to allow HTTP/2 to {0}.',
    'Your network blocked voice dictation. Ask your admin to exempt {0} from TLS inspection.',
    "Your network's proxy blocked voice dictation. Ask your admin to allow connections to {0}.",
  ]);
  // 短计数模板要区分 “3 projects” 和未翻译的标题 “Example project”。
  const countLabel = /^\{0\} (?:accounts?|apps?|attachments?|auto-updated|comments?|[Cc]onflicts?|cookies?|images?|invites?|items?|messages?|plugins?\.?|projects?|questions?|references?|removed|results?|tools?|users?|tokens?)(?:\{1\})?$/;
  for (const [en, zh] of TEMPLATES) {
    if (!zh || zh === en) continue;
    const parts = norm(en).split(/(\{\d+\})/);
    let re = '^';
    let lit = '';
    const order = [];
    const suffixes = new Set();
    parts.forEach((p, i) => {
      const m = /^\{(\d+)\}$/.exec(p);
      if (m) {
        // 紧跟在字母后的占位符一般是英文复数后缀 "s"，允许为空。
        const glued = i > 0 && /[A-Za-z]$/.test(parts[i - 1]);
        if (glued) suffixes.add(order.length);
        if (i === 1 && countLabel.test(en)) re += '([0-9]+(?:[,.][0-9]+)*[KMB]?)';
        else re += glued ? '(.*?)' : '(.+?)';
        order.push(+m[1]);
      } else {
        re += escapeRe(p);
        if (p.length > lit.length) lit = p;
      }
    });
    if (lit.replace(/[^A-Za-z]/g, '').length < 3) continue;
    try {
      const specificity = en.replace(/\{\d+\}/g, '').length;
      const literal = literalArgs.has(en) || en.startsWith('Yes, ') || /^Open (?:image|video) \{0\} of /.test(en);
      tpls.push({ re: new RegExp(re + '$', 's'), lit, order, zh, suffixes, literal, specificity });
    } catch (e) {}
  }
  // 比较全部固定文字，让包含更多限定词的模板优先。最长片段仅用于快速排除。
  tpls.sort((a, b) => b.specificity - a.specificity || a.order.length - b.order.length || b.lit.length - a.lit.length);

  const miss = new Set();
  function translateCore(t) {
    const hit = dict.get(t);
    if (hit !== undefined) return hit;
    if (miss.has(t)) return null;
    let out = null;
    if (t.length <= 400 && /[A-Za-z]/.test(t)) {
      for (const [re, rep] of PATTERNS) {
        if (re.test(t)) {
          out = t.replace(re, rep);
          break;
        }
      }
      if (out === null) {
        for (const tp of tpls) {
          if (!t.includes(tp.lit)) continue;
          const m = tp.re.exec(t);
          if (!m) continue;
          out = tp.zh.replace(/\{(\d+)\}/g, (all, i) => {
            const k = tp.order.indexOf(+i);
            if (k < 0) return all;
            const v = m[k + 1];
            if (tp.literal) return v;
            if (tp.suffixes.has(k) && /^(?:s|es| is|s are)$/.test(v)) return '';
            const nv = norm(v);
            return nv.length < t.length ? translateCore(nv) ?? v : v;
          });
          break;
        }
      }
    }
    if (out === null) {
      if (miss.size > 20000) miss.clear();
      miss.add(t);
    }
    return out;
  }

  const ctx = new Map();
  for (const [en, sel, zh] of CONTEXT) {
    if (!ctx.has(en)) ctx.set(en, []);
    ctx.get(en).push([sel, zh]);
  }

  // 未翻译文本收集器（仅保存在内存中，供维护者通过 DevTools 协议读取，不会上传）。
  const missing = new Set();
  const looksEnglish = (t) => t.length <= 300 && /[A-Za-z]{2}/.test(t) && !/[㐀-鿿]/.test(t);
  function noteMissing(t) {
    if (missing.size < 5000 && looksEnglish(t)) missing.add(t);
  }

  // 保留原文首尾空白。返回 null 表示无需修改。el 为文本所在元素（用于上下文规则）。
  function translate(s, el) {
    if (!s || s.length > 2000) return null;
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    let core = m[2];
    if (!core || !/[A-Za-z]/.test(core)) return null;
    if (core.includes('  ') || /[\n\t]/.test(core)) core = norm(core);
    let zh = null;
    const rules = el && ctx.get(core);
    if (rules) {
      for (const [sel, v] of rules) {
        try {
          if (el.matches(sel)) {
            zh = v;
            break;
          }
        } catch (e) {}
      }
    }
    if (zh === null) zh = translateCore(core);
    if (zh === null) {
      noteMissing(core);
      return null;
    }
    return m[1] + zh + m[3];
  }

  // ---------------------------------------------------------------------------
  // DOM
  // ---------------------------------------------------------------------------
  const USER_CONTENT = [
    '[data-testid="user-message-content"]', '[data-testid="file-title-name"]',
    '[data-testid="project-header-name"]', '[data-testid="project-header-machine"]',
    '[data-testid="sidebar-agent-hover-card-title"]',
    '[data-cascade-id][data-testid^="conversation-row-"] .truncate.text-left',
    '[data-testid="webview-download-filename"]', '[data-testid="vcs-commit-message"]',
    '.markdown-body', '.md-divider-spacing', '.monaco-editor', '.cm-editor', '.xterm',
    '.notranslate', '[translate="no"]',
  ].join(',');
  const SKIP_TEXT = [
    'pre', 'code', 'kbd', 'samp', 'textarea', 'script', 'style', 'noscript', 'svg', 'math', 'webview', 'iframe',
    '[contenteditable=""]', '[contenteditable="true"]', '[contenteditable="plaintext-only"]', '[data-lexical-editor]',
    USER_CONTENT, '.katex', '.font-mono', '.google-symbols',
  ].join(',');
  const SKIP_ATTR = USER_CONTENT + ',pre,code,kbd,samp';
  const ATTRS = ['title', 'placeholder', 'aria-label', 'aria-description', 'aria-placeholder', 'data-tooltip-content', 'data-tooltip'];
  const ATTR_SEL = ATTRS.map((a) => '[' + a + ']').join(',');
  const NAME_ATTRS = ['data-project-name', 'data-project-label', 'data-model-label', 'data-worktree-name'];
  const NAME_SELECTOR = NAME_ATTRS.map((a) => '[' + a + ']').join(',');

  function isName(el, value) {
    const owner = el.closest(NAME_SELECTOR);
    return owner && NAME_ATTRS.some((a) => owner.getAttribute(a) === value.trim());
  }

  const done = new WeakMap(); // 节点 -> 我们最后写入的值，避免重复处理

  function doText(node) {
    const v = node.nodeValue;
    if (done.get(node) === v) return;
    const p = node.parentElement;
    if (!p || !/[a-z]/i.test(v) || p.closest(SKIP_TEXT) || isName(p, v)) return;
    const zh = translate(v, p);
    if (zh !== null && zh !== v) {
      done.set(node, zh);
      node.nodeValue = zh;
    }
  }

  function doAttrs(el) {
    let skip;
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (!v) continue;
      if (skip === undefined) skip = !!el.closest(SKIP_ATTR);
      if (skip) return;
      if (isName(el, v)) continue;
      const zh = translate(v, el);
      if (zh !== null && zh !== v) el.setAttribute(a, zh);
    }
  }

  const textFilter = {
    acceptNode(n) {
      if (n.nodeType === 1) {
        return n.matches(SKIP_TEXT) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  };

  function doTree(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) {
      if (root.hasAttributes()) doAttrs(root);
      if (root.closest(SKIP_TEXT)) {
        // 仍然翻译跳过区域内控件的属性（如输入框占位符），但不碰文本。
        if (root.querySelectorAll) for (const el of root.querySelectorAll(ATTR_SEL)) doAttrs(el);
        return;
      }
    }
    if (root.querySelectorAll) for (const el of root.querySelectorAll(ATTR_SEL)) doAttrs(el);
    const doc = root.ownerDocument || root;
    const w = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, textFilter);
    let n;
    while ((n = w.nextNode())) doText(n);
    // 开放的 shadow root
    if (root.querySelectorAll) {
      if (root.shadowRoot) observeRoot(root.shadowRoot);
      for (const el of root.querySelectorAll('*')) if (el.shadowRoot) observeRoot(el.shadowRoot);
    }
  }

  function onMutations(records) {
    for (const r of records) {
      if (r.type === 'characterData') {
        doText(r.target);
      } else if (r.type === 'attributes') {
        if (r.target.nodeType === 1) doAttrs(r.target);
      } else {
        for (const n of r.addedNodes) doTree(n);
      }
    }
  }

  const observed = new WeakSet();
  function observeRoot(root) {
    if (observed.has(root)) return;
    observed.add(root);
    const mo = new MutationObserver(onMutations);
    mo.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    doTree(root);
  }

  function start() {
    try {
      observeRoot(document);
    } catch (e) {
      console.error('[zh-CN] translator failed to start', e);
    }
  }
  // 供 tools/check.mjs 单元测试使用
  if (globalThis.__AGZH_TEST__) {
    globalThis.__AGZH_TEST__.translate = translate;
    return;
  }

  if (document.documentElement) start();
  else document.addEventListener('readystatechange', start, { once: true });

  // ---------------------------------------------------------------------------
  // 供 preload 其他部分使用：原生右键菜单、系统通知
  // ---------------------------------------------------------------------------
  const tr = (s) => (typeof s === 'string' ? translate(s) ?? s : s);
  globalThis.__agZhMenu = function zhMenu(items) {
    if (!Array.isArray(items)) return items;
    return items.map((it) => {
      if (!it || typeof it !== 'object') return it;
      const o = { ...it };
      if (typeof o.label === 'string') o.label = tr(o.label);
      if (Array.isArray(o.submenu)) o.submenu = zhMenu(o.submenu);
      return o;
    });
  };
  globalThis.__agZhNotification = function (opts) {
    if (!opts || typeof opts !== 'object') return opts;
    return { ...opts, title: tr(opts.title), body: tr(opts.body) };
  };

  // 页面主环境里的 window.confirm / alert / prompt；以及给维护者用的 window.__agZhCn
  try {
    const dialogDict = {};
    for (const [k, v] of dict) if (k.length > 12 && /[?!.]$/.test(k)) dialogDict[k] = v;
    const cb = require('electron').contextBridge;
    cb.exposeInMainWorld('__agZhCn', {
      version: PATCH_VERSION,
      missing: () => [...missing],
      clearMissing: () => missing.clear(),
      stats: () => ({ exact: dict.size, templates: tpls.length, context: CONTEXT.length, missing: missing.size }),
    });
    if (cb && typeof cb.executeInMainWorld === 'function') {
      cb.executeInMainWorld({
        func: (d) => {
          const t = (s) => (typeof s === 'string' && Object.prototype.hasOwnProperty.call(d, s.trim()) ? d[s.trim()] : s);
          for (const name of ['confirm', 'alert', 'prompt']) {
            const orig = window[name];
            if (typeof orig !== 'function') continue;
            window[name] = function (msg, ...rest) {
              return orig.call(this, t(msg), ...rest);
            };
          }
        },
        args: [dialogDict],
      });
    }
  } catch (e) {}
})();
