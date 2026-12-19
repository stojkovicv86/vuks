/**
 * Crawl graph for the homepage hero (brief, section 4).
 *
 * Runs after every build, on the finished HTML in dist/: nodes are the URLs from sitemap.xml plus
 * every page an internal link points to; lines are internal links. Real data only, so the graph
 * changes on its own when pages or links change.
 *
 * - status: 200 when the build has the page, 3xx when public/_redirects redirects it, 4xx otherwise
 * - crawl order: breadth-first from "/" (English homepage) or "/sr/" (Serbian), over all links
 * - lines drawn: the links the crawl followed first (a tree from that homepage), the other
 *   homepage's links to its own pages, and the language switch between EN and SR pairs. Every line
 *   is a real link; the rest of the menu, footer and in-text links are left out so the two clusters
 *   stay readable
 * - 3D positions: two clusters, EN and SR, each around its homepage
 *
 * The result is written into dist/index.html and dist/sr/index.html: a JSON block for the canvas
 * and a static SVG of the same graph (shown with reduced motion and without JavaScript).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://vukstojkovic.com';
const HOMES = { en: '/', sr: '/sr/' };

function walk(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out);
    else if (e.name === 'index.html') out.push('/' + path.relative(base, path.dirname(p)).split(path.sep).filter(Boolean).map((s) => s + '/').join(''));
  }
  return out;
}

function normalize(href) {
  if (!href) return null;
  let h = href.replace(/&amp;/g, '&');
  if (h.startsWith(SITE)) h = h.slice(SITE.length) || '/';
  if (!h.startsWith('/') || h.startsWith('//')) return null; // external, mailto:, #hash, relative
  h = h.split('#')[0].split('?')[0];
  if (!h.endsWith('/')) return null; // files (pdf, xml, images), not pages
  if (/^\/(assets|fonts|_astro|cdn-cgi)\//.test(h)) return null;
  return h;
}

const hrefs = (html) => [...html.matchAll(/<a\b[^>]*?\shref="([^"]*)"/g)].map((m) => normalize(m[1])).filter(Boolean);

function redirects(dist) {
  const f = path.join(dist, '_redirects');
  const map = new Map();
  if (!fs.existsSync(f)) return map;
  for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
    const [from, , code] = line.trim().split(/\s+/);
    if (from && !from.startsWith('#')) map.set(from, Number(code) || 301);
  }
  return map;
}

/** Points spread evenly on a sphere (Fibonacci lattice), deterministic. */
function sphere(n, r) {
  const pts = [];
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = n === 1 ? 0 : 1 - (i / (n - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const t = g * i + 0.6;
    pts.push([Math.cos(t) * rad * r, y * r * 0.82, Math.sin(t) * rad * r]);
  }
  return pts;
}

export function buildGraph(dist) {
  const pages = new Set(walk(dist).filter((p) => p !== '/404/'));
  const smXml = fs.existsSync(path.join(dist, 'sitemap.xml')) ? fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8') : '';
  const sitemap = [...smXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => normalize(m[1])).filter(Boolean);
  const lastmod = new Map([...smXml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map((m) => [normalize(m[1]), m[2].slice(0, 10)]));
  const redir = redirects(dist);

  const all = new Map(); // page -> all internal links
  const langPair = new Map(); // page -> its counterpart in the other language (language switch)
  const alternates = new Map(); // page -> hreflang alternates (x-default left out)
  const noindex = new Set();
  const schemaPages = new Set(); // pages with Organization / Person schema
  for (const p of pages) {
    const html = fs.readFileSync(path.join(dist, ...p.split('/').filter(Boolean), 'index.html'), 'utf8');
    all.set(p, [...new Set(hrefs(html))]);
    alternates.set(p, [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].filter((m) => m[1] !== 'x-default').map((m) => normalize(m[2])).filter((h) => h && h !== p));
    if (/<meta name="robots" content="[^"]*noindex/.test(html)) noindex.add(p);
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      if (/"@type":\s*"(Person|Organization|ProfessionalService|LocalBusiness)"/.test(m[1])) schemaPages.add(p);
    }
    const lang = [...html.matchAll(/<a\b[^>]*class="lang-a"[^>]*href="([^"]*)"|<a\b[^>]*href="([^"]*)"[^>]*class="lang-a"/g)].map((m) => normalize(m[1] || m[2])).find(Boolean);
    if (lang) langPair.set(p, lang);
  }

  const nodes = [...new Set([...sitemap, ...[...all.values()].flat()])].filter((p) => p !== '/404/');
  // stable order: EN homepage first, then by path
  nodes.sort((a, b) => (a === '/' ? -1 : b === '/' ? 1 : a.localeCompare(b)));
  const idx = new Map(nodes.map((p, i) => [p, i]));
  const status = nodes.map((p) => (pages.has(p) ? 200 : redir.has(p) ? redir.get(p) : 404));
  const cluster = (p) => (p.startsWith('/sr/') ? 'sr' : 'en');

  function bfs(root) {
    const order = [], parent = [], seen = new Set([root]);
    const q = [root];
    while (q.length) {
      const p = q.shift();
      order.push(idx.get(p));
      for (const t of all.get(p) ?? []) {
        if (seen.has(t) || !idx.has(t)) continue;
        seen.add(t);
        parent[idx.get(t)] = idx.get(p);
        q.push(t);
      }
    }
    return { order, parent: order.map((i) => (parent[i] ?? -1)) };
  }
  const crawl = { en: bfs(HOMES.en), sr: bfs(HOMES.sr) };

  // lines per language: [a, b, 1] = link the crawl followed, [a, b, 0] = other real link
  const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const edgesFor = (loc) => {
    const edges = new Map();
    const add = (a, b, t) => { if (a !== b && !edges.has(key(a, b))) edges.set(key(a, b), [Math.min(a, b), Math.max(a, b), t]); };
    const { order, parent } = crawl[loc];
    order.forEach((n, k) => { if (parent[k] >= 0) add(parent[k], n, 1); });
    const otherHome = HOMES[loc === 'en' ? 'sr' : 'en'];
    for (const t of all.get(otherHome) ?? []) if (idx.has(t) && cluster(t) === cluster(otherHome)) add(idx.get(otherHome), idx.get(t), 0);
    for (const [p, t] of langPair) if (idx.has(t)) add(idx.get(p), idx.get(t), 0);
    return [...edges.values()];
  };
  const edges = { en: edgesFor('en'), sr: edgesFor('sr') };

  // 3D layout: each cluster around its homepage; pages one click away on an inner shell
  const pos = new Array(nodes.length);
  const centers = { en: [-0.92, 0, 0.05], sr: [0.92, 0, -0.05] };
  for (const c of ['en', 'sr']) {
    const home = HOMES[c];
    const homeLinks = new Set(all.get(home) ?? []);
    const members = nodes.filter((p) => cluster(p) === c && p !== home);
    const inner = members.filter((p) => homeLinks.has(p));
    const outer = members.filter((p) => !homeLinks.has(p));
    const [cx, cy, cz] = centers[c];
    if (idx.has(home)) pos[idx.get(home)] = [cx, cy, cz];
    sphere(inner.length, 0.46).forEach(([x, y, z], i) => (pos[idx.get(inner[i])] = [cx + x, cy + y, cz + z]));
    sphere(outer.length, 0.68).forEach(([x, y, z], i) => (pos[idx.get(outer[i])] = [cx + x, cy + y, cz + z]));
  }
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const checks = siteChecks({ dist, nodes, idx, status, sitemap, lastmod, all, alternates, noindex, schemaPages });
  return {
    checks,
    nodes: nodes.map((p, i) => [p, status[i], ...pos[i].map(r3)]),
    edges,
    crawl,
    total: nodes.length,
    ok: status.filter((s) => s === 200).length,
  };
}

