// Variant B, "market terminal": the profile as a trading screen.
// Run: node profile/src/build-terminal.mjs [--readme]   (--readme writes the root README.md)
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGitHub } from './github.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const P = (...p) => join(ROOT, 'profile', ...p);
const data = JSON.parse(readFileSync(P('data.json'), 'utf8'));
const tm = data.terminal;
const OUT = P('dist', 'terminal');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const THEMES = {
  dark: { m: 'dark', bg: '#07090C', panel: '#0D1117', line: '#1C2330', grid: '#141A23', text: '#E6EDF3', muted: '#7D8590', amber: '#FFB000', green: '#19E68C', red: '#FF4D5E', cyan: '#4CC9F0', onAmber: '#07090C' },
  light: { m: 'light', bg: '#F4F1EA', panel: '#FFFDF8', line: '#D9D3C7', grid: '#ECE7DD', text: '#14110F', muted: '#6B645A', amber: '#B86E00', green: '#08875A', red: '#D62839', cyan: '#0077B6', onAmber: '#FFFDF8' },
};

const b64 = (f) => readFileSync(P('assets', 'fonts', f)).toString('base64');
const F = { 900: b64('onest-900.woff2'), 600: b64('onest-600.woff2'), mono: b64('jbmono-500.woff2') };
const css = (body) =>
  (body.includes('font-weight="900"') ? `@font-face{font-family:O;font-weight:900;src:url(data:font/woff2;base64,${F[900]})}` : '') +
  (body.includes('font-weight="600"') ? `@font-face{font-family:O;font-weight:600;src:url(data:font/woff2;base64,${F[600]})}` : '') +
  `@font-face{font-family:M;src:url(data:font/woff2;base64,${F.mono})}`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// mono text by default; pass weight for Onest
const T = (x, y, s, { size = 13, fill, anchor, weight, spacing, opacity } = {}) =>
  `<text x="${x}" y="${y}" font-family="${weight ? 'O' : 'M'}" font-size="${size}"${weight ? ` font-weight="${weight}"` : ''} fill="${fill}"${anchor ? ` text-anchor="${anchor}"` : ''}${spacing != null ? ` letter-spacing="${spacing}"` : ''}${opacity ? ` opacity="${opacity}"` : ''}>${esc(s)}</text>`;
const mw = (s, size) => s.length * size * 0.6;
const fmt = (n) => n.toLocaleString('en-US');

function svg(w, h, t, body, { panel = true } = {}) {
  const frame = panel ? `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" fill="${t.panel}" stroke="${t.line}"/>` : `<rect width="${w}" height="${h}" fill="${t.bg}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><style>${css(body)}</style><clipPath id="c"><rect width="${w}" height="${h}"/></clipPath></defs>${frame}<g clip-path="url(#c)">${body}</g></svg>`;
}
// panel title bar like a terminal window
const bar = (w, t, title, right = '') => `<rect x="1" y="1" width="${w - 2}" height="30" fill="${t.grid}"/><line x1="0" y1="31" x2="${w}" y2="31" stroke="${t.line}"/>
  <rect x="14" y="11" width="8" height="8" fill="${t.amber}"/>${T(32, 20, title.toUpperCase(), { size: 11, fill: t.text, spacing: 1.2 })}${right ? T(w - 14, 20, right, { size: 11, fill: t.muted, anchor: 'end' }) : ''}`;
const blink = (x, y, t) => `<rect x="${x}" y="${y}" width="9" height="16" fill="${t.amber}"><animate attributeName="opacity" values="1;1;0;0" keyTimes="0;0.5;0.5;1" dur="1.1s" repeatCount="indefinite"/></rect>`;

const g = await loadGitHub(data);
const pct = g.total ? ((g.year / Math.max(1, g.total - g.year)) * 100) : 0;
const W = 1000;

// ---- 1. ticker tape ----
function tape(t) {
  const sum = g.langs.reduce((a, x) => a + x.size, 0);
  const items = [
    ['CONTRIBUTIONS', fmt(g.total), `+${fmt(g.year)} in 12 months`],
    ...g.langs.slice(0, 4).map((l) => [l.name.toUpperCase(), `${((l.size / sum) * 100).toFixed(0)}%`, 'of my code']),
    ['PUBLIC REPOS', fmt(g.repos), ''], ['LONGEST STREAK', `${g.longest} days`, ''], ['PULL REQUESTS', fmt(g.prs), ''],
  ];
  let x = 0; let row = '';
  for (const [k, v, d] of items) {
    const s1 = `${k} `, s2 = `${v} `, s3 = d;
    row += T(x, 25, s1, { size: 13, fill: t.text }) + T(x + mw(s1, 13), 25, s2, { size: 13, fill: t.amber }) + T(x + mw(s1 + s2, 13), 25, s3, { size: 13, fill: t.green });
    x += mw(s1 + s2 + s3, 13) + 44;
  }
  const len = x;
  const body = `<g>${row}<g transform="translate(${len} 0)">${row}</g><animateTransform attributeName="transform" type="translate" from="0 0" to="${-len} 0" dur="${Math.round(len / 45)}s" repeatCount="indefinite"/></g>`;
  return svg(W, 40, t, `<rect width="${W}" height="40" fill="${t.grid}"/><line x1="0" y1="39.5" x2="${W}" y2="39.5" stroke="${t.line}"/>${body}`, { panel: false });
}

