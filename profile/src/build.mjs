// Builds the profile cards (profile/dist/cards/*.svg) and README.md.
// Run: node profile/src/build.mjs   (needs GITHUB_TOKEN, or a logged-in gh CLI)
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { loadGitHub as _lg } from './github.mjs';
const loadGitHub = () => _lg(data);
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const P = (...p) => join(ROOT, 'profile', ...p);
const data = JSON.parse(readFileSync(P('data.json'), 'utf8'));
const OUT = P('dist', 'cards');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

// ---------- palette (Geffa Labs: lime x navy, plus a few loud friends) ----------
const C = { lime: '#C6F04A', navy: '#0A0F1A', blue: '#3B4BFF', blueDeep: '#2335A0', coral: '#FF6B5B', violet: '#8B5CF6', amber: '#FFB547', paper: '#F6F7F4', white: '#FFFFFF' };
const THEMES = {
  dark: { name: 'dark', bg: C.navy, surface: '#111827', line: '#1F2937', text: '#F6F7F4', muted: '#9CA3AF', faint: '#374151', chip: '#1A2232', limeText: C.lime },
  light: { name: 'light', bg: C.paper, surface: '#FFFFFF', line: '#E3E5DF', text: C.navy, muted: '#5B6270', faint: '#D3D6DA', chip: '#F1F2EE', limeText: '#4D6B00' },
};
const ACCENTS = [C.lime, C.blue, C.coral, C.violet, C.amber];
const onColor = (c) => (c === C.blue || c === C.violet || c === C.blueDeep ? C.white : C.navy);

const font = (file) => readFileSync(P('assets', 'fonts', file)).toString('base64');
const FONTS = { 400: font('onest-400.woff2'), 600: font('onest-600.woff2'), 800: font('onest-800.woff2'), 900: font('onest-900.woff2'), mono: font('jbmono-500.woff2') };
function fontCss(body) {
  let css = '';
  for (const w of [400, 600, 800, 900]) {
    if (body.includes(`font-weight="${w}"`)) css += `@font-face{font-family:O;font-weight:${w};src:url(data:font/woff2;base64,${FONTS[w]}) format('woff2')}`;
  }
  if (body.includes('font-family="M"')) css += `@font-face{font-family:M;src:url(data:font/woff2;base64,${FONTS.mono}) format('woff2')}`;
  return css;
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Rough Onest width (em) per character, good enough for wrapping.
function textWidth(s, size, weight = 400, mono = false) {
  if (mono) return s.length * 0.6 * size;
  let w = 0;
  for (const c of s) {
    if ('il.,:;\'|!’'.includes(c)) w += 0.25;
    else if (c === ' ') w += 0.26;
    else if ('mwMW'.includes(c)) w += 0.82;
    else if (c >= 'A' && c <= 'Z') w += 0.64;
    else if (c >= '0' && c <= '9') w += 0.58;
    else w += 0.53;
  }
  return w * size * (weight >= 800 ? 1.08 : weight >= 600 ? 1.03 : 1);
}
function wrap(s, size, max, weight, maxLines = 3) {
  const lines = []; let cur = '';
  for (const word of s.split(' ')) {
    const next = cur ? `${cur} ${word}` : word;
    if (textWidth(next, size, weight) > max && cur) { lines.push(cur); cur = word; } else cur = next;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S+$/, '') + '…'; }
  return lines;
}
const T = (x, y, s, { size = 16, weight = 400, fill, anchor, mono, spacing, opacity } = {}) =>
  `<text x="${x}" y="${y}" font-family="${mono ? 'M' : 'O'}" font-size="${size}"${mono ? '' : ` font-weight="${weight}"`} fill="${fill}"${anchor ? ` text-anchor="${anchor}"` : ''}${spacing != null ? ` letter-spacing="${spacing}"` : ''}${opacity ? ` opacity="${opacity}"` : ''}>${esc(s)}</text>`;
