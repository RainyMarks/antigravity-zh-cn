// 外观设置界面：同一组控件出现在两处——
//   1. Antigravity「设置 → 外观」页里，紧跟在原生的「浅色主题 / 深色主题」分区后面；
//   2. Ctrl+Alt+T 打开的浮动面板（设置页结构将来变化、找不到插入位置时依然可用）。
// 另有第一次启用时的提示卡片（intro）。
// 控件放在 Shadow DOM 里，宿主的样式规则不会影响它；颜色、圆角全部取自宿主的设计变量和 --agzh-* 质感变量，
// 所以面板本身也会随配色变化（自定义属性会穿过 Shadow DOM 边界继承下来）。
'use strict';

const ANCHOR = 'span[id^="theme-preset-label-"]'; // 原生主题分区里「预设」一行的标签
const RADIUS_OPTIONS = [
  ['compact', '紧凑'],
  ['default', '标准'],
  ['round', '圆润'],
];
const MODE_LABEL = { dark: '深色模式', light: '浅色模式' };

const STYLE = `
:host {
  display: block; color: var(--foreground); font-size: max(13px, var(--text-base, 14px)); line-height: 1.5;
  --line: var(--agzh-edge, var(--card-border, var(--border)));
  --wash: color-mix(in srgb, var(--primary) 9%, transparent);
  --ink: color-mix(in srgb, var(--primary) 76%, var(--foreground));
  --surface: var(--glass, var(--card));
}
*, *::before, *::after { box-sizing: border-box; }
button { font: inherit; color: inherit; margin: 0; padding: 0; background: none; border: 0; cursor: pointer; }
button:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
.icon { display: inline-block; width: 17px; height: 17px; flex: none; background: currentColor; mask: var(--symbol) center / contain no-repeat; }
.card { container-type: inline-size; }
.row { padding: 14px 0; }
.row + .row { border-top: 1px solid var(--border); }
.row-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.row-title, .label { display: flex; align-items: center; gap: 9px; }
.row-title { min-width: 0; }
.row-title > .icon { color: var(--ink); }
.label { font-size: 14px; font-weight: 550; }
.desc, .selection { font-size: 12px; line-height: 1.55; color: var(--muted-foreground); }
.desc { margin-top: 3px; }
.selection { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.badge { font-size: 11px; font-weight: 550; line-height: 1.5; padding: 1px 7px; border-radius: 6px;
  color: var(--ink); background: var(--wash); }
.chips { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; margin: 11px 4px 0; }
.chip { min-width: 0; display: grid; justify-items: stretch; gap: 7px; padding: 0; border-radius: 11px;
  color: var(--secondary-foreground); font-size: 13px; line-height: 1.35; }
.chip:hover { color: var(--foreground); }
.chip:focus-visible { outline: none; }
.chip:focus-visible > :last-child { text-decoration: underline; text-underline-offset: 3px; }
.chip[aria-checked="true"] { color: var(--ink); font-weight: 600; }
.swatch { position: relative; display: block; width: 100%; height: clamp(48px, 12.5cqi, 72px); overflow: hidden; border-radius: 10px;
  background:
    radial-gradient(ellipse at 68% 50%, color-mix(in srgb, var(--sw-accent) 28%, transparent), transparent 65%),
    linear-gradient(152deg, var(--sw-side), color-mix(in srgb, var(--sw-primary) 28%, var(--sw-bg)));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sw-fg) 13%, transparent), 0 0 0 1px var(--border); }
.chip:hover .swatch { box-shadow: 0 0 0 1px var(--primary); }
.chip[aria-checked="true"] .swatch { box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--primary); }
.swatch i { position: absolute; display: block; }
.sun { width: 17%; aspect-ratio: 1; border-radius: 50%; right: 22%; top: 21%; background: var(--sw-primary);
  box-shadow: 0 0 15px var(--sw-accent); }
.far, .near { inset: 0; }
.far { background: linear-gradient(24deg, var(--sw-primary), var(--sw-accent)); opacity: .72;
  clip-path: polygon(0 44%, 12% 37%, 18% 42%, 23% 40%, 39% 57%, 48% 53%, 60% 62%, 74% 53%, 80% 55%, 94% 42%, 100% 45%, 100% 100%, 0 100%); }
.near { background: linear-gradient(160deg, var(--sw-primary), var(--sw-side) 105%);
  clip-path: polygon(0 51%, 9% 58%, 15% 57%, 25% 68%, 38% 70%, 47% 77%, 60% 72%, 73% 60%, 83% 62%, 100% 51%, 100% 100%, 0 100%); }
.swatch.native { background: linear-gradient(130deg, #212533 0 50%, #edf0f5 50% 100%); }
.swatch.native .glyph { inset: 0; display: grid; place-items: center; font: 550 17px/1 system-ui; color: white; mix-blend-mode: difference; }
.chip[aria-checked="true"] .swatch::after { content: ""; position: absolute; right: 5px; bottom: 5px; width: 17px; height: 17px;
  border: 1px solid color-mix(in srgb, var(--primary-foreground) 22%, transparent); border-radius: 50%;
  background: var(--primary); box-shadow: 0 1px 5px rgb(0 0 0 / .15); }
.chip[aria-checked="true"] .swatch::before { content: ""; position: absolute; right: 9px; bottom: 12px; width: 9px; height: 5px;
  border: solid var(--primary-foreground); border-width: 0 0 2px 2px; transform: rotate(-45deg); z-index: 1; }
.seg { display: inline-flex; flex: none; padding: 3px; border-radius: 10px; background: var(--secondary); }
.seg button { padding: 4px 12px; border-radius: 7px; color: var(--secondary-foreground); font-size: 12px; }
.seg button:hover { color: var(--foreground); }
.seg button[aria-checked="true"] { background: var(--surface); color: var(--ink); font-weight: 550;
  box-shadow: 0 0 0 1px var(--line), 0 1px 3px rgb(0 0 0 / .08); }
.switch { position: relative; flex: none; width: 38px; height: 22px; border-radius: 999px; background: var(--secondary);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--muted-foreground) 65%, transparent); }
.switch::after { content: ""; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%;
  background: var(--secondary-foreground); }
.switch[aria-checked="true"] { background: var(--primary); box-shadow: none; }
.switch[aria-checked="true"]::after { transform: translateX(16px); background: var(--primary-foreground); }
.foot { display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap; padding-top: 12px;
  border-top: 1px solid var(--border); color: var(--muted-foreground); font-size: 11px; }
.keys { display: inline-flex; gap: 4px; }
kbd { font: inherit; padding: 1px 6px; border-radius: 5px; background: var(--secondary); border: 1px solid var(--border); }
.scrim { position: fixed; inset: 0; z-index: 2147483000; display: grid; place-items: center;
  background: color-mix(in srgb, var(--scrim, rgb(0 0 0 / .5)) 85%, transparent); backdrop-filter: blur(5px); }
.dialog, .toast {
  background: var(--surface); border: 1px solid var(--line);
  box-shadow: inset 0 1px 0 var(--glass-highlight, transparent), 0 24px 70px -22px var(--agzh-shadow, rgb(0 0 0 / .45)),
    0 6px 18px -8px var(--agzh-shadow-soft, rgb(0 0 0 / .22)); }
.dialog { width: min(540px, calc(100vw - 24px)); max-height: calc(100dvh - 32px); overflow: auto; overscroll-behavior: contain;
  padding: 21px 24px 15px; border-radius: var(--nux-radius-2xl, 24px);
  background-image: radial-gradient(75% 140px at 0 0, var(--wash), transparent); }
.dialog-head { display: flex; align-items: center; gap: 12px; padding-bottom: 4px; }
.emblem { display: grid; place-items: center; width: 39px; height: 39px; flex: none; border-radius: 13px;
  background: var(--wash); color: var(--ink); }
.emblem .icon { width: 23px; height: 23px; }
.title { margin: 0; font-size: 18px; line-height: 1.3; font-weight: 600; }
.close { display: grid; place-items: center; flex: none; width: 32px; height: 32px; margin-left: auto;
  border-radius: 50%; color: var(--secondary-foreground); }
.close:hover { background: var(--secondary); color: var(--foreground); }
.toast { position: fixed; right: 16px; bottom: 48px; z-index: 2147483000; width: min(336px, calc(100vw - 32px));
  padding: 16px; border-radius: var(--nux-radius-xl, 20px); }
.toast-title { display: flex; align-items: center; gap: 8px; margin: 0 0 7px; font-size: 15px; font-weight: 600; }
.toast-title .icon { color: var(--ink); }
.toast-body { margin: 0; font-size: 13px; line-height: 1.65; color: var(--secondary-foreground); }
.toast-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }
.btn { border-radius: 9px; padding: 6px 14px; font-size: 13px; font-weight: 500; }
.btn.ghost { background: var(--secondary); color: var(--foreground); }
.btn.ghost:hover { background: var(--sidebar-secondary, var(--secondary)); }
.btn.primary { background: var(--primary); color: var(--primary-foreground); }
.btn.primary:hover { box-shadow: 0 0 0 3px var(--wash); }
@container (max-width: 412px) {
  .chips { gap: 9px; }
  .selection { display: none; }
  .row { padding: 11px 0; }
  .seg button { padding: 4px 8px; }
  .radius .desc { display: none; }
  .chip { font-size: 12px; }
  .swatch { height: clamp(37px, 14cqi, 52px); border-radius: 8px; }
}
@container (max-width: 280px) {
  .chips { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .radius .row-head { flex-wrap: wrap; }
}
@media (max-width: 480px), (max-height: 640px) {
  .dialog { padding: 14px; border-radius: 16px; }
  .emblem { display: none; }
  .title { font-size: 16px; }
}
@media (forced-colors: active) {
  button { border: 1px solid ButtonText; }
  .icon { background: ButtonText; forced-color-adjust: none; }
  [aria-checked="true"] { outline: 2px solid Highlight; }
  .switch::after { background: ButtonText; forced-color-adjust: none; }
}
@media (prefers-reduced-motion: no-preference) {
  .scrim { animation: fade .15s ease-out; }
  .dialog, .toast { animation: rise .18s cubic-bezier(.22, 1, .36, 1); }
  .chip, .swatch, .switch, .switch::after, .seg button, .btn, .close { transition: color .15s, box-shadow .15s, background-color .15s, transform .15s; }
}
@keyframes fade { from { opacity: 0; } }
@keyframes rise { from { opacity: 0; transform: translateY(5px) scale(.99); } }
`;

