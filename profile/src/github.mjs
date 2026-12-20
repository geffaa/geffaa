import { execSync } from 'node:child_process';
const token = process.env.GITHUB_TOKEN || (() => { try { return execSync('gh auth token').toString().trim(); } catch { return ''; } })();
async function gql(query, variables = {}) {
  const r = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) });
  const j = await r.json();
  if (j.errors) throw new Error(JSON.stringify(j.errors));
  return j.data;
}
export async function loadGitHub(data) {
  const login = data.login;
  const u = (await gql(`query($l:String!){user(login:$l){createdAt followers{totalCount} pullRequests{totalCount} merged:pullRequests(states:MERGED){totalCount}}}`, { l: login })).user;
  const days = []; const years = {};
  const now = new Date();
  for (let y = new Date(u.createdAt).getUTCFullYear(); y <= now.getUTCFullYear(); y++) {
    const to = y === now.getUTCFullYear() ? now.toISOString() : `${y}-12-31T23:59:59Z`;
    const d = await gql(`query($l:String!,$f:DateTime!,$t:DateTime!){user(login:$l){contributionsCollection(from:$f,to:$t){totalCommitContributions
      contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`, { l: login, f: `${y}-01-01T00:00:00Z`, t: to });
    const cc = d.user.contributionsCollection;
    years[y] = cc.contributionCalendar.totalContributions;
    for (const w of cc.contributionCalendar.weeks) for (const day of w.contributionDays) days.push(day);
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  const today = now.toISOString().slice(0, 10);
  const past = days.filter((d) => d.date <= today);
  let longest = 0, run = 0;
  for (const d of past) { run = d.contributionCount ? run + 1 : 0; longest = Math.max(longest, run); }
  let current = 0;
  for (let i = past.length - 1; i >= 0; i--) { if (past[i].contributionCount) current++; else if (i === past.length - 1) continue; else break; }
  // last 12 months
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const m = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = m.toISOString().slice(0, 7);
    months.push({ key, label: m.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })[0], count: past.filter((d) => d.date.startsWith(key)).reduce((a, d) => a + d.contributionCount, 0) });
  }
  const repos = []; let after = null;
  do {
    const r = (await gql(`query($l:String!,$a:String){user(login:$l){repositories(ownerAffiliations:OWNER,privacy:PUBLIC,first:100,after:$a,orderBy:{field:PUSHED_AT,direction:DESC}){
      pageInfo{hasNextPage endCursor} nodes{name description url pushedAt isFork isArchived stargazerCount primaryLanguage{name color}
      languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name color}}}}}}}`, { l: login, a: after })).user.repositories;
    repos.push(...r.nodes); after = r.pageInfo.hasNextPage ? r.pageInfo.endCursor : null;
  } while (after);
  const own = repos.filter((r) => !r.isFork);
  const langs = {};
  for (const r of own) for (const e of r.languages.edges) {
    const n = e.node.name;
    if (['HTML', 'CSS', 'SCSS', 'Dockerfile', 'Makefile', 'Shell', 'Procfile', 'Batchfile', 'Blade'].includes(n)) continue;
    (langs[n] ||= { name: n, color: e.node.color || '#888', size: 0 }).size += e.size;
  }
  return {
    total: Object.values(years).reduce((a, b) => a + b, 0), since: Math.min(...Object.keys(years)),
    days: past, active: past.slice(-365).filter((d) => d.contributionCount).length, year: months.reduce((a, m) => a + m.count, 0), months, longest, current,
    repos: own.length, stars: own.reduce((a, r) => a + r.stargazerCount, 0), prs: u.pullRequests.totalCount, merged: u.merged.totalCount, followers: u.followers.totalCount,
    langs: Object.values(langs).sort((a, b) => b.size - a.size),
    recent: own.filter((r) => r.description && !r.isArchived && !data.excludeRepos.includes(r.name)).slice(0, 6),
  };
}