const lines = (x, y, arr, lh, o) => arr.map((l, i) => T(x, y + i * lh, l, o)).join('');
const label = (x, y, s, fill, anchor) => T(x, y, s.toUpperCase(), { size: 12, fill, mono: true, spacing: 1.6, anchor });
const ANIM = '@keyframes up{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}@keyframes gy{from{transform:scaleY(0)}to{transform:scaleY(1)}}@keyframes gx{from{transform:scaleX(0)}to{transform:scaleX(1)}}@keyframes spin{to{transform:rotate(360deg)}}@keyframes fl{50%{transform:translateY(-8px)}}'
  + '.u{animation:up .7s cubic-bezier(.2,.7,.2,1) both}.gy{transform-box:fill-box;transform-origin:50% 100%;animation:gy .9s cubic-bezier(.2,.7,.2,1) both}.gx{transform-box:fill-box;transform-origin:0 50%;animation:gx 1s cubic-bezier(.2,.7,.2,1) both}.sp{transform-box:fill-box;transform-origin:center;animation:spin 9s linear infinite}.fl{animation:fl 5s ease-in-out infinite}';
const A = (cls, d, inner) => `<g class="${cls}" style="animation-delay:${d}s">${inner}</g>`;
const fadeIn = (d = 0) => `<animate attributeName="opacity" from="0" to="1" begin="${d}s" dur="0.6s" fill="freeze"/>`;

function svg(w, h, body, { fill, stroke, defs = '' } = {}) {
  const frame = fill ? `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="24" fill="${fill}"${stroke ? ` stroke="${stroke}"` : ''}/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><style>${ANIM}${fontCss(body)}</style>${defs}<clipPath id="c"><rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="24"/></clipPath></defs>${frame}<g clip-path="url(#c)">${body}</g></svg>`;
}
const LOGO = (x, y, s, fill) => `<g transform="translate(${x} ${y}) scale(${s / 515})" fill="${fill}"><path d="M145 0H403V80H183L85 177V300L128 352H300V435H95L0 340V150Z"/><path d="M240 185H515V395L400 515H340V458L430 370V265H240Z"/></g>`;
const sparkle = (cx, cy, r, fill) => `<path d="M${cx} ${cy - r}C${cx + r * 0.12} ${cy - r * 0.12} ${cx + r * 0.12} ${cy - r * 0.12} ${cx + r} ${cy}C${cx + r * 0.12} ${cy + r * 0.12} ${cx + r * 0.12} ${cy + r * 0.12} ${cx} ${cy + r}C${cx - r * 0.12} ${cy + r * 0.12} ${cx - r * 0.12} ${cy + r * 0.12} ${cx - r} ${cy}C${cx - r * 0.12} ${cy - r * 0.12} ${cx - r * 0.12} ${cy - r * 0.12} ${cx} ${cy - r}Z" fill="${fill}"/>`;
const rings = (cx, cy, n, gap, stroke, op = 0.25) => Array.from({ length: n }, (_, i) => `<circle cx="${cx}" cy="${cy}" r="${(i + 1) * gap}" fill="none" stroke="${stroke}" opacity="${op}"/>`).join('');

// ---------- cards ----------
const fmt = (n) => n.toLocaleString('en-US');