/** 创建元素：h('div', { class: 'x', onclick: fn }, child, …) */
function h(doc, tag, attrs, ...children) {
  const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) if (c !== null && c !== undefined) el.append(c);
  return el;
}

/**
 * 一组单选按钮（role="radio"），方向键在组内移动并立即选中，符合 WAI-ARIA 单选组的交互。
 * options: [[value, element]]；返回 { el, set(value) }。
 */
function radioGroup(doc, className, label, options, onPick) {
  const buttons = options.map(([value, content, title]) =>
    h(doc, 'button', { type: 'button', role: 'radio', class: className, title, 'data-value': value, onclick: () => onPick(value) }, content),
  );
  const el = h(doc, 'div', { role: 'radiogroup', 'aria-label': label }, buttons);
  el.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const i = buttons.indexOf(e.target);
    if (!step || i < 0) return;
    e.preventDefault();
    const next = buttons[(i + step + buttons.length) % buttons.length];
    next.focus();
    onPick(next.getAttribute('data-value'));
  });
  return {
    el,
    set(value) {
      for (const b of buttons) {
        const on = b.getAttribute('data-value') === String(value);
        b.setAttribute('aria-checked', String(on));
        b.tabIndex = on ? 0 : -1;
      }
    },
  };
}

const ICONS = {
  palette: 'M12 3a9 9 0 1 0 0 18h1.1a1.9 1.9 0 0 0 1.4-3.2 2.15 2.15 0 0 1 1.6-3.6h1.4c2.3 0 3.5-1.5 3.5-3.7C21 6.6 17 3 12 3Z M7 12h.4 M10 8h.4 M15 8h.4 M17.3 11h.4',
  dark: 'M20.6 14A9 9 0 0 1 10 3.4 9 9 0 1 0 20.6 14Z',
  light: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5 19 19 M5 19l1.5-1.5 M17.5 6.5 19 5',
  fx: 'M10 4Q11 12 19 13 11 14 10 22 9 14 1 13 9 12 10 4Z M19 2v6 M16 5h6',
  radius: 'M4 20V12Q4 4 12 4h8 M4 16v4h4 M16 4h4v4',
  cjk: 'M12 2v3 M3 5h18 M16.5 5Q15 16 3 21 M7 9q4 9 14 12',
  close: 'M6 6l12 12 M18 6 6 18',
};

