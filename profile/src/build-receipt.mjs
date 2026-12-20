// Variant C, "struk belanja": the whole profile as one shop receipt.
// Run: node profile/src/build-receipt.mjs [--readme]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGitHub } from './github.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const P = (...p) => join(ROOT, 'profile', ...p);
const data = JSON.parse(readFileSync(P('data.json'), 'utf8'));
const rc = data.receipt;
const OUT = P('dist', 'receipt');
mkdirSync(OUT, { recursive: true });

const b64 = (f) => readFileSync(P('assets', 'fonts', f)).toString('base64');
const FONT = `@font-face{font-family:M;src:url(data:font/woff2;base64,${b64('jbmono-500.woff2')})}@font-face{font-family:O;font-weight:900;src:url(data:font/woff2;base64,${b64('onest-900.woff2')})}`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fmt = (n) => n.toLocaleString('en-US');

const INK = '#1F1D1A', FADED = '#7A746A', PAPER = '#FBF8F1', RED = '#C8312B';
const W = 680, PX = 20, PW = 640, L = PX + 40, R = PX + PW - 40; // text area 560px
const CH = 0.6; // mono char width in em

const g = await loadGitHub(data);
const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const stamp = `${pad(now.getUTCDate())}/${pad(now.getUTCMonth() + 1)}/${now.getUTCFullYear()} ${pad((now.getUTCHours() + 7) % 24)}:${pad(now.getUTCMinutes())} WIB`;

let y = 0; const out = [];
const text = (x, s, { size = 15, fill = INK, anchor, weight, spacing } = {}) =>
  out.push(`<text x="${x}" y="${y}" font-family="${weight ? 'O' : 'M'}" font-size="${size}"${weight ? ` font-weight="${weight}"` : ''} fill="${fill}"${anchor ? ` text-anchor="${anchor}"` : ''}${spacing != null ? ` letter-spacing="${spacing}"` : ''}>${esc(s)}</text>`);
const nl = (h = 24) => (y += h);
const center = (s, o = {}) => text(PX + PW / 2, s, { ...o, anchor: 'middle' });
// left text, dotted leader, right text
function row(left, right, { size = 15, fill = INK, rfill } = {}) {
  const cw = size * CH;
  const maxL = Math.floor((R - L) / cw) - right.length - 2;
  const l = left.length > maxL ? left.slice(0, maxL - 1) + '…' : left;
  const dots = '.'.repeat(Math.max(1, Math.floor((R - L) / cw) - l.length - right.length - 2));
  text(L, l, { size, fill });
  text(L + (l.length + 1) * cw, dots, { size, fill: '#C9C2B6' });
  text(R, right, { size, fill: rfill || fill, anchor: 'end' });
}
const rule = (dash = '4 5') => { nl(18); out.push(`<line x1="${L}" y1="${y - 5}" x2="${R}" y2="${y - 5}" stroke="${INK}" stroke-dasharray="${dash}" opacity="0.55"/>`); nl(14); };
const heading = (s) => { nl(10); text(L, s, { size: 13, fill: FADED, spacing: 2 }); nl(26); };
const wrapMono = (s, size, max) => { const n = Math.floor(max / (size * CH)); const out = []; let cur = ''; for (const w of s.split(' ')) { if ((cur + ' ' + w).trim().length > n) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); } if (cur) out.push(cur); return out; };

// ---- header ----
nl(70);
const logo = `<g transform="translate(${PX + PW / 2 - 22} ${y - 44}) scale(${44 / 515})" fill="${INK}"><path d="M145 0H403V80H183L85 177V300L128 352H300V435H95L0 340V150Z"/><path d="M240 185H515V395L400 515H340V458L430 370V265H240Z"/></g>`;
out.push(logo);
nl(48); center(rc.store, { size: 34, weight: 900, spacing: 1 });
nl(26); center(data.role.toUpperCase(), { size: 13, spacing: 2 });
nl(20); center(data.site.replace('https://', '') + ' · github.com/' + data.login, { size: 12, fill: FADED });
rule('2 0');
row('No. ' + rc.number, stamp, { size: 13 });
nl(22); row('Cashier: ' + data.name.split(' ')[0], 'Status: OPEN FOR WORK', { size: 13, rfill: '#1D7A46' });
rule();

// ---- items: projects ----
heading('ITEMS PURCHASED');
rc.projects.forEach((p, i) => {
  row(`1x ${p.name}`, p.status, { size: 15 });
  nl(20);
  for (const ln of wrapMono(p.note, 12, R - L - 28)) { text(L + 28, ln, { size: 12, fill: FADED }); nl(18); }
  nl(8);
});
rule();

// ---- github numbers ----
heading('GITHUB SUMMARY');
const lines = [
  ['Public repositories', fmt(g.repos)],
  ['Pull requests', fmt(g.prs)],
  ['Longest streak', `${g.longest} days`],
  ['Most used language', g.langs[0]?.name ?? '-'],
  ['Contributions, last 12 months', `+${fmt(g.year)}`],
];
for (const [k, v] of lines) { row(k, v); nl(24); }
nl(-6); rule('2 0');
nl(8); const totalY = y; text(L, 'TOTAL CONTRIBUTIONS', { size: 18 }); text(R, fmt(g.total), { size: 30, weight: 900, anchor: 'end' });
nl(16); out.push(`<line x1="${L}" y1="${y}" x2="${R}" y2="${y}" stroke="${INK}"/><line x1="${L}" y1="${y + 4}" x2="${R}" y2="${y + 4}" stroke="${INK}"/>`);
nl(14); rule();