function hero(t) {
  const W = 1000, H = 360;
  const roles = data.roles; const per = 2.4, total = per * roles.length;
  const rot = roles.map((r, i) => {
    const a = i / roles.length, b = (i + 1) / roles.length;
    const kt = [0, a, Math.min(a + 0.02, b), b - 0.02, b, 1].map((v) => +v.toFixed(4)).filter((v, j, arr) => j === 0 || v > arr[j - 1]);
    const vals = kt.map((k) => (k >= a + 0.0199 && k <= b - 0.0199 + 1e-6 ? 1 : 0));
    if (i === 0) vals[0] = 1;
    return `<g opacity="${i === 0 ? 1 : 0}">${T(48, 252, r, { size: 22, weight: 600, fill: t.text })}<animate attributeName="opacity" dur="${total}s" repeatCount="indefinite" keyTimes="${kt.join(';')}" values="${vals.join(';')}"/></g>`;
  }).join('');
  const chips = data.heroChips.map((c, i, arr) => {
    const x = 48 + arr.slice(0, i).reduce((a, s) => a + textWidth(s, 12, 600) + 34, 0);
    return `<rect x="${x}" y="276" width="${textWidth(c, 12, 600) + 24}" height="28" rx="14" fill="${t.chip}" stroke="${t.line}"/>${T(x + 12, 295, c, { size: 12, weight: 600, fill: t.text })}`;
  }).join('');
  const body = `
    <rect x="0" y="0" width="${W}" height="${H}" fill="${t.surface}"/>
    ${rings(800, 160, 7, 34, t.muted, 0.18)}
    <rect x="600" y="210" width="170" height="120" rx="22" fill="${C.blue}" transform="rotate(-12 685 270)"><animateTransform attributeName="transform" type="rotate" values="-12 685 270;-6 685 270;-12 685 270" dur="7s" repeatCount="indefinite"/></rect>
    <circle cx="815" cy="150" r="104" fill="${C.lime}"/>
    ${LOGO(770, 105, 90, C.navy)}
    <path d="M880 360 Q880 250 1000 240 L1000 360 Z" fill="${C.coral}"/>
    <g>${sparkle(940, 300, 26, C.white)}<animateTransform attributeName="transform" type="rotate" values="0 940 300;90 940 300" dur="6s" repeatCount="indefinite"/></g>
    ${sparkle(640, 80, 12, C.lime)}
    ${label(48, 58, 'github.com/' + data.login, t.limeText)}
    <rect x="${W - 236}" y="36" width="196" height="30" rx="15" fill="${C.lime}"/><circle cx="${W - 218}" cy="51" r="4" fill="${C.navy}"><animate attributeName="opacity" values="1;0.2;1" dur="1.6s" repeatCount="indefinite"/></circle>
    ${T(W - 206, 55, 'OPEN FOR PROJECTS', { size: 11, fill: C.navy, mono: true, spacing: 1.2 })}
    ${A('u', 0.05, T(44, 136, 'Yodhimas', { size: 76, weight: 900, fill: t.text, spacing: -2.5 }))}
    ${A('u', 0.2, T(44, 212, 'Geffananda', { size: 76, weight: 900, fill: t.name === 'dark' ? C.lime : C.blue, spacing: -2.5 }))}
    ${rot}
    ${chips}
    ${T(48, 334, `${data.site.replace('https://', '')}  ·  ${data.labs}  ·  ${data.email}`, { size: 12, fill: t.muted, mono: true })}`;
  return svg(W, H, body, { fill: t.surface, stroke: t.line });
}

function header(title, sub, color) {
  return (t) => svg(1000, 96, `
    ${A('sp', 0, sparkle(30, 50, 14, color))}
    ${T(56, 62, title, { size: 34, weight: 900, fill: t.text, spacing: -1 })}
    ${sub ? label(992, 60, sub, t.muted, 'end') : ''}`);
}

function statsCard(g) {
  return () => {
    const W = 1000, H = 560, bg = C.blue, fg = C.white;
    const max = Math.max(1, ...g.months.map((m) => m.count));
    const peak = g.months.findIndex((m) => m.count === max);
    const bw = 52, gap = 22, x0 = 48, base = 330;
    const bars = g.months.map((m, i) => {
      const h = Math.max(10, (m.count / max) * 120);
      return `${A('gy', 0.3 + i * 0.06, `<rect x="${x0 + i * (bw + gap)}" y="${base - h}" width="${bw}" height="${h}" rx="10" fill="${i === peak ? C.lime : '#FFFFFF'}" opacity="${i === peak ? 1 : 0.22}"/>`)}${T(x0 + i * (bw + gap) + bw / 2, base + 26, m.label, { size: 13, fill: fg, mono: true, anchor: 'middle', opacity: 0.8 })}`;
    }).join('');
    const tiles = [['Repos', g.repos], ['Pull requests', g.prs], ['Stars', g.stars], ['Followers', g.followers], ['Best streak', `${g.longest}d`], ['Active days', g.active]];
    const tw = 140, tg = 11;
    const tileSvg = tiles.map(([k, v], i) => {
      const x = 48 + i * (tw + tg);
      return A('u', 0.9 + i * 0.08, `<rect x="${x}" y="392" width="${tw}" height="120" rx="16" fill="#FFFFFF" opacity="0.1"/>${label(x + 18, 424, k, fg)}${T(x + 18, 482, typeof v === 'number' ? fmt(v) : v, { size: 38, weight: 900, fill: fg, spacing: -1 })}`);
    }).join('');
    const body = `<rect width="${W}" height="${H}" fill="${bg}"/>
      <circle cx="${W}" cy="0" r="260" fill="${C.blueDeep}" opacity="0.55"/>
      ${rings(W - 60, 60, 6, 32, '#FFFFFF', 0.22)}
      ${A('sp', 0, sparkle(880, 170, 30, C.lime))}
      ${label(48, 64, `GitHub · since ${g.since}`, C.lime)}
      ${A('u', 0.05, T(42, 160, fmt(g.total), { size: 112, weight: 900, fill: fg, spacing: -5 }))}
      ${T(370, 120, 'contributions,', { size: 26, weight: 800, fill: fg })}
      ${T(370, 154, 'all time', { size: 26, weight: 800, fill: fg })}
      ${T(370, 182, `+${fmt(g.year)} in the last 12 months`, { size: 14, fill: fg, mono: true, opacity: 0.85 })}
      ${bars}${tileSvg}`;
    return svg(W, H, body, { fill: bg });
  };
}