function icon(doc, name) {
  const el = h(doc, 'span', { class: 'icon', 'aria-hidden': 'true' });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${ICONS[name]}" fill="none" stroke="black" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  el.style.setProperty('--symbol', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  return el;
}

function swatch(doc, theme) {
  if (!theme) return h(doc, 'span', { class: 'swatch native', 'aria-hidden': 'true' }, h(doc, 'i', { class: 'glyph' }, 'Aa'));
  const s = h(doc, 'span', { class: 'swatch', 'aria-hidden': 'true' },
    h(doc, 'i', { class: 'sun' }), h(doc, 'i', { class: 'far' }), h(doc, 'i', { class: 'near' }));
  const c = theme.swatch;
  const vars = { bg: c.background, side: c.sidebar, fg: c.foreground, primary: c.primary, accent: c.accent };
  for (const [k, v] of Object.entries(vars)) s.style.setProperty('--sw-' + k, v);
  return s;
}

/** 构建控件，返回 { el, refresh() }。 */
function buildControls(doc, api) {
  const refreshers = [];
  const rows = [];
  const row = (name, label, desc, right, below, tag) =>
    h(doc, 'div', { class: 'row ' + name },
      h(doc, 'div', { class: 'row-head' },
        h(doc, 'div', { class: 'row-title' }, icon(doc, name),
          h(doc, 'div', null, h(doc, 'div', { class: 'label' }, label, tag), desc && h(doc, 'div', { class: 'desc' }, desc))),
        right),
      below);

  for (const mode of ['dark', 'light']) {
    const palettes = api.themes.filter((t) => t.mode === mode);
    const options = [...palettes, null].map((t) => [
      t ? t.id : '', [swatch(doc, t), h(doc, 'span', null, t ? t.label : '原生')],
      t ? t.label + ' · ' + t.description : '沿用 Antigravity 的原生预设',
    ]);
    const group = radioGroup(doc, 'chip', MODE_LABEL[mode] + '配色', options, (v) => api.update({ [mode]: v || null }));
    group.el.classList.add('chips');
    const tag = h(doc, 'span', { class: 'badge', hidden: true }, '当前');
    const selection = h(doc, 'span', { class: 'selection' });
    rows.push(row(mode, MODE_LABEL[mode], null, selection, group.el, tag));
    refreshers.push((s) => {
      group.set(s[mode] || '');
      tag.hidden = mode !== api.currentMode();
      const selected = palettes.find((t) => t.id === s[mode]);
      selection.textContent = selected ? selected.description : '使用 Antigravity 预设';
    });
  }

  function toggle(key, label, desc) {
    const button = h(doc, 'button', { type: 'button', role: 'switch', class: 'switch', 'aria-label': label,
      onclick: () => api.update({ [key]: !api.getSettings()[key] }) });
    rows.push(row(key, label, desc, button));
    refreshers.push((s) => button.setAttribute('aria-checked', String(s[key])));
  }
  toggle('fx', '质感效果', '为补丁配色添加远山背景、柔光和细描边');
  const radius = radioGroup(doc, '', '圆角', RADIUS_OPTIONS, (v) => api.update({ radius: v }));
  radius.el.classList.add('seg');
  rows.push(row('radius', '圆角', '调整气泡、输入框和卡片的圆角', radius.el));
  refreshers.push((s) => radius.set(s.radius));
  toggle('cjk', '中文字体优化', '使用常规字重，保留原有英文字体');

  const el = h(doc, 'div', { class: 'card' }, rows);
  const refresh = () => {
    const s = api.getSettings();
    for (const fn of refreshers) fn(s);
  };
  refresh();
  return { el, refresh };
}

