// Variant E, "riso cards": card layout (like the reference) in a colorful risograph style.
// Run: node profile/src/build-riso.mjs [--readme]
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGitHub } from './github.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const P = (...p) => join(ROOT, 'profile', ...p);
const data = JSON.parse(readFileSync(P('data.json'), 'utf8'));
const OUT = P('dist', 'riso');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const K = { paper: '#F6EFDF', ink: '#1B1A2E', pink: '#FF48B0', blue: '#0078BF', yellow: '#FFE800', green: '#00A95C', orange: '#FF6C2F', purple: '#765BA7' };
const b64 = (f) => readFileSync(P('assets', 'fonts', f)).toString('base64');
const FF = { 900: b64('onest-900.woff2'), 600: b64('onest-600.woff2'), mono: b64('jbmono-500.woff2') };
const fontCss = (body) =>
  (body.includes('font-weight="900"') ? `@font-face{font-family:O;font-weight:900;src:url(data:font/woff2;base64,${FF[900]})}` : '') +
  (body.includes('font-weight="600"') ? `@font-face{font-family:O;font-weight:600;src:url(data:font/woff2;base64,${FF[600]})}` : '') +
  (body.includes('font-family="M"') ? `@font-face{font-family:M;src:url(data:font/woff2;base64,${FF.mono})}` : '');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = (n) => n.toLocaleString('en-US');
const T = (x, y, s, { size = 16, fill = K.ink, anchor, weight = 600, mono, spacing, opacity } = {}) =>
  `<text x="${x}" y="${y}" font-family="${mono ? 'M' : 'O'}" font-size="${size}"${mono ? '' : ` font-weight="${weight}"`} fill="${fill}"${anchor ? ` text-anchor="${anchor}"` : ''}${spacing != null ? ` letter-spacing="${spacing}"` : ''}${opacity ? ` opacity="${opacity}"` : ''}>${esc(s)}</text>`;
// two inks slightly out of register
const riso = (x, y, s, size, a, b, o = {}) =>
  `<g style="mix-blend-mode:multiply">${T(x + size * 0.03, y + size * 0.025, s, { size, fill: b, weight: 900, ...o })}</g><g style="mix-blend-mode:multiply">${T(x, y, s, { size, fill: a, weight: 900, ...o })}</g>`;
const width = (s, size, k = 1.08) => { let w = 0; for (const c of s) w += c === ' ' ? 0.26 : 'il.,:;\'|!'.includes(c) ? 0.26 : 'MW'.includes(c) ? 0.86 : c >= 'A' && c <= 'Z' ? 0.66 : c >= '0' && c <= '9' ? 0.6 : 'mw'.includes(c) ? 0.8 : 0.55; return w * size * k; };
const wrap = (s, size, max, n = 3, k = 1) => { const out = []; let cur = ''; for (const w of s.split(' ')) { const nx = cur ? cur + ' ' + w : w; if (width(nx, size, k) > max && cur) { out.push(cur); cur = w; } else cur = nx; } if (cur) out.push(cur); return out.slice(0, n); };
const starburst = (cx, cy, r1, r2, n, fill) => { let d = ''; for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1, a = (Math.PI * i) / n - Math.PI / 2; d += `${i ? 'L' : 'M'}${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`; } return `<path d="${d}Z" fill="${fill}"/>`; };

const DEFS = `<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 0.1  0 0 0 0 0.1  0 0 0 0 0.15  0 0 0 0.16 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
  <pattern id="dB" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="2.2" fill="${K.blue}"/></pattern>
  <pattern id="dP" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="2.2" fill="${K.pink}"/></pattern>
  <pattern id="dI" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="2" fill="${K.ink}"/></pattern>
  <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${K.yellow}"/><stop offset="1" stop-color="${K.orange}"/></linearGradient>`;