function languagesCard(g) {
  return (t) => {
    const top = g.langs.slice(0, 6), sum = top.reduce((a, l) => a + l.size, 0);
    const W = 1000;
    let x = 48;
    const bar = top.map((l, i) => { const w = (l.size / sum) * 904; const r = A('gx', 0.2 + i * 0.12, `<rect x="${x.toFixed(1)}" y="96" width="${Math.max(w - 6, 4).toFixed(1)}" height="34" rx="10" fill="${l.color}"/>`); x += w; return r; }).join('');
    const legend = top.map((l, i) => {
      const lx = 48 + i * 152;
      return A('u', 0.4 + i * 0.08, `${T(lx, 182, ((l.size / sum) * 100).toFixed(0) + '%', { size: 30, weight: 900, fill: t.text, spacing: -1 })}<rect x="${lx}" y="196" width="10" height="10" rx="3" fill="${l.color}"/>${T(lx + 18, 206, l.name, { size: 13, weight: 600, fill: t.muted })}`);
    }).join('');
    return svg(W, 250, `${label(48, 62, 'Languages · public repos by bytes', t.limeText)}${T(952, 62, 'Top: ' + top[0].name, { size: 14, weight: 800, fill: t.text, anchor: 'end' })}${bar}${legend}`, { fill: t.surface, stroke: t.line });
  };
}

function nowCard() {
  const n = data.now, bg = C.lime, fg = C.navy;
  const body = `<rect width="500" height="400" fill="${bg}"/>
    ${LOGO(360, 260, 170, '#000000').replace('fill="#000000"', 'fill="#0A0F1A" opacity="0.08"')}
    <circle cx="48" cy="58" r="6" fill="${fg}"><animate attributeName="opacity" values="1;0.25;1" dur="1.6s" repeatCount="indefinite"/></circle>
    ${label(64, 63, 'Now', fg)}
    ${lines(44, 120, wrap(n.title, 30, 400, 900, 2), 36, { size: 30, weight: 900, fill: fg, spacing: -0.8 })}
    ${n.lines.map((l, i) => {
      const w = wrap(l, 14, 380, 400, 2);
      return A('u', 0.3 + i * 0.15, `${T(44, 226 + i * 50, '→', { size: 15, fill: fg, mono: true })}${lines(68, 226 + i * 50, w, 19, { size: 14, weight: 600, fill: fg })}`);
    }).join('')}`;
  return svg(500, 400, body, { fill: bg });
}

function experienceCard(t) {
  const rows = data.experience.map((e, i) => {
    const y = 118 + i * 66, col = ACCENTS[i % ACCENTS.length];
    return A('u', 0.15 + i * 0.12, `<rect x="44" y="${y - 22}" width="6" height="46" rx="3" fill="${col}"/>
      ${T(66, y, e.company, { size: 18, weight: 800, fill: t.text })}
      ${T(66, y + 21, e.role, { size: 13, fill: t.muted })}
      ${T(456, y, e.period, { size: 11, fill: t.muted, mono: true, anchor: 'end' })}`);
  }).join('');
  return svg(500, 400, `${label(44, 63, 'Experience', t.limeText)}${rows}`, { fill: t.surface, stroke: t.line });
}

