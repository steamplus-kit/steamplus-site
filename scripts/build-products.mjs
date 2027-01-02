#!/usr/bin/env node
/**
 * build-products.mjs — zero-dependency catalog generator for /products/
 *
 * Pulls all public repos from GitHub org `steamplus-kit` (never includes private repos),
 * merges curated Chinese copy from products/catalog.json, optionally checks live
 * npm packages & GitHub Pages demos, and statically renders products/index.html.
 *
 * Usage:
 *   node scripts/build-products.mjs
 *   node scripts/build-products.mjs --strict-public --wait-minutes 10
 *   node scripts/build-products.mjs --drop-missing
 *
 * Options:
 *   --strict-public      Fail if any of the 7 roadmap repos is not yet public on GitHub.
 *   --drop-missing       Omit roadmap repos that are not public on GitHub (no 404 links).
 *   --wait-minutes <n>   Poll GitHub API up to n minutes for missing roadmap repos first.
 *   GITHUB_TOKEN env     Optional token for higher GitHub API rate limits.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ORG = 'steamplus-kit';
const API_BASE = 'https://api.github.com';
const NEW_REPO_NAMES = [
  'steam-price-alert', 'steam-mcp-server', 'steam-sdk', 'steamplus',
  'steamplus-price-action', 'homebrew-tap', 'steam-replay',
];

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const optVal = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const STRICT_PUBLIC = flag('--strict-public');
const DROP_MISSING = flag('--drop-missing');
const WAIT_MINUTES = Number(optVal('--wait-minutes', '0')) || 0;

const headers = {
  'User-Agent': 'steamplus-site-catalog-builder',
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
};
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function fetchJson(url, timeoutMs = 15000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status} for ${url}: ${text.slice(0, 160)}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function isUrlOk(url) {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': headers['User-Agent'] } });
    clearTimeout(timer);
    return res.status === 200;
  } catch {
    return false;
  }
}

async function fetchAllPublicRepos() {
  const out = [];
  for (let page = 1; page <= 10; page++) {
    const list = await fetchJson(`${API_BASE}/orgs/${ORG}/repos?per_page=100&type=public&page=${page}`);
    if (!Array.isArray(list)) throw new Error('Unexpected GitHub API response: ' + JSON.stringify(list).slice(0, 200));
    out.push(...list.filter(r => r && r.private === false));
    if (list.length < 100) break;
  }
  return out;
}

function findMissingNew(repos) {
  const names = new Set(repos.map(r => r.name));
  return NEW_REPO_NAMES.filter(n => !names.has(n));
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'products/catalog.json'), 'utf8'));
const template = fs.readFileSync(path.join(ROOT, 'products/template.html'), 'utf8');

let apiRepos = await fetchAllPublicRepos();
let missingNew = findMissingNew(apiRepos);

if (missingNew.length && WAIT_MINUTES > 0) {
  const deadline = Date.now() + WAIT_MINUTES * 60_000;
  while (missingNew.length && Date.now() < deadline) {
    console.log(`[wait] ${missingNew.length} roadmap repos not yet public: ${missingNew.join(', ')} — retrying in 25s...`);
    await sleep(25_000);
    try {
      apiRepos = await fetchAllPublicRepos();
      missingNew = findMissingNew(apiRepos);
    } catch (err) {
      console.warn('[wait] GitHub API poll failed:', err.message);
    }
  }
  if (!missingNew.length) console.log('[wait] All 7 roadmap repos are now public on GitHub!');
}

if (missingNew.length && STRICT_PUBLIC) {
  console.error(`[error] Roadmap repos missing from public org repos: ${missingNew.join(', ')}`);
  process.exit(1);
}

// Build merged repo map keyed by exact GitHub name (case-sensitive preserved from API)
const apiByName = new Map(apiRepos.map(r => [r.name, r]));
const apiByLower = new Map(apiRepos.map(r => [r.name.toLowerCase(), r]));

const merged = [];
const seenNames = new Set();

// 1. Curated catalog order (iterate catalog.repos entries sorted by order)
const curatedEntries = Object.entries(catalog.repos).sort((a, b) => (a[1].order || 999) - (b[1].order || 999));
for (const [curatedKey, cur] of curatedEntries) {
  const api = apiByName.get(curatedKey) || apiByLower.get(curatedKey.toLowerCase());
  if (api) {
    if (api.private) continue;
    if (seenNames.has(api.name)) continue;
    seenNames.add(api.name);
    merged.push({ api, cur });
  } else if (cur.isNew && NEW_REPO_NAMES.includes(curatedKey)) {
    if (DROP_MISSING || STRICT_PUBLIC) {
      console.warn(`[skip] Omitting non-public roadmap repo ${curatedKey} to avoid dead links`);
      continue;
    }
    if (missingNew.includes(curatedKey)) {
      const fallback = { ...cur, language: (catalog.newRepos[curatedKey] || {}).language || 'TypeScript', stars: 0, license: 'MIT', description: '' };
      console.warn(`[warn] Roadmap repo not yet public on GitHub, using preview card: ${curatedKey}`);
      seenNames.add(curatedKey);
      merged.push({ api: null, cur, fallback, name: curatedKey });
    }
  } else {
    console.warn(`[warn] Curated repo ${curatedKey} not found in public org repos; omitted.`);
  }
}

// 2. Any other public org repos not yet in catalog.json — never omit public repos!
for (const api of apiRepos) {
  if (seenNames.has(api.name) || seenNames.has(api.name.toLowerCase())) continue;
  const cur = {
    category: 'community', order: 900,
    tagline: api.description || `${api.name} — steamplus-kit 开源仓库`,
    desc: api.description || '该公开仓库由 steamplus-kit 组织开源维护，点击源码仓库查看 README、代码与发布版本。',
    tags: [],
  };
  console.warn(`[auto] Adding public repo not in catalog.json to community category: ${api.name}`);
  merged.push({ api, cur });
  seenNames.add(api.name);
}

const langColors = {
  JavaScript: '#f1e05a', TypeScript: '#58a6ff', Go: '#38bdf8', Python: '#60a5fa',
  Rust: '#f59e0b', HTML: '#fb7185', Ruby: '#f43f5e', CSS: '#a78bfa', Shell: '#5eead4',
};

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Pre-resolve npm package & demo URLs
const npmNames = new Set();
const demoChecks = new Set();
for (const item of merged) {
  if (item.cur.npmPackage) npmNames.add(item.cur.npmPackage);
  if (item.cur.demoUrl && item.cur.demoCheck === 'http') demoChecks.add(item.cur.demoUrl);
}
const npmAvailability = new Map();
const demoAvailability = new Map();
await Promise.all([
  ...[...npmNames].map(async pkg => {
    npmAvailability.set(pkg, await isUrlOk(`https://registry.npmjs.org/${encodeURIComponent(pkg)}`));
  }),
  ...[...demoChecks].map(async url => {
    demoAvailability.set(url, await isUrlOk(url));
  }),
]);

const catLabels = new Map(catalog.categories.map(c => [c.id, c.label]));
let totalStars = 0;

const shortCatLabels = {
  core: '核心扩展', scripts: '脚本数据', deals: '促销推送', ai: 'AI 基建',
  templates: '模板工具', replay: '回顾工具', desktop: '桌面应用', community: '分发社区',
};
const shortDemoLabels = {
  '安装与使用指南': '安装指南', 'GitHub Pages': '在线体验', '查看源码': '源码仓库',
};

function shortDemoLabel(label) {
  if (shortDemoLabels[label]) return shortDemoLabels[label];
  return String(label || '在线体验').replace(/↗\s*$/, '').trim();
}

const repoIconSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>';
const githubMarkSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.09 3.29 9.4 7.86 10.92.58.11.79-.25.79-.56 0-.27-.01-1.17-.02-2.12-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.75 2.69 1.25 3.35.95.1-.74.4-1.25.72-1.53-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.16-1.18 3.16-1.18.63 1.58.24 2.75.12 3.04.73.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.38-5.26 5.67.41.36.78 1.06.78 2.14 0 1.54-.01 2.78-.01 3.16 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z"/></svg>';

function renderCard({ api, cur, fallback, name }, idx) {
  const repoName = api ? api.name : name;
  const htmlUrl = (api && api.html_url) || `https://github.com/${ORG}/${repoName}`;
  const language = (api && api.language) || (fallback && fallback.language) || null;
  const stars = api ? (api.stargazers_count || 0) : (fallback ? fallback.stars : 0);
  totalStars += stars;

  const category = catLabels.has(cur.category) ? cur.category : 'community';
  const catLabel = catLabels.get(category) || '分发与社区';
  const shortCat = shortCatLabels[category] || catLabel;
  const rawTags = (cur.tags && cur.tags.length ? cur.tags : []);
  const nonLangTags = rawTags.filter(t => t && t !== language);
  const tags = (nonLangTags.length ? nonLangTags : (language ? [language] : ['开源'])).slice(0, 4);

  let licenseTag = '';
  const apiLicense = api && api.license && api.license.spdx_id;
  if (apiLicense === 'MIT') licenseTag = 'MIT';
  else if (cur.tags && cur.tags.includes('MITNC-1.0')) licenseTag = 'MITNC-1.0';

  const metaBadges = [];
  if (cur.isNew) metaBadges.push('<span class="badge badge-new" title="新基建项目">NEW</span>');
  if (cur.milestone === 'P0') metaBadges.push('<span class="badge badge-p0" title="P0 优先里程碑">P0</span>');
  else if (cur.milestone === 'P1' && cur.isNew) metaBadges.push('<span class="badge badge-p1" title="P1 里程碑">P1</span>');

  const dotColor = langColors[language] || '#8ba5c4';
  const metaLeft = language
    ? `<span class="pc-lang"><span class="lang-dot" style="background:${dotColor}" aria-hidden="true"></span>${esc(language)}</span>`
    : `<span class="pc-lang"><span class="lang-dot" style="background:${dotColor}" aria-hidden="true"></span>多语言</span>`;

  const secondaryLinks = [];
  const demoUrl = (cur.demoUrl && (cur.demoCheck !== 'http' || demoAvailability.get(cur.demoUrl))) ? cur.demoUrl : null;
  if (demoUrl && !demoUrl.startsWith(htmlUrl)) {
    const lbl = shortDemoLabel(cur.demoLabel || '在线体验');
    secondaryLinks.push(`<a class="pc-btn-sub" href="${esc(demoUrl)}" target="_blank" rel="noopener noreferrer" title="${esc(cur.demoLabel || '在线体验')}">${esc(lbl)}</a>`);
  }
  if (cur.rssUrl && secondaryLinks.length < 2) {
    secondaryLinks.push(`<a class="pc-btn-sub" href="${esc(cur.rssUrl)}" target="_blank" rel="noopener noreferrer" title="RSS 订阅源">RSS</a>`);
  }
  if (cur.npmPackage && npmAvailability.get(cur.npmPackage) && secondaryLinks.length < 2) {
    secondaryLinks.push(`<a class="pc-btn-sub" href="https://www.npmjs.com/package/${encodeURIComponent(cur.npmPackage)}" target="_blank" rel="noopener noreferrer" title="npm 包主页">npm</a>`);
  }

  const quickCmdBtn = cur.command
    ? `<button type="button" class="pc-btn-sub pc-quick-cmd pc-copy" data-copy-text="${esc(cur.command)}" title="复制命令：${esc(cur.command)}" aria-label="复制安装命令">复制命令</button>`
    : '';
  // 操作区硬上限 3 项：卡片视图隐藏 pc-quick-cmd（上方命令条已有复制按钮），列表视图显示 pc-quick-cmd 后总数仍 ≤3
  const links = [
    `<a class="pc-btn-main" href="${esc(htmlUrl)}" target="_blank" rel="noopener noreferrer" title="GitHub 仓库：${esc(repoName)}">${githubMarkSvg}<span>源码仓库</span></a>`,
    ...(quickCmdBtn ? [quickCmdBtn] : []),
    ...secondaryLinks,
  ].slice(0, 3);

  const fullTip = cur.desc && cur.desc !== cur.tagline ? `${cur.tagline}\n\n${cur.desc}` : (cur.tagline || '');
  const cmdTip = cur.command ? `${cur.command}${cur.commandNote ? `\n\n说明：${cur.commandNote}` : ''}` : '';

  const cmdHtml = cur.command
    ? `<div class="pc-cmd-wrap"><div class="pc-cmd" title="${esc(cmdTip)}"><span class="pc-prompt" aria-hidden="true">$</span><code>${esc(cur.command)}</code><button type="button" class="pc-copy" data-copy-text="${esc(cur.command)}" aria-label="复制命令">复制</button></div></div>`
    : '';

  const searchHay = [
    repoName, cur.tagline, cur.desc, cur.keywords || '', cur.commandNote || '', language || '', rawTags.join(' '), catLabel, licenseTag,
  ].join(' ').toLowerCase();

  const licenseHtml = licenseTag ? `<span class="pc-license">${esc(licenseTag)}</span>` : '';

  return [
    `      <article class="product-card" id="${esc(repoName)}" data-category="${esc(category)}" data-search="${esc(searchHay)}">`,
    `        <div class="pc-head">`,
    `          <div class="pc-title-row"><span class="pc-repo-icon" aria-hidden="true">${repoIconSvg}</span><h3 class="pc-name"><a href="${esc(htmlUrl)}" target="_blank" rel="noopener noreferrer" title="${esc(repoName)}">${esc(repoName)}</a></h3><span class="badge badge-cat" title="${esc(catLabel)}">${esc(shortCat)}</span></div>`,
    `          <div class="pc-meta">${metaLeft}<span class="pc-stars" aria-label="${stars} 个 GitHub Stars">★ ${stars}</span>${licenseHtml}${metaBadges.length ? `<div class="pc-badges-inline">${metaBadges.join('')}</div>` : ''}</div>`,
    `        </div>`,
    `        <div class="pc-body">`,
    `          <p class="pc-tagline" title="${esc(fullTip)}">${esc(cur.tagline)}</p>`,
    tags.length ? `          <div class="pc-tags">${tags.map(t => `<span class="pc-tag">${esc(t)}</span>`).join('')}</div>` : '',
    cmdHtml ? `          ${cmdHtml}` : '',
    `        </div>`,
    `        <div class="pc-actions">${links.join('')}</div>`,
    `      </article>`,
  ].filter(Boolean).join('\n');
}

const cardsHtml = merged.map(renderCard).join('\n');
const nonAllCats = catalog.categories.filter(c => c.id !== 'all');
const categoryButtons = catalog.categories.map((c, idx) => {
  const count = c.id === 'all' ? merged.length : merged.filter(x => (x.cur.category || 'community') === c.id).length;
  return `<button type="button" class="cat-btn" data-cat="${esc(c.id)}" aria-pressed="${idx === 0 ? 'true' : 'false'}">${esc(c.label)}<span class="cat-count" aria-hidden="true">${count}</span></button>`;
}).join('\n            ');

const dateStr = new Date().toISOString().slice(0, 10);
const html = template
  .replaceAll('{{CARDS_HTML}}', cardsHtml)
  .replaceAll('{{CATEGORY_BUTTONS}}', categoryButtons)
  .replaceAll('{{TOTAL_COUNT}}', String(merged.length))
  .replaceAll('{{CATEGORY_COUNT}}', String(nonAllCats.length))
  .replaceAll('{{TOTAL_STARS}}', totalStars.toLocaleString('en-US'))
  .replaceAll('{{BUILD_DATE}}', dateStr);

fs.writeFileSync(path.join(ROOT, 'products/index.html'), html, 'utf8');

const metaOut = {
  generatedAt: new Date().toISOString(),
  org: ORG,
  totalRepos: merged.length,
  totalStars,
  categoryCount: nonAllCats.length,
  missingNewRepos: missingNew,
  publicRepoNames: merged.map(m => (m.api ? m.api.name : m.name)),
};
fs.writeFileSync(path.join(ROOT, 'products/catalog-data.json'), JSON.stringify(metaOut, null, 2) + '\n', 'utf8');

console.log(`Built products/index.html: ${merged.length} public repos, ${nonAllCats.length} categories, total stars ${totalStars}.`);
if (npmAvailability.size) {
  console.log('npm availability:', Object.fromEntries(npmAvailability));
}
if (demoAvailability.size) {
  console.log('demo HTTP check:', Object.fromEntries(demoAvailability));
}