function card(w, h, body, { bg = K.paper, rx = 26 } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><style>${fontCss(body)}</style>${DEFS}<clipPath id="c"><rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="${rx}"/></clipPath></defs><g clip-path="url(#c)"><rect width="${w}" height="${h}" fill="${bg}"/>${body}<rect width="${w}" height="${h}" fill="${K.paper}" filter="url(#grain)"/></g></svg>`;
}
const tag = (x, y, s, bg, fg) => `<rect x="${x}" y="${y - 17}" width="${s.length * 11 * 0.66 + 24}" height="26" rx="13" fill="${bg}"/>${T(x + 11, y + 1, s, { size: 11, mono: true, fill: fg, spacing: 1 })}`;

const g = await loadGitHub(data);
const cards = {};

// ---- hero ----
cards.hero = () => {
  const W = 1000, H = 440;
  const roleY = 318;
  const body = `
    <rect x="610" y="0" width="400" height="360" fill="url(#dB)" opacity="0.5"/>
    <circle cx="770" cy="200" r="160" fill="url(#sun)"/>
    <g style="mix-blend-mode:multiply"><path d="M0 372 Q170 330 340 366 T680 356 T1000 336 L1000 440 L0 440Z" fill="${K.blue}"/></g>
    <g style="mix-blend-mode:multiply"><path d="M0 404 Q210 366 400 402 T800 392 T1000 378 L1000 440 L0 440Z" fill="${K.pink}"/></g>
    <rect width="${W}" height="16" fill="${K.pink}"/><rect y="16" width="${W}" height="8" fill="${K.yellow}"/>
    ${T(46, 76, 'HI, I AM', { size: 14, mono: true, spacing: 4 })}
    ${riso(40, 172, 'Yodhimas', 100, K.blue, K.pink, { spacing: -4 })}
    ${riso(40, 262, 'Geffananda', 100, K.pink, K.blue, { spacing: -4 })}
    ${T(46, 312, `${data.role} · ${data.site.replace('https://', '')}`, { size: 19, fill: K.ink })}
    <g transform="rotate(12 875 120)">${starburst(875, 120, 84, 64, 16, K.green)}
      ${T(875, 106, 'NOW', { size: 14, mono: true, anchor: 'middle', fill: K.paper, spacing: 3 })}
      ${T(875, 134, 'OPEN FOR', { size: 17, weight: 900, anchor: 'middle', fill: K.paper })}
      ${T(875, 155, 'PROJECTS', { size: 17, weight: 900, anchor: 'middle', fill: K.paper })}
      <animateTransform attributeName="transform" type="rotate" values="12 875 120;5 875 120;12 875 120" dur="4s" repeatCount="indefinite"/></g>`;
  return card(W, H, body);
};

// ---- numbers ----
cards.numbers = () => {
  const W = 1000, H = 320;
  const tiles = [
    { v: fmt(g.total), k: 'contributions, all time', c: K.pink, on: K.paper },
    { v: fmt(g.repos), k: 'public repositories', c: K.blue, on: K.paper },
    { v: `${g.longest} days`, k: 'longest daily streak', c: K.yellow, on: K.ink },
    { v: g.langs[0]?.name ?? '-', k: 'most used language', c: K.green, on: K.paper },
  ];
  const tw = 214, gap = 20;
  const t = tiles.map((x, i) => {
    const tx = 44 + i * (tw + gap), rot = [-2, 1.5, -1, 2][i];
    const size = Math.min(52, Math.floor((tw - 44) / width(x.v, 1)));
    return `<g transform="rotate(${rot} ${tx + tw / 2} 200)"><rect x="${tx}" y="120" width="${tw}" height="160" rx="20" fill="${x.c}"/>
      ${T(tx + 22, 206, x.v, { size, weight: 900, fill: x.on, spacing: -1.5 })}
      ${T(tx + 22, 254, x.k, { size: 14, fill: x.on })}</g>`;
  }).join('');
  const max = Math.max(1, ...g.months.map((m) => m.count));
  const bars = g.months.map((m, i) => { const h = 6 + (m.count / max) * 46; return `<rect x="${640 + i * 26}" y="${80 - h}" width="18" height="${h}" rx="4" fill="${[K.pink, K.blue, K.orange, K.green][i % 4]}"/>`; }).join('');
  return card(W, H, `${riso(44, 84, 'In numbers', 46, K.ink, K.pink, { spacing: -1 })}${bars}${T(956, 102, `+${fmt(g.year)} contributions in 12 months`, { size: 12, mono: true, anchor: 'end' })}${t}`);
};

// ---- section titles ----
const title = (s, sub, c) => () => card(1000, 96, `<rect x="6" y="6" width="14" height="84" fill="${c}"/>${starburst(52, 48, 16, 7, 6, c)}${riso(80, 62, s, 36, K.ink, c, { spacing: -1 })}${sub ? T(956, 58, sub, { size: 12, mono: true, anchor: 'end' }) : ''}`, { rx: 20 });
cards['t-projects'] = title('Featured projects', 'click a card to open', K.pink);
cards['t-about'] = title('Experience', '', K.blue);
cards['t-contact'] = title('Say hello', '', K.green);

// ---- project cards ----
const PCOL = [
  { bg: K.pink, on: K.paper, alt: K.yellow, dots: 'dI' },
  { bg: K.blue, on: K.paper, alt: K.pink, dots: 'dP' },
  { bg: K.yellow, on: K.ink, alt: K.blue, dots: 'dB' },
  { bg: K.green, on: K.paper, alt: K.yellow, dots: 'dI' },
  { bg: K.orange, on: K.ink, alt: K.blue, dots: 'dB' },
  { bg: K.purple, on: K.paper, alt: K.pink, dots: 'dP' },
];
const projects = data.terminal.projects;
projects.forEach((p, i) => {
  cards[`p-${p.id}`] = () => {
    const W = 334, H = 320, c = PCOL[i % PCOL.length];
    const name = p.name.toUpperCase();
    const size = Math.min(40, Math.floor(280 / width(name, 1)));
    const deco = [
      `<circle cx="300" cy="40" r="80" fill="url(#${c.dots})" opacity="0.5"/>`,
      `<rect x="220" y="-30" width="140" height="140" rx="30" fill="url(#${c.dots})" opacity="0.5" transform="rotate(20 290 40)"/>`,
      `${starburst(290, 50, 70, 40, 9, c.alt)}`,
    ][i % 3];
    const body = `${deco}
      ${T(28, 56, String(i + 1).padStart(2, '0'), { size: 14, mono: true, fill: c.on })}
      ${tag(28, 92, p.status, c.on, c.bg)}
      ${T(29, 167, name, { size, weight: 900, fill: c.alt, spacing: -1 })}${T(26, 164, name, { size, weight: 900, fill: c.on, spacing: -1 })}
      ${wrap(p.desc, 14, 278, 3).map((l, j) => T(28, 200 + j * 21, l, { size: 14, fill: c.on })).join('')}
      ${T(28, 290, p.tech.join(' · '), { size: 11, mono: true, fill: c.on })}
      ${T(306, 290, '→', { size: 22, weight: 900, fill: c.on, anchor: 'end' })}`;
    return card(W, H, body, { bg: c.bg });
  };
});

// ---- experience + education ----
cards.experience = () => {
  const cols = [K.pink, K.blue, K.orange, K.green];
  const rows = data.experience.map((e, i) => {
    const y = 76 + i * 66;
    return `<rect x="34" y="${y - 22}" width="12" height="46" rx="6" fill="${cols[i]}"/>
      ${T(62, y, e.company, { size: 19, weight: 900 })}
      ${T(62, y + 21, e.role, { size: 13 })}
      ${T(462, y, e.period, { size: 11, mono: true, anchor: 'end' })}`;
  }).join('');
  return card(500, 330, rows);
};
cards.education = () => {
  const e = data.education;
  const body = `<circle cx="470" cy="300" r="120" fill="url(#dB)" opacity="0.45"/>
    ${T(36, 62, 'SCHOOL', { size: 12, mono: true, spacing: 3 })}
    ${riso(34, 108, e.school.split(' ').slice(0, 2).join(' '), 34, K.blue, K.pink, { spacing: -1 })}
    ${riso(34, 146, e.school.split(' ').slice(2).join(' '), 34, K.blue, K.pink, { spacing: -1 })}
    ${T(36, 176, e.degree, { size: 14 })}
    ${tag(36, 212, e.detail, K.ink, K.yellow)}
    <g transform="rotate(-4 250 274)"><rect x="34" y="246" width="420" height="52" rx="12" fill="${K.yellow}"/>
    ${starburst(62, 272, 13, 6, 5, K.ink)}${T(84, 278, e.awards[0], { size: 14, weight: 900 })}</g>`;
  return card(500, 330, body);
};

// ---- stack ----
cards.stack = () => {
  const items = data.terminal.stack;
  const names = { ts: 'TypeScript', go: 'Go', java: 'Java', php: 'PHP', py: 'Python', react: 'React', nextjs: 'Next.js', laravel: 'Laravel', dotnet: '.NET', spring: 'Spring', nodejs: 'Node.js', postgres: 'PostgreSQL', redis: 'Redis', kafka: 'Kafka', docker: 'Docker', aws: 'AWS' };
  const cols = [K.pink, K.blue, K.yellow, K.green, K.orange, K.purple];
  let x = 40, y = 108; const out = [];
  items.forEach((ic, i) => {
    const n = names[ic] || ic, w = width(n, 17, 1.02) + 74;
    if (x + w > 960) { x = 40; y += 62; }
    const c = cols[i % cols.length], on = c === K.yellow || c === K.orange ? K.ink : K.paper;
    const inner = readFileSync(P('assets', 'icons', `${ic}-light.svg`), 'utf8').trim().replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
    out.push(`<g transform="rotate(${[-1.5, 1, -0.5, 1.5][i % 4]} ${x + w / 2} ${y})"><rect x="${x}" y="${y - 24}" width="${w}" height="48" rx="24" fill="${c}"/>
      <svg x="${x + 8}" y="${y - 17}" width="34" height="34" viewBox="0 0 256 256">${inner}</svg>${T(x + 50, y + 6, n, { size: 17, weight: 900, fill: on })}</g>`);
    x += w + 12;
  });
  return card(1000, y + 56, `${riso(40, 66, 'Tools I use daily', 36, K.ink, K.orange, { spacing: -1 })}${out.join('')}`);
};

// ---- tickets ----
const TICKETS = [
  { id: 'portfolio', label: 'PORTFOLIO', sub: data.site.replace('https://', ''), url: data.site, c: K.pink, on: K.paper },
  { id: 'linkedin', label: 'LINKEDIN', sub: 'yodhimas-geffananda', url: data.linkedin, c: K.blue, on: K.paper },
  { id: 'email', label: 'EMAIL ME', sub: data.email, url: `mailto:${data.email}`, c: K.yellow, on: K.ink },
];
TICKETS.forEach((tk, i) => {
  cards[`ticket-${tk.id}`] = () => {
    const W = 334, H = 150;
    const body = `<path d="M8 8 H${W - 8} V${H / 2 - 16} a16 16 0 0 0 0 32 V${H - 8} H8 V${H / 2 + 16} a16 16 0 0 0 0 -32 Z" fill="${tk.c}"/>
      <line x1="${W - 70}" y1="18" x2="${W - 70}" y2="${H - 18}" stroke="${tk.on}" stroke-dasharray="5 5" opacity="0.6"/>
      ${T(30, 46, `ADMIT ONE · No. 00${i + 1}`, { size: 11, mono: true, spacing: 2, fill: tk.on })}
      ${T(28, 96, tk.label, { size: 32, weight: 900, fill: tk.on, spacing: -1 })}
      ${T(30, 124, tk.sub, { size: 11, mono: true, fill: tk.on })}
      ${T(W - 38, H / 2 + 10, '→', { size: 30, weight: 900, fill: tk.on, anchor: 'middle' })}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><style>${fontCss(body)}</style></defs>${body}</svg>`;
  };
});

for (const [n, fn] of Object.entries(cards)) writeFileSync(join(OUT, `${n}.svg`), fn());

// ---- README ----
const img = (n, w, alt, href) => { const i = `<img src="profile/dist/riso/${n}.svg" width="${w}" alt="${esc(alt)}">`; return href ? `<a href="${esc(href)}">${i}</a>` : i; };
const md = `<!-- GENERATED by profile/src/build-riso.mjs from profile/data.json. Edit those, not this file. -->

<div align="center">${[
  img('hero', '100%', `${data.name}, ${data.role}`, data.site),
  img('numbers', '100%', `${fmt(g.total)} contributions, ${g.repos} public repos, ${g.longest}-day streak`, `https://github.com/${data.login}`),
  img('t-projects', '100%', 'Featured projects', `${data.site}/portfolio`),
  projects.map((p) => img(`p-${p.id}`, '33.33%', `${p.name}: ${p.desc}`, p.url)).join(''),
  img('t-about', '100%', 'Experience'),
  img('experience', '50%', data.experience.map((e) => `${e.role} at ${e.company}`).join('; '), data.linkedin) + img('education', '50%', `${data.education.school}, ${data.education.detail}`, data.site),
  img('stack', '100%', 'Stack: ' + data.terminal.stack.join(', ')),
  img('t-contact', '100%', 'Say hello'),
  TICKETS.map((tk) => img(`ticket-${tk.id}`, '33.33%', tk.label, tk.url)).join(''),
].join('')}</div>
`;
writeFileSync(process.argv.includes('--readme') ? join(ROOT, 'README.md') : P('README-riso.md'), md);
console.log(`riso: ${Object.keys(cards).length} cards`);