function educationCard(t) {
  const e = data.education;
  const body = `${rings(500, 0, 6, 30, t.muted, 0.18)}
    ${label(44, 63, 'Education', t.limeText)}
    ${T(44, 112, e.school, { size: 26, weight: 900, fill: t.text, spacing: -0.6 })}
    ${T(44, 138, e.degree, { size: 14, fill: t.muted })}
    <rect x="44" y="156" width="${textWidth(e.detail, 13, 800) + 28}" height="30" rx="15" fill="${C.violet}"/>
    ${T(58, 176, e.detail, { size: 13, weight: 800, fill: C.white })}`;
  return svg(500, 210, body, { fill: t.surface, stroke: t.line });
}

function awardsCard(t) {
  const e = data.education;
  const body = `${label(44, 63, 'Recognition', t.limeText)}
    ${e.awards.map((a, i) => `${sparkle(54, 114 + i * 40, 10, i ? C.amber : C.coral)}${T(76, 120 + i * 40, a, { size: 15, weight: 600, fill: t.text })}`).join('')}`;
  return svg(500, 210, body, { fill: t.surface, stroke: t.line });
}

function projectCard(p, i) {
  return (t) => {
    const col = ACCENTS[i % ACCENTS.length], on = onColor(col);
    const d = wrap(p.desc, 13, 264, 400, 3);
    const chips = []; let cx = 26;
    for (const c of p.tech) {
      const w = textWidth(c, 11, 600) + 20;
      if (cx + w > 280) break;
      chips.push(`<rect x="${cx}" y="262" width="${w}" height="24" rx="12" fill="${t.chip}" stroke="${t.line}"/>${T(cx + 10, 278, c, { size: 11, weight: 600, fill: t.muted })}`);
      cx += w + 6;
    }
    const shape = [
      `<circle cx="290" cy="20" r="70" fill="${on}" opacity="0.12"/>`,
      `<rect x="230" y="-20" width="110" height="110" rx="24" fill="${on}" opacity="0.12" transform="rotate(18 285 35)"/>`,
      `${rings(320, 0, 4, 26, on, 0.25)}`,
    ][i % 3];
    const body = `<rect x="4" y="4" width="326" height="112" fill="${col}"/>${A('fl', i * 0.4, shape)}
      ${T(26, 46, String(i + 1).padStart(2, '0'), { size: 13, fill: on, mono: true })}
      ${label(308, 46, p.tag, on, 'end')}
      ${T(26, 96, p.name, { size: 28, weight: 900, fill: on, spacing: -0.8 })}
      ${lines(26, 152, d, 20, { size: 13, fill: t.muted })}
      <rect x="26" y="${152 + d.length * 20 - 2}" width="${textWidth(p.status, 10, 400, true) + 20}" height="22" rx="11" fill="none" stroke="${p.status === 'LIVE' ? '#16A34A' : t.muted}"/>
      ${T(36, 152 + d.length * 20 + 13, p.status, { size: 10, fill: p.status === 'LIVE' ? '#16A34A' : t.muted, mono: true })}
      ${chips.join('')}
      ${T(306, 280, '→', { size: 20, weight: 800, fill: t.text, anchor: 'end' })}`;
    return svg(334, 310, body, { fill: t.surface, stroke: t.line });
  };
}

const ago = (iso) => { const d = Math.floor((Date.now() - new Date(iso)) / 864e5); return d < 1 ? 'today' : d < 30 ? `${d}d ago` : d < 365 ? `${Math.floor(d / 30)}mo ago` : `${Math.floor(d / 365)}y ago`; };
function repoCard(r, i) {
  return (t) => {
    const lang = r.primaryLanguage, col = lang?.color || ACCENTS[i % 5];
    const body = `<rect x="4" y="4" width="6" height="172" fill="${col}"/>
      ${T(28, 50, r.name.length > 24 ? r.name.slice(0, 23) + '…' : r.name, { size: 17, weight: 800, fill: t.text })}
      ${lines(28, 78, wrap(r.description, 12, 272, 400, 2), 18, { size: 12, fill: t.muted })}
      ${lang ? `<circle cx="34" cy="142" r="5" fill="${col}"/>${T(46, 146, lang.name, { size: 11, weight: 600, fill: t.muted })}` : ''}
      ${T(306, 146, ago(r.pushedAt), { size: 11, fill: t.muted, mono: true, anchor: 'end' })}`;
    return svg(334, 180, body, { fill: t.surface, stroke: t.line });
  };
}