function footer(doc, api) {
  return h(doc, 'div', { class: 'foot' }, h(doc, 'span', null, '简体中文补丁 v' + api.version),
    h(doc, 'span', { class: 'keys', title: '打开或关闭配色面板' }, ['Ctrl', 'Alt', 'T'].map((key) => h(doc, 'kbd', null, key))));
}

/**
 * 创建带 Shadow DOM 的宿主元素。返回 { host, root, body }：控件放进 body。
 * body 带 translate="no"：面板文字本来就是中文，避免汉化翻译器把 Ctrl、Aa 之类记成「未翻译」
 * （翻译器用 closest() 判断跳过区域，它不会穿过 Shadow DOM 边界，所以属性要加在内部）。
 */
function shadowHost(doc, tag, attrs) {
  const host = h(doc, tag, attrs);
  const root = host.attachShadow({ mode: 'open' }); // 开放模式：便于测试和用开发者工具排查
  const body = h(doc, 'div', { translate: 'no' });
  root.append(h(doc, 'style', null, STYLE), body);
  return { host, root, body };
}

/** 创建面板。env: { document, window }。返回 { toggle, open, close, refresh, isOpen, placeSection, intro }。 */
function createPanel(api, env) {
  const doc = env.document;
  const win = env.window;
  const views = new Set();
  api.onChange(() => {
    for (const v of views) v.refresh();
    if (api.isStored()) hideIntro(); // 在别的窗口里已经确认过
  });

  // ---- 第一次启用时的提示：说明界面为什么变了、在哪里改 ----
  let toast = null;
  function hideIntro() {
    if (!toast) return;
    toast.remove();
    toast = null;
  }
  function intro() {
    const theme = api.themes.find((t) => t.id === api.activeId());
    if (toast || api.isStored() || !theme || !doc.body) return;
    const { host, body } = shadowHost(doc, 'div', { 'data-agzh-panel': 'intro' });
    const done = (openPanel) => {
      api.acknowledge();
      hideIntro();
      if (openPanel) open();
    };
    body.append(
      h(doc, 'div', { class: 'toast', role: 'status' },
        h(doc, 'p', { class: 'toast-title' }, icon(doc, 'palette'), `已启用「${theme.label}」配色`),
        h(doc, 'p', { class: 'toast-body' },
          '按 Ctrl + Alt + T 或前往「设置 → 外观」，可以分别选择深浅配色，也可以切回原生。'),
        h(doc, 'div', { class: 'toast-actions' },
          h(doc, 'button', { type: 'button', class: 'btn ghost', onclick: () => done(false) }, '知道了'),
          h(doc, 'button', { type: 'button', class: 'btn primary', onclick: () => done(true) }, '更换配色'))),
    );
    toast = host;
    doc.body.append(host);
  }

  // ---- 设置页中的分区 ----
  let section = null;
  function buildSection() {
    // 外层沿用原生分区的类名（space-y-2 / h3.m-0.font-medium），与上方分区的间距和标题样式一致。
    const { host, body } = shadowHost(doc, 'div', { 'data-agzh-panel': 'settings' });
    const controls = buildControls(doc, api);
    body.append(controls.el, footer(doc, api));
    views.add(controls);
    return h(doc, 'div', { class: 'space-y-2', 'data-agzh-section': '' },
      h(doc, 'div', { class: 'flex flex-col gap-1' },
        h(doc, 'div', { class: 'flex items-center justify-between' }, h(doc, 'h3', { class: 'm-0 font-medium' }, '配色方案'))),
      host);
  }
  function placeSection() {
    const anchors = doc.querySelectorAll(ANCHOR);
    const last = anchors[anchors.length - 1];
    const card = last && last.closest('.agy-card');
    const target = card && card.parentElement;
    if (!target || !target.parentElement) return;
    if (!section) section = buildSection();
    if (target.nextElementSibling !== section) target.after(section);
    for (const v of views) v.refresh();
  }
  let pending = false;
  const schedule = () => {
    if (pending) return;
    pending = true;
    win.requestAnimationFrame(() => {
      pending = false;
      placeSection();
    });
  };
  // 只检查新增的子树，开销与新增节点数量成正比（对话流式输出时几乎为零）。
  const watcher = new win.MutationObserver((records) => {
    for (const r of records) {
      for (const n of r.addedNodes) {
        if (n.nodeType === 1 && n !== section && (n.matches(ANCHOR) || n.querySelector(ANCHOR))) return schedule();
      }
    }
  });
  const startWatching = () => {
    watcher.observe(doc.body, { childList: true, subtree: true });
    if (doc.querySelector(ANCHOR)) schedule();
  };
  if (doc.body) startWatching();
  else doc.addEventListener('DOMContentLoaded', startWatching, { once: true });

  // ---- 浮动面板 ----
  let dialog = null;
  let lastFocus = null;
  function open() {
    if (dialog) return;
    lastFocus = doc.activeElement;
    const { host, root, body } = shadowHost(doc, 'div', { 'data-agzh-panel': 'dialog' });
    const controls = buildControls(doc, api);
    const closeBtn = h(doc, 'button', { type: 'button', class: 'close', 'aria-label': '关闭', onclick: close }, icon(doc, 'close'));
    const box = h(doc, 'div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'agzh-title' },
      h(doc, 'div', { class: 'dialog-head' }, h(doc, 'div', { class: 'emblem' }, icon(doc, 'palette')),
        h(doc, 'div', null, h(doc, 'h2', { class: 'title', id: 'agzh-title' }, '配色方案'),
        h(doc, 'div', { class: 'desc' }, '随应用切换深浅模式，所有窗口同步')), closeBtn),
      controls.el, footer(doc, api));
    const scrim = h(doc, 'div', { class: 'scrim', onclick: (e) => e.target === scrim && close() }, box);
    body.append(scrim);
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (e.key === 'Tab') {
        // 焦点留在面板内
        const items = [...root.querySelectorAll('button')].filter((b) => b.tabIndex >= 0);
        const first = items[0];
        const lastItem = items[items.length - 1];
        if (e.shiftKey && root.activeElement === first) {
          e.preventDefault();
          lastItem.focus();
        } else if (!e.shiftKey && root.activeElement === lastItem) {
          e.preventDefault();
          first.focus();
        }
      }
      e.stopPropagation(); // 不让宿主的快捷键响应面板内的按键
    });
    views.add(controls);
    dialog = { host, controls };
    doc.body.append(host);
    const checked = root.querySelector('.row.' + api.currentMode() + ' [aria-checked="true"]');
    (checked || closeBtn).focus();
  }
  function close() {
    if (!dialog) return;
    views.delete(dialog.controls);
    dialog.host.remove();
    dialog = null;
    if (lastFocus && typeof lastFocus.focus === 'function' && lastFocus.isConnected) lastFocus.focus();
  }

  return {
    open,
    close,
    toggle: () => (dialog ? close() : open()),
    refresh: () => views.forEach((v) => v.refresh()),
    isOpen: () => !!dialog,
    placeSection,
    intro,
  };
}

module.exports = { createPanel, ANCHOR };