// ---- paid with: stack ----
heading('PAID WITH (TECH STACK)');
{ const n = Math.floor((R - L) / (14 * CH)); const ls = []; let cur = ''; for (const it of rc.stack) { const nx = cur ? cur + ' · ' + it : it; if (nx.length > n) { ls.push(cur); cur = it; } else cur = nx; } ls.push(cur); for (const ln of ls) { text(L, ln, { size: 14 }); nl(22); } }
rule();

// ---- experience ----
heading('EXPERIENCE & EDUCATION');
for (const e of data.experience) { row(e.company, e.period, { size: 14 }); nl(18); text(L + 28, e.role, { size: 12, fill: FADED }); nl(26); }
row(data.education.school, data.education.detail, { size: 14 }); nl(18); text(L + 28, data.education.degree, { size: 12, fill: FADED }); nl(26);
row('★ ' + data.education.awards[0], '', { size: 14 }); nl(8);
rule();

// ---- footer ----
nl(20); center('*** TERIMA KASIH ***', { size: 20, weight: 900, spacing: 2 });
nl(22); center('Thank you for visiting. Let us build something.', { size: 13 });
nl(20); center(rc.joke, { size: 12, fill: FADED });
nl(30);
const qr = JSON.parse(readFileSync(P('assets', 'qr-site.json'), 'utf8'));
const qs = 132, qx = PX + PW / 2 - qs / 2;
const qrY = y; out.push(`<rect x="${qx - 8}" y="${y - 8}" width="${qs + 16}" height="${qs + 16}" fill="#FFFFFF"/><g transform="translate(${qx} ${y}) scale(${qs / qr.n})"><path d="${qr.p}" fill="${INK}"/></g>`);
nl(qs + 30); center('scan for portfolio', { size: 12, fill: FADED });
nl(34);
// barcode from the contribution counts of the last 60 days
const bars = g.days.slice(-60); let bx = L + 60;
const bw = (R - L - 120) / bars.length;
out.push(bars.map((d, i) => `<rect x="${(bx + i * bw).toFixed(1)}" y="${y - 16}" width="${(bw * (d.contributionCount ? 0.75 : 0.3)).toFixed(1)}" height="54" fill="${INK}"/>`).join(''));
nl(58); center(`${data.login.toUpperCase()}-${g.total}-${g.repos}-${g.longest}`, { size: 12, spacing: 3 });
nl(46);

const H = y + 30;
// red stamp over the total
const stampSvg = `<g transform="translate(${L} ${qrY + 30}) rotate(-12)" opacity="0.78"><rect width="150" height="50" rx="6" fill="none" stroke="${RED}" stroke-width="3"/><rect x="5" y="5" width="140" height="40" rx="4" fill="none" stroke="${RED}"/><text x="75" y="34" font-family="O" font-weight="900" font-size="23" fill="${RED}" text-anchor="middle" letter-spacing="3">SHIPPED</text></g>`;
const paperPath = `M${PX} 26 ${Array.from({ length: PW / 16 }, (_, i) => `L${PX + i * 16 + 8} 18 L${PX + i * 16 + 16} 26`).join(' ')} L${PX + PW} ${H - 26} ${Array.from({ length: PW / 16 }, (_, i) => `L${PX + PW - i * 16 - 8} ${H - 18} L${PX + PW - i * 16 - 16} ${H - 26}`).join(' ')} Z`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><style>${FONT}</style>
<filter id="s" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#000" flood-opacity="0.25"/></filter></defs>
<path d="${paperPath}" fill="${PAPER}" filter="url(#s)"/>
${out.join('\n')}
${stampSvg}
</svg>`;
writeFileSync(join(OUT, 'receipt.svg'), svg);

const md = `<!-- GENERATED by profile/src/build-receipt.mjs from profile/data.json. Edit those, not this file. -->

<p align="center"><a href="${data.site}"><img src="profile/dist/receipt/receipt.svg" width="600" alt="${esc(`${data.name}, ${data.role}. ${fmt(g.total)} contributions. Projects: ${rc.projects.map((p) => p.name).join(', ')}.`)}"></a></p>

<p align="center">
  <a href="${data.site}"><b>Portfolio</b></a> ·
  <a href="${data.linkedin}"><b>LinkedIn</b></a> ·
  <a href="mailto:${data.email}"><b>Email</b></a> ·
  ${rc.projects.filter((p) => p.url).map((p) => `<a href="${p.url}">${p.name}</a>`).join(' · ')}
</p>
`;
writeFileSync(process.argv.includes('--readme') ? join(ROOT, 'README.md') : P('README-receipt.md'), md);
console.log(`receipt: ${W}x${H}`);