function postCard(p, i) {
  return (t) => {
    const col = [C.coral, C.blue, C.amber, C.violet][i % 4];
    const date = new Date(p.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const body = `<circle cx="470" cy="30" r="64" fill="${col}" opacity="0.16"/>${A('sp', 0, sparkle(452, 48, 12, col))}
      ${label(40, 56, date, t.limeText)}
      ${lines(40, 94, wrap(p.title, 19, 410, 800, 3), 26, { size: 19, weight: 800, fill: t.text })}
      ${T(40, 178, 'Read the post →', { size: 12, fill: t.muted, mono: true })}`;
    return svg(500, 206, body, { fill: t.surface, stroke: t.line });
  };
}

function stackCard(mode) {
  return (t) => {
    let y = 56, body = label(48, 50, 'What I build with', t.limeText);
    data.stack.forEach((g, gi) => {
      y += 70;
      body += `<rect x="48" y="${y - 40}" width="6" height="40" rx="3" fill="${ACCENTS[gi % 5]}"/>${T(68, y - 14, g.group, { size: 17, weight: 800, fill: t.text })}`;
      g.icons.forEach((ic, i) => {
        const inner = readFileSync(P('assets', 'icons', `${ic}-${mode}.svg`), 'utf8').trim().replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
        body += A('u', 0.1 + gi * 0.12 + i * 0.04, `<svg x="${250 + i * 60}" y="${y - 46}" width="50" height="50" viewBox="0 0 256 256">${inner}</svg>`);
      });
    });
    return svg(1000, y + 44, body, { fill: t.surface, stroke: t.line });
  };
}

const SOCIALS = [
  { id: 'website', name: 'Website', handle: data.site.replace('https://', ''), url: data.site, col: C.lime },
  { id: 'linkedin', name: 'LinkedIn', handle: 'yodhimas-geffananda', url: data.linkedin, col: C.blue },
  { id: 'github', name: 'GitHub', handle: '@' + data.login, url: `https://github.com/${data.login}`, col: C.violet },
  { id: 'email', name: 'Email', handle: 'say hello', url: `mailto:${data.email}`, col: C.coral },
];
function socialCard(s) {
  return (t) => svg(250, 120, `<circle cx="214" cy="40" r="20" fill="${s.col}"/>${T(214, 47, '↗', { size: 18, weight: 800, fill: onColor(s.col), anchor: 'middle' })}
    ${T(26, 72, s.name, { size: 20, weight: 900, fill: t.text })}
    ${T(26, 96, s.handle.length > 24 ? s.handle.slice(0, 23) + '…' : s.handle, { size: 11, fill: t.muted, mono: true })}`, { fill: t.surface, stroke: t.line });
}

function footerCard() {
  const W = 1000, H = 240, bg = C.lime, fg = C.navy;
  const body = `<rect width="${W}" height="${H}" fill="${bg}"/>
    <circle cx="${W - 40}" cy="${H + 30}" r="170" fill="${C.blue}"/>
    ${A('sp', 0, sparkle(W - 210, 70, 24, fg))}
    ${A('fl', 0, LOGO(W - 150, 110, 80, C.lime))}
    ${label(48, 60, data.labs, fg)}
    ${T(44, 126, 'Let’s build something', { size: 50, weight: 900, fill: fg, spacing: -1.8 })}
    ${T(44, 180, 'that actually ships.', { size: 50, weight: 900, fill: fg, spacing: -1.8 })}
    ${T(48, 214, 'Freelance or full-time · fullstack, backend, AI, commerce · ' + data.email, { size: 12, fill: fg, mono: true })}`;
  return svg(W, H, body, { fill: bg });
}

// ---------- build ----------
const g = await loadGitHub();
const cards = {
  hero,
  stats: statsCard(g),
  languages: languagesCard(g),
  now: nowCard,
  experience: experienceCard,
  education: educationCard,
  awards: awardsCard,
  'h-projects': header('Featured projects', 'yodhimasgeffananda.com/portfolio', C.lime),
  'h-shipped': header('Recently shipped', 'auto-updated from GitHub', C.coral),
  'h-writing': header('Writing', 'yodhimasgeffananda.com/blog', C.blue),
  'h-stack': header('Stack', '', C.violet),
  'h-connect': header('Connect', '', C.amber),
  footer: footerCard,
};
data.terminal.projects.forEach((p, i) => (cards[`project-${p.id}`] = projectCard(p, i)));
g.recent.slice(0, 3).forEach((r, i) => (cards[`repo-${r.name}`] = repoCard(r, i)));
data.posts.slice(0, 2).forEach((p, i) => (cards[`post-${i + 1}`] = postCard(p, i)));
SOCIALS.forEach((s) => (cards[`social-${s.id}`] = socialCard(s)));
for (const [name, fn] of Object.entries(cards)) for (const m of ['dark', 'light']) writeFileSync(join(OUT, `${name}-${m}.svg`), fn(THEMES[m]));
for (const m of ['dark', 'light']) writeFileSync(join(OUT, `stack-${m}.svg`), stackCard(m)(THEMES[m]));

// ---------- README ----------
const pic = (name, width, alt, href) => {
  const img = `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/dist/cards/${name}-dark.svg"><img src="profile/dist/cards/${name}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;
  return href ? `<a href="${esc(href)}">${img}</a>` : img;
};
const site = data.site, gh = `https://github.com/${data.login}`;
const parts = [
  pic('hero', '100%', `${data.name}, ${data.role}`, site),
  pic('stats', '100%', `${fmt(g.total)} contributions since ${g.since}`, gh),
  pic('languages', '100%', `Top language: ${g.langs[0]?.name}`, `${gh}?tab=repositories`),
  pic('now', '50%', data.now.title, site) + pic('experience', '50%', 'Experience', data.linkedin),
  pic('education', '50%', `${data.education.school}, ${data.education.detail}`, site) + pic('awards', '50%', data.education.awards.join('; '), site),
  pic('h-projects', '100%', 'Featured projects', `${site}/portfolio`),
  data.terminal.projects.map((p) => pic(`project-${p.id}`, '33.33%', `${p.name}: ${p.desc}`, p.url)).join(''),
  pic('h-shipped', '100%', 'Recently shipped', `${gh}?tab=repositories&sort=updated`),
  g.recent.slice(0, 3).map((r) => pic(`repo-${r.name}`, '33.33%', r.name, r.url)).join(''),
  pic('h-writing', '100%', 'Writing', `${site}/blog`),
  data.posts.slice(0, 2).map((p, i) => pic(`post-${i + 1}`, '50%', p.title, `${site}/blog/${p.slug}`)).join(''),
  pic('h-stack', '100%', 'Stack'),
  pic('stack', '100%', 'Tech stack: ' + data.stack.flatMap((s) => s.icons).join(', ')),
  pic('h-connect', '100%', 'Connect'),
  SOCIALS.map((s) => pic(`social-${s.id}`, '25%', s.name, s.url)).join(''),
  pic('footer', '100%', "Let's build something", `mailto:${data.email}`),
];
writeFileSync(join(ROOT, 'README.md'), `<!-- GENERATED by profile/src/build.mjs from profile/data.json. Edit those, not this file. -->

<div align="center">${parts.join('')}</div>

<details>
<summary><b>Contribution snake</b></summary>
<br>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/${data.login}/${data.login}/output/github-contribution-grid-snake-dark.svg">
  <img src="https://raw.githubusercontent.com/${data.login}/${data.login}/output/github-contribution-grid-snake.svg" alt="Snake eating the contribution grid" width="100%">
</picture>
</details>
`);
console.log(`built ${Object.keys(cards).length + 1} cards x2 · ${fmt(g.total)} contributions · ${g.repos} repos`);