// AI crawlers the robots.txt check looks for (the "{t}" in the AI fact)
const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Meta-ExternalAgent', 'Amazonbot', 'cohere-ai', 'DuckAssistBot'];

/** robots.txt groups: which AI crawlers end up with "Disallow: /". */
function robotsBlocked(dist) {
  const f = path.join(dist, 'robots.txt');
  if (!fs.existsSync(f)) return 0;
  const groups = []; let cur = null, lastUa = false;
  for (const raw of fs.readFileSync(f, 'utf8').split('\n')) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) continue;
    const [k, ...rest] = line.split(':'); const key = k.trim().toLowerCase(), val = rest.join(':').trim();
    if (key === 'user-agent') { if (!lastUa) { cur = { uas: [], disallowAll: false }; groups.push(cur); } cur.uas.push(val.toLowerCase()); lastUa = true; continue; }
    lastUa = false;
    if (cur && key === 'disallow' && val === '/') cur.disallowAll = true;
  }
  const groupFor = (bot) => groups.find((g) => g.uas.includes(bot.toLowerCase())) || groups.find((g) => g.uas.includes('*'));
  return AI_BOTS.filter((b) => groupFor(b)?.disallowAll).length;
}

/**
 * The checks behind the diagnostic symptoms, run on this site: which nodes light up in the graph and
 * the numbers for the "This site" line. Real data from the finished build only.
 */
