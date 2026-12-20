// Variant D, "GEFFA FEST": the profile as a risograph festival poster.
// Run: node profile/src/build-poster.mjs [--readme]
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGitHub } from './github.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const P = (...p) => join(ROOT, 'profile', ...p);
const data = JSON.parse(readFileSync(P('data.json'), 'utf8'));
const pf = data.poster;
const OUT = P('dist', 'poster');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

// risograph inks
const K = { paper: '#F6EFDF', ink: '#1B1A2E', pink: '#FF48B0', blue: '#0078BF', yellow: '#FFE800', green: '#00A95C', orange: '#FF6C2F', purple: '#765BA7' };
const b64 = (f) => readFileSync(P('assets', 'fonts', f)).toString('base64');
const FONT = `@font-face{font-family:O;font-weight:900;src:url(data:font/woff2;base64,${b64('onest-900.woff2')})}@font-face{font-family:O;font-weight:600;src:url(data:font/woff2;base64,${b64('onest-600.woff2')})}@font-face{font-family:M;src:url(data:font/woff2;base64,${b64('jbmono-500.woff2')})}`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = (n) => n.toLocaleString('en-US');
const T = (x, y, s, { size = 16, fill = K.ink, anchor, weight = 600, mono, spacing, rotate, extra = '' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${mono ? 'M' : 'O'}" font-size="${size}"${mono ? '' : ` font-weight="${weight}"`} fill="${fill}"${anchor ? ` text-anchor="${anchor}"` : ''}${spacing != null ? ` letter-spacing="${spacing}"` : ''}${rotate ? ` transform="rotate(${rotate} ${x} ${y})"` : ''}${extra}>${esc(s)}</text>`;
// misregistered two-ink text: second ink offset and multiplied, like a riso print
const riso = (x, y, s, size, a, b, o = {}) =>
  `<g style="mix-blend-mode:multiply">${T(x + 4, y + 3, s, { size, fill: b, weight: 900, ...o })}</g><g style="mix-blend-mode:multiply">${T(x, y, s, { size, fill: a, weight: 900, ...o })}</g>`;
const width = (s, size) => { let w = 0; for (const c of s) w += c === ' ' ? 0.26 : 'il.,:;\'|!'.includes(c) ? 0.26 : 'MW'.includes(c) ? 0.86 : c >= 'A' && c <= 'Z' ? 0.66 : c >= '0' && c <= '9' ? 0.6 : 0.55; return w * size * 1.08; };

const defs = `<style>${FONT}</style>
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 0.1  0 0 0 0 0.1  0 0 0 0 0.15  0 0 0 0.16 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
  <pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="2.2" fill="${K.blue}"/></pattern>
  <pattern id="dotsP" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.8" fill="${K.pink}"/></pattern>
  <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${K.yellow}"/><stop offset="1" stop-color="${K.orange}"/></linearGradient>`;
const shell = (w, h, body, rx = 28) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}<clipPath id="c"><rect width="${w}" height="${h}" rx="${rx}"/></clipPath></defs><g clip-path="url(#c)"><rect width="${w}" height="${h}" fill="${K.paper}"/>${body}<rect width="${w}" height="${h}" fill="${K.paper}" filter="url(#grain)"/></g></svg>`;
const starburst = (cx, cy, r1, r2, n, fill, rot = 0) => {
  let d = ''; for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1, a = (Math.PI * i) / n + rot; d += `${i ? 'L' : 'M'}${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`; }
  return `<path d="${d}Z" fill="${fill}"/>`;
};

const g = await loadGitHub(data);

// ---------- 1. the poster ----------
function poster() {
  const W = 1000;
  const head = pf.headliners, mid = pf.support;
  const cols = [K.pink, K.blue, K.green, K.orange, K.purple, K.pink];
  // headliners: one per row, alternating sides, sized to fit
  let y = 650; const lines = [];
  head.forEach((p, i) => {
    const name = p.name.toUpperCase();
    const size = Math.min(84, Math.floor(900 / (width(name, 1) || 1)));
    const right = i % 2 === 1, x = right ? 960 : 40, anchor = right ? 'end' : undefined;
    lines.push(riso(x, y, name, size, cols[i], K.yellow, { anchor, spacing: -2 }));
    lines.push(T(x, y + 32, p.note, { size: 16, anchor, fill: K.ink }));
    y += 122;
  });
  // supporting acts: one row, shrunk to fit 920px
  const names = mid.map((p) => p.name.toUpperCase());
  const raw = names.reduce((a, n) => a + width(n, 40), 0) + (names.length - 1) * 44;
  const ss = Math.min(40, Math.floor(40 * 900 / raw));
  let sx = 40; const supRow = names.map((n, i) => {
    const w = width(n, ss);
    const s = `${T(sx, y + 30, n, { size: ss, weight: 900, fill: cols[(i + 2) % cols.length], spacing: -1 })}${i < names.length - 1 ? starburst(sx + w + ss * 0.5, y + 30 - ss * 0.35, ss * 0.28, ss * 0.12, 5, K.ink) : ''}`;
    sx += w + ss * 1.05; return s;
  }).join('');
  y += 78;
  const stack = T(500, y, 'with ' + pf.stack.join(' · '), { size: 17, anchor: 'middle', fill: K.ink });
  const H = y + 190;
  const body = `
    <rect x="620" y="0" width="380" height="470" fill="url(#dots)" opacity="0.55"/>
    <circle cx="760" cy="230" r="190" fill="url(#sun)"/>
    <g style="mix-blend-mode:multiply"><path d="M0 470 Q160 400 320 450 T640 440 T1000 420 L1000 560 L0 560Z" fill="${K.blue}" opacity="0.9"/></g>
    <g style="mix-blend-mode:multiply"><path d="M0 500 Q200 450 380 500 T760 490 T1000 470 L1000 560 L0 560Z" fill="${K.pink}" opacity="0.85"/></g>
    <rect x="0" y="0" width="1000" height="14" fill="${K.pink}"/><rect x="0" y="14" width="1000" height="8" fill="${K.yellow}"/>
    ${T(44, 74, `GITHUB.COM/${data.login.toUpperCase()} PRESENTS`, { size: 14, mono: true, spacing: 3 })}
    ${riso(36, 248, 'GEFFA', 196, K.pink, K.blue, { spacing: -8 })}
    ${riso(44, 360, 'FEST', 120, K.blue, K.pink, { spacing: -4 })}
    ${T(380, 360, `'${String(new Date().getUTCFullYear()).slice(2)}`, { size: 120, weight: 900, fill: K.orange, spacing: -4 })}
    ${T(46, 410, `A one-person festival of software that ships · ${data.name}`, { size: 17, fill: K.ink })}
    <g transform="rotate(12 850 150)">${starburst(850, 150, 92, 70, 16, K.green)}
      ${T(850, 136, 'NOW', { size: 16, weight: 900, anchor: 'middle', fill: K.paper, mono: true, spacing: 3 })}
      ${T(850, 166, 'OPEN FOR', { size: 18, weight: 900, anchor: 'middle', fill: K.paper })}
      ${T(850, 188, 'PROJECTS', { size: 18, weight: 900, anchor: 'middle', fill: K.paper })}
      <animateTransform attributeName="transform" type="rotate" values="12 850 150;6 850 150;12 850 150" dur="4s" repeatCount="indefinite"/></g>
    ${T(500, 548, '★  HEADLINERS  ★', { size: 15, mono: true, spacing: 6, anchor: 'middle', fill: K.paper })}
    ${lines.join('')}
    ${supRow}
    ${stack}
    <rect x="0" y="${H - 150}" width="1000" height="150" fill="${K.ink}"/>
    ${T(40, H - 104, 'MAIN STAGE', { size: 13, mono: true, spacing: 3, fill: K.yellow })}
    ${T(40, H - 72, `${data.experience[0].role} @ ${data.experience[0].company}`, { size: 22, weight: 900, fill: K.paper })}
    ${T(40, H - 42, 'Previously ' + data.experience.slice(1).map((e) => e.company).join(', '), { size: 14, fill: K.paper })}
    ${T(960, H - 104, 'SCHOOL', { size: 13, mono: true, spacing: 3, fill: K.pink, anchor: 'end' })}
    ${T(960, H - 72, data.education.school, { size: 22, weight: 900, fill: K.paper, anchor: 'end' })}
    ${T(960, H - 42, `${data.education.degree} · ${data.education.detail}`, { size: 14, fill: K.paper, anchor: 'end' })}`;
  return shell(W, H, body);
}

// ---------- 2. festival in numbers ----------
function numbers() {
  const W = 1000, H = 330;
  const tiles = [
    { v: fmt(g.total), k: 'contributions, all time', c: K.pink, on: K.paper },
    { v: fmt(g.repos), k: 'public repositories', c: K.blue, on: K.paper },
    { v: `${g.longest} days`, k: 'longest daily streak', c: K.yellow, on: K.ink },
    { v: g.langs[0]?.name ?? '-', k: 'most used language', c: K.green, on: K.paper },
  ];
  const tw = 220, gap = 20;
  const t = tiles.map((x, i) => {
    const tx = 40 + i * (tw + gap), rot = [-2, 1.5, -1, 2][i];
    const size = Math.min(54, Math.floor((tw - 44) / width(x.v, 1)));
    return `<g transform="rotate(${rot} ${tx + tw / 2} 190)"><rect x="${tx}" y="110" width="${tw}" height="170" rx="20" fill="${x.c}"/>
      ${T(tx + 22, 200, x.v, { size, weight: 900, fill: x.on, spacing: -1.5 })}
      ${T(tx + 22, 252, x.k, { size: 15, fill: x.on })}</g>`;
  }).join('');
  const max = Math.max(1, ...g.months.map((m) => m.count));
  const bars = g.months.map((m, i) => { const h = 6 + (m.count / max) * 44; return `<rect x="${640 + i * 26}" y="${74 - h}" width="18" height="${h}" rx="4" fill="${[K.pink, K.blue, K.orange, K.green][i % 4]}"/>`; }).join('');
  const body = `${riso(40, 76, 'THE NUMBERS', 50, K.ink, K.pink, { spacing: -1 })}
    ${bars}${T(960, 96, `+${fmt(g.year)} in the last 12 months`, { size: 13, mono: true, anchor: 'end' })}
    ${t}`;
  return shell(W, H, body);
}

// ---------- 3. tickets ----------
const TICKETS = [
  { id: 'portfolio', label: 'PORTFOLIO', sub: data.site.replace('https://', ''), url: data.site, c: K.pink, on: K.paper },
  { id: 'linkedin', label: 'LINKEDIN', sub: 'yodhimas-geffananda', url: data.linkedin, c: K.blue, on: K.paper },
  { id: 'email', label: 'EMAIL ME', sub: data.email, url: `mailto:${data.email}`, c: K.yellow, on: K.ink },
];
function ticket(tk, i) {
  const W = 333, H = 150;
  const body = `<path d="M8 8 H${W - 8} V${H / 2 - 16} a16 16 0 0 0 0 32 V${H - 8} H8 V${H / 2 + 16} a16 16 0 0 0 0 -32 Z" fill="${tk.c}"/>
    <line x1="${W - 70}" y1="18" x2="${W - 70}" y2="${H - 18}" stroke="${tk.on}" stroke-dasharray="5 5" opacity="0.6"/>
    ${T(30, 46, `ADMIT ONE · No. 00${i + 1}`, { size: 11, mono: true, spacing: 2, fill: tk.on })}
    ${T(28, 96, tk.label, { size: 32, weight: 900, fill: tk.on, spacing: -1 })}
    ${T(30, 124, tk.sub, { size: 11, mono: true, fill: tk.on })}
    ${T(W - 38, H / 2 + 10, '→', { size: 30, weight: 900, fill: tk.on, anchor: 'middle' })}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${body}</svg>`;
}

// ---------- write ----------
writeFileSync(join(OUT, 'poster.svg'), poster());
writeFileSync(join(OUT, 'numbers.svg'), numbers());
TICKETS.forEach((tk, i) => writeFileSync(join(OUT, `ticket-${tk.id}.svg`), ticket(tk, i)));

const all = [...pf.headliners, ...pf.support];
const md = `<!-- GENERATED by profile/src/build-poster.mjs from profile/data.json. Edit those, not this file. -->

<div align="center">
<a href="${data.site}"><img src="profile/dist/poster/poster.svg" width="100%" alt="${esc(`GEFFA FEST: ${data.name}, ${data.role}. Projects: ${all.map((p) => p.name).join(', ')}.`)}"></a>
<a href="https://github.com/${data.login}"><img src="profile/dist/poster/numbers.svg" width="100%" alt="${esc(`${fmt(g.total)} contributions, ${g.repos} public repos, ${g.longest}-day streak`)}"></a>
${TICKETS.map((tk) => `<a href="${esc(tk.url)}"><img src="profile/dist/poster/ticket-${tk.id}.svg" width="33%" alt="${tk.label}"></a>`).join('')}

<sub>${all.filter((p) => p.url).map((p) => `<a href="${p.url}">${p.name}</a>`).join(' · ')}</sub>
</div>
`;
writeFileSync(process.argv.includes('--readme') ? join(ROOT, 'README.md') : P('README-poster.md'), md);
console.log('poster built');