// ---- 2. hero / quote ----
function hero(t) {
  const H = 320;
  const days = g.days.slice(-120);
  const max = Math.max(1, ...days.map((d) => d.contributionCount));
  // smooth-ish cumulative line reads better than spiky daily counts
  let acc = 0; const cum = days.map((d) => (acc += d.contributionCount));
  const cx0 = 560, cw = 400, cy0 = 90, ch = 170;
  const pts = cum.map((v, i) => [cx0 + (i / (cum.length - 1)) * cw, cy0 + ch - (v / Math.max(1, acc)) * ch]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
  const area = `${line}L${cx0 + cw} ${cy0 + ch}L${cx0} ${cy0 + ch}Z`;
  const gridl = [0, 1, 2, 3, 4].map((i) => `<line x1="${cx0}" y1="${cy0 + (i * ch) / 4}" x2="${cx0 + cw}" y2="${cy0 + (i * ch) / 4}" stroke="${t.grid}"/>`).join('');
  const last = pts[pts.length - 1];
  const body = `${bar(W, t, `$${tm.ticker} · ${data.name}`, 'github.com/' + data.login)}
    ${T(32, 72, tm.exchange, { size: 11, fill: t.muted, spacing: 1.5 })}
    ${T(28, 140, 'Yodhimas', { size: 64, weight: 900, fill: t.text, spacing: -2 })}
    ${T(28, 202, 'Geffananda', { size: 64, weight: 900, fill: t.amber, spacing: -2 })}
    ${T(32, 238, `> ${tm.headline}`, { size: 15, fill: t.text })}${blink(32 + mw(`> ${tm.headline}`, 15) + 4, 225, t)}
    ${T(32, 276, fmt(g.total), { size: 26, weight: 900, fill: t.text })}
    ${T(36 + g.total.toString().length * 17 + 8, 276, `▲ +${fmt(g.year)} in 12 months`, { size: 14, fill: t.green })}
    ${T(32, 298, 'contributions, all time', { size: 11, fill: t.muted })}
    ${gridl}
    <defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.green}" stop-opacity="0.35"/><stop offset="1" stop-color="${t.green}" stop-opacity="0"/></linearGradient></defs>
    <path d="${area}" fill="url(#a)"/>
    <path d="${line}" fill="none" stroke="${t.green}" stroke-width="2.2" stroke-dasharray="2000" stroke-dashoffset="2000"><animate attributeName="stroke-dashoffset" from="2000" to="0" dur="2.4s" fill="freeze"/></path>
    <circle cx="${last[0]}" cy="${last[1]}" r="4" fill="${t.green}"/><circle cx="${last[0]}" cy="${last[1]}" r="4" fill="none" stroke="${t.green}"><animate attributeName="r" values="4;14" dur="1.6s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0" dur="1.6s" repeatCount="indefinite"/></circle>
    ${T(cx0, 76, 'CONTRIBUTIONS · LAST 120 DAYS', { size: 11, fill: t.muted, spacing: 1 })}
    ${T(cx0 + cw, 76, `+${fmt(acc)}`, { size: 11, fill: t.green, anchor: 'end' })}
    ${T(cx0, cy0 + ch + 30, `STATUS  `, { size: 11, fill: t.muted })}${T(cx0 + 60, cy0 + ch + 30, '● OPEN FOR PROJECTS', { size: 11, fill: t.green })}`;
  return svg(W, H, t, body);
}

// ---- 3. monthly bars + key stats ----
function chart(t) {
  const H = 300;
  const months = g.months;
  const hi = Math.max(1, ...months.map((m) => m.count));
  const peak = months.findIndex((m) => m.count === hi);
  const x0 = 40, cw = 600, y0 = 60, ch = 180, step = cw / months.length;
  const barsSvg = months.map((m, i) => {
    const cx = x0 + step * i + step / 2, h = Math.max(3, (m.count / hi) * ch), col = i === peak ? t.amber : t.green;
    return `<rect x="${cx - 16}" y="${y0 + ch - h}" width="32" height="${h}" fill="${col}" opacity="${i === peak ? 1 : 0.75}"><animate attributeName="height" from="0" to="${h}" dur="0.8s" fill="freeze"/><animate attributeName="y" from="${y0 + ch}" to="${y0 + ch - h}" dur="0.8s" fill="freeze"/></rect>
      ${T(cx, y0 + ch - h - 8, m.count, { size: 10, fill: i === peak ? t.amber : t.muted, anchor: 'middle' })}
      ${T(cx, y0 + ch + 22, m.label, { size: 11, fill: t.muted, anchor: 'middle' })}`;
  }).join('');
  const gridl = [0, 1, 2, 3, 4].map((i) => `<line x1="${x0}" y1="${y0 + (i * ch) / 4}" x2="${x0 + cw}" y2="${y0 + (i * ch) / 4}" stroke="${t.grid}"/>${T(x0 - 8, y0 + (i * ch) / 4 + 4, Math.round(hi - (i * hi) / 4), { size: 9, fill: t.muted, anchor: 'end' })}`).join('');
  const stats = [
    ['PUBLIC REPOS', fmt(g.repos), t.text], ['PULL REQUESTS', fmt(g.prs), t.text], ['LONGEST STREAK', `${g.longest} days`, t.amber],
    ['MOST USED LANGUAGE', g.langs[0]?.name ?? '-', t.cyan], ['GITHUB STARS', fmt(g.stars), t.text],
  ];
  const sx = 690;
  const st = stats.map(([k, v, c], i) => `<line x1="${sx}" y1="${62 + i * 46}" x2="${W - 24}" y2="${62 + i * 46}" stroke="${t.grid}"/>${T(sx, 86 + i * 46, k, { size: 11, fill: t.muted, spacing: 1 })}${T(W - 24, 88 + i * 46, v, { size: 18, weight: 900, fill: c, anchor: 'end' })}`).join('');
  const body = `${bar(W, t, 'Contributions per month · last 12 months', `busiest month in amber`)}${gridl}${barsSvg}<line x1="${sx - 20}" y1="44" x2="${sx - 20}" y2="${H - 14}" stroke="${t.line}"/>${st}`;
  return svg(W, H, t, body);
}

// ---- 4. holdings (projects) ----
const COLS = [24, 110, 330, 520, 900];
function holdingsHead(t) {
  return svg(W, 72, t, `${bar(W, t, 'Featured projects', 'click a row to open')}
    ${['CODE', 'PROJECT', 'TYPE', 'BUILT WITH', 'STATUS'].map((h, i) => T(COLS[i], 58, h, { size: 11, fill: t.muted, spacing: 1, anchor: i === 4 ? 'end' : undefined })).join('')}`);
}
function holdingRow(p, i) {
  return (t) => {
    const stCol = { LIVE: t.green, 'CASE STUDY': t.cyan, 'OPEN SOURCE': t.amber }[p.status] || t.text;
    const desc = p.desc.length > 92 ? p.desc.slice(0, 91) + '…' : p.desc;
    const body = `<rect width="${W}" height="78" fill="${i % 2 ? t.panel : t.bg}" opacity="${t.m === 'dark' ? 1 : 0.6}"/>
      <line x1="0" y1="77.5" x2="${W}" y2="77.5" stroke="${t.grid}"/>
      <rect x="0" y="0" width="3" height="78" fill="${stCol}"/>
      ${T(COLS[0], 34, p.sym, { size: 15, fill: t.amber })}
      ${T(COLS[1], 34, p.name, { size: 17, weight: 900, fill: t.text })}
      ${T(COLS[2], 34, p.tag, { size: 12, fill: t.text })}
      ${T(COLS[3], 34, p.tech.join(' · '), { size: 12, fill: t.muted })}
      <rect x="${COLS[4] - mw(p.status, 11) - 16}" y="19" width="${mw(p.status, 11) + 16}" height="22" fill="none" stroke="${stCol}"/>
      ${T(COLS[4] - 8, 34, p.status, { size: 11, fill: stCol, anchor: 'end' })}
      ${T(COLS[1], 58, desc, { size: 12, weight: 600, fill: t.muted })}`;
    return svg(W, 78, t, body, { panel: false });
  };
}

// ---- 5. position (experience + education in one line each) ----
function position(t) {
  const rows = [
    ['NOW', `${data.experience[0].role} @ ${data.experience[0].company}`, data.experience[0].period, t.green],
    ['BEFORE', data.experience.slice(1).map((e) => e.company).join(' · '), '2024 - 2026', t.text],
    ['EDU', `${data.education.school} · ${data.education.degree}`, data.education.detail, t.cyan],
    ['AWARD', data.education.awards[0], '★', t.amber],
  ];
  const body = `${bar(W, t, 'Experience & education', '')}${rows.map(([k, v, r, c], i) => {
    const y = 66 + i * 36;
    return `${T(24, y, k, { size: 12, fill: c })}${T(110, y, v, { size: 15, weight: 600, fill: t.text })}${T(W - 24, y, r, { size: 12, fill: t.muted, anchor: 'end' })}${i < 3 ? `<line x1="24" y1="${y + 14}" x2="${W - 24}" y2="${y + 14}" stroke="${t.grid}" stroke-dasharray="3 4"/>` : ''}`;
  }).join('')}`;
  return svg(W, 196, t, body);
}

// ---- 6. watchlist (stack) ----
function watchlist(t) {
  const icons = tm.stack;
  const size = 46, gap = (W - 48 - icons.length * size) / (icons.length - 1);
  const body = `${bar(W, t, 'Tech stack', `${icons.length} tools I use daily`)}${icons.map((ic, i) => {
    const inner = readFileSync(P('assets', 'icons', `${ic}-${t.m}.svg`), 'utf8').trim().replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
    return `<svg x="${24 + i * (size + gap)}" y="48" width="${size}" height="${size}" viewBox="0 0 256 256">${inner}</svg>`;
  }).join('')}`;
  return svg(W, 116, t, body);
}

// ---- 7. order buttons ----
const ORDERS = [
  { id: 'site', k: 'SEE MY WORK', label: 'Portfolio', sub: data.site.replace('https://', ''), url: data.site, c: 'green' },
  { id: 'linkedin', k: 'CONNECT', label: 'LinkedIn', sub: 'yodhimas-geffananda', url: data.linkedin, c: 'cyan' },
  { id: 'email', k: 'WORK WITH ME', label: 'Email me', sub: data.email, url: `mailto:${data.email}`, c: 'amber' },
];
function order(o) {
  return (t) => {
    const c = t[o.c];
    return svg(333, 92, t, `<rect x="0.5" y="0.5" width="332" height="91" fill="${c}" opacity="0.1"/><rect x="0.5" y="0.5" width="332" height="91" fill="none" stroke="${c}"/>
      ${T(22, 36, o.k, { size: 12, fill: c, spacing: 2 })}${T(310, 38, '→', { size: 20, fill: c, anchor: 'end' })}
      ${T(22, 64, o.label, { size: 20, weight: 900, fill: t.text })}${T(22, 80, o.sub, { size: 10, fill: t.muted })}`, { panel: false });
  };
}

// ---- build ----
const cards = { tape, hero, chart, 'h-holdings': holdingsHead, position, watchlist };
tm.projects.forEach((p, i) => (cards[`row-${p.sym.toLowerCase()}`] = holdingRow(p, i)));
ORDERS.forEach((o) => (cards[`order-${o.id}`] = order(o)));
for (const [n, fn] of Object.entries(cards)) for (const m of ['dark', 'light']) writeFileSync(join(OUT, `${n}-${m}.svg`), fn(THEMES[m]));

const pic = (n, w, alt, href) => {
  const img = `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/dist/terminal/${n}-dark.svg"><img src="profile/dist/terminal/${n}-light.svg" width="${w}" alt="${esc(alt)}"></picture>`;
  return href ? `<a href="${esc(href)}">${img}</a>` : img;
};
const gh = `https://github.com/${data.login}`;
const md = `<!-- GENERATED by profile/src/build-terminal.mjs from profile/data.json. Edit those, not this file. -->

<div align="center">${[
  pic('tape', '100%', `${fmt(g.total)} contributions, ${g.repos} public repos`),
  pic('hero', '100%', `${data.name}, ${data.role}`, data.site),
  pic('chart', '100%', `Monthly contributions; best streak ${g.longest} days`, gh),
  pic('h-holdings', '100%', 'Featured projects', `${data.site}/portfolio`),
  tm.projects.map((p) => pic(`row-${p.sym.toLowerCase()}`, '100%', `${p.name}: ${p.desc}`, p.url)).join(''),
  pic('position', '100%', `${data.experience[0].role} at ${data.experience[0].company}; ${data.education.school}`, data.linkedin),
  pic('watchlist', '100%', 'Stack: ' + tm.stack.join(', ')),
  ORDERS.map((o) => pic(`order-${o.id}`, '33.33%', o.label, o.url)).join(''),
].join('')}</div>
`;
const target = process.argv.includes('--readme') ? join(ROOT, 'README.md') : join(ROOT, 'profile', 'README-terminal.md');
writeFileSync(target, md);
console.log(`terminal: ${Object.keys(cards).length} cards x2 → ${target.replace(ROOT + '/', '')}`);