function siteChecks({ dist, nodes, idx, status, sitemap, lastmod, all, alternates, noindex, schemaPages }) {
  const inSitemap = new Set(sitemap);
  const ids = (list) => [...new Set(list)].filter((p) => idx.has(p)).map((p) => idx.get(p));
  // click depth from the nearer homepage
  const depth = new Map();
  for (const home of Object.values(HOMES)) {
    const q = [[home, 0]], seen = new Set([home]);
    while (q.length) {
      const [p, d] = q.shift();
      if (!depth.has(p) || depth.get(p) > d) depth.set(p, d);
      for (const t of all.get(p) ?? []) if (!seen.has(t)) { seen.add(t); q.push([t, d + 1]); }
    }
  }
  const newest = [...lastmod.values()].sort().at(-1);
  const fresh = sitemap.filter((p) => lastmod.get(p) === newest);
  // hreflang pairs EN-SR and whether the other page points back
  const pairs = new Map();
  for (const [p, alts] of alternates) for (const q of alts) {
    const k = p < q ? `${p} ${q}` : `${q} ${p}`;
    if (!pairs.has(k)) pairs.set(k, { a: p < q ? p : q, b: p < q ? q : p, back: (alternates.get(q) ?? []).includes(p) && alts.includes(q) });
  }
  const pairList = [...pairs.values()].filter((x) => idx.has(x.a) && idx.has(x.b));
  const non200 = nodes.filter((p, i) => status[i] !== 200);
  const smBad = sitemap.filter((p) => status[idx.get(p)] !== 200);
  const outside = nodes.filter((p) => !inSitemap.has(p));
  const schema = [...schemaPages];
  return {
    hl: {
      indexing: ids(fresh),
      hreflang: ids(pairList.flatMap((x) => [x.a, x.b])),
      migration: ids(non200.length ? non200 : sitemap),
      junk: ids(outside),
      ai: ids(schema),
    },
    pairs: pairList.map((x) => [idx.get(x.a), idx.get(x.b)]),
    values: {
      indexing: { date: newest ?? '', n: fresh.length, d: Math.max(0, ...fresh.map((p) => depth.get(p) ?? 0)) },
      hreflang: { n: pairList.length, ok: pairList.filter((x) => x.back).length },
      migration: { r: non200.filter((p) => { const s = status[idx.get(p)]; return s >= 300 && s < 400; }).length, e: non200.filter((p) => status[idx.get(p)] >= 400).length, x: smBad.length, s: sitemap.length },
      junk: { n: outside.length, k: outside.filter((p) => noindex.has(p)).length, list: outside.join(', ') },
      ai: { n: schema.length, b: robotsBlocked(dist), t: AI_BOTS.length },
    },
  };
}

/** Serbian plural forms: one / few / many (1 stranica, 2 stranice, 5 stranica; 11-14 take "many"). */
const srForm = (n, [one, few, many]) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);
/** "{n}" puts a value in; "{n:page|pages}" (EN) or "{n:stranica|stranice|stranica}" (SR) picks the plural form. */
function fillFact(tpl, v) {
  return tpl.replace(/\{(\w+)(?::([^}]+))?\}/g, (m, k, forms) => {
    if (!(k in v)) return m;
    if (!forms) return String(v[k]);
    const f = forms.split('|'), n = Number(v[k]);
    return f.length === 3 ? srForm(n, f) : n === 1 ? f[0] : f[1];
  });
}

/** Same projection as the canvas, at a fixed angle. */
function staticSvg(g, root, edges) {
  const W = 560, H = 440, D = 3.1, F = Math.min(W * 1.05, H * 2.6);
  const ry = 0.55, rx = 0.32;
  const proj = ([x, y, z]) => {
    const x1 = x * Math.cos(ry) - z * Math.sin(ry), z1 = x * Math.sin(ry) + z * Math.cos(ry);
    const y2 = y * Math.cos(rx) - z1 * Math.sin(rx), z2 = y * Math.sin(rx) + z1 * Math.cos(rx);
    const s = F / (z2 + D);
    return [W / 2 + x1 * s, H / 2 + y2 * s, s / (F / D)];
  };
  const P = g.nodes.map((n) => proj(n.slice(2)));
  const f = (v) => Math.round(v * 10) / 10;
  const col = (s) => (s === 200 ? 'var(--ok)' : s >= 300 && s < 400 ? 'var(--warn)' : 'var(--error)');
  const lines = edges.map(([a, b, t]) => `<line x1="${f(P[a][0])}" y1="${f(P[a][1])}" x2="${f(P[b][0])}" y2="${f(P[b][1])}" stroke-opacity="${t ? 0.9 : 0.55}"/>`).join('');
  const order = g.nodes.map((_, i) => i).sort((a, b) => P[a][2] - P[b][2]);
  const dots = order.map((i) => {
    const [x, y, k] = P[i];
    const r = f((i === root ? 6 : 4) * k);
    const ring = i === root ? `<circle data-ring="${i}" cx="${f(x)}" cy="${f(y)}" r="${f(r + 4.5 * k)}" fill="none" stroke="var(--acc)" stroke-width="1.5"/>` : '';
    return `<circle data-i="${i}" cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${col(g.nodes[i][1])}"/>${ring}`;
  }).join('');
  const label = `<text x="${f(P[root][0] + 14)}" y="${f(P[root][1] - 12)}" font-family="var(--font-mono)" font-size="12" fill="var(--ink2)">${g.nodes[root][1]} ${g.nodes[root][0]}</text>`;
  // fit the picture to the graph itself, with room for the home label
  const xs = P.map((q) => q[0]), ys = P.map((q) => q[1]);
  const x0 = Math.min(...xs) - 16, y0 = Math.min(...ys) - 30, x1 = Math.max(...xs, P[root][0] + 90) + 16, y1 = Math.max(...ys) + 16;
  return `<svg viewBox="${f(x0)} ${f(y0)} ${f(x1 - x0)} ${f(y1 - y0)}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" focusable="false"><g stroke="var(--line4)" stroke-width="1">${lines}</g>${dots}${label}</svg>`;
}

export default function crawlGraph() {
  return {
    name: 'crawl-graph',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const dist = fileURLToPath(dir);
        const g = buildGraph(dist);
        for (const [loc, home] of Object.entries(HOMES)) {
          const file = path.join(dist, ...home.split('/').filter(Boolean), 'index.html');
          if (!fs.existsSync(file)) continue;
          let html = fs.readFileSync(file, 'utf8');
          const root = g.nodes.findIndex((n) => n[0] === home);
          const data = { nodes: g.nodes, edges: g.edges[loc], order: g.crawl[loc].order, parent: g.crawl[loc].parent, root, hl: g.checks.hl, pairs: g.checks.pairs };
          const copy = JSON.parse(fs.readFileSync(new URL(`../content/home/${loc}.json`, import.meta.url), 'utf8'));
          const tpl = Object.fromEntries(copy.diagnostic.symptoms.filter((x) => x.fact).map((x) => [x.id, x.fact]));
          const before = html;
          html = html
            .replace(/(<script type="application\/json" id="cg-data">)[^<]*(<\/script>)/, `$1${JSON.stringify(data)}$2`)
            .replace(/(<div class="cg-svg"[^>]*>)(<\/div>)/, `$1${staticSvg(g, root, g.edges[loc])}$2`)
            .replace(/(<span class="dx-fact" data-fact="([\w-]+)"[^>]*>)(<\/span>)/g, (m, open, id, close) => (tpl[id] && g.checks.values[id] ? open + fillFact(tpl[id], g.checks.values[id]) + close : m))
            .replaceAll('{total}', String(g.total))
            .replaceAll('{ok}', String(g.ok));
          if (html === before) throw new Error(`crawl-graph: markers not found in ${file}`);
          fs.writeFileSync(file, html);
        }
        logger.info(`crawl graph: ${g.total} URLs (${g.ok} with 200), ${g.edges.en.length} lines`);
        logger.info(`diagnostic on this site: ${JSON.stringify(g.checks.values)}`);
      },
    },
  };
}
