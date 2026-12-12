// Everything that lets Google (and WhatsApp, Facebook, X) find and describe the site. Runs at the end of build.cjs:
//   - a meta description, canonical address and share card on every page
//   - og-image.png (the picture shown when a link is shared), drawn here with no tools needed
//   - robots.txt and sitemap.xml
//   - one page of its own for every scored product (/products/<name>), written from the platform's data at build time,
//     so "is Chocos healthy for kids" has a page to land on
const fs = require('fs'), path = require('path'), zlib = require('zlib');

const SITE = 'https://www.kidposhan.in';
const PLATFORM = 'https://kidposhan-platform.mailus-pixiedust.workers.dev';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PAGE_META = {
  'index.html': { path: '/', title: null, desc: "Poshan Score rates kids' food and recipes out of 100 for your child's age, from sugar, salt, saturated fat, fibre, protein and the ingredient list. Independent: no brand pays to be here." },
  'age-metrics.html': { path: '/age-metrics', desc: "How the Poshan Score works: ten yes-or-no checks, worked out for every ICMR-NIN age group, from 6 months to adults, from ICMR-NIN, WHO and FSSAI references. Every threshold and source is listed." },
  'meal-ideas.html': { path: '/meal-ideas', desc: "Recipe ideas for children by age, meal, season and food preference (veg, Jain, non-veg), each with a Poshan Score out of 100. Save the ones you like and plan the week." },
  'products.html': { path: '/products', desc: "Packaged foods for kids scored out of 100 for your child's age: cereals, noodles, biscuits, ready mixes and more. See the sugar, salt and fibre behind each score." },
  'scan.html': { path: '/scan', desc: "Scan the barcode on any packaged food and see its Poshan Score for your child's age. If we do not know the pack yet, photograph the front and back and we will score it." },
  'why-we-do-this.html': { path: '/why-we-do-this', desc: "Why we built the Poshan Score: a plain, independent way to read what is really on the back of a pack, scored for each age group from 6 months to adults." },
  'built-with-parents.html': { path: '/built-with-parents', desc: 'Poshan Score is a beta built with parents: where the numbers come from, what not yet checked means, and how to add a pack or report a mistake.' },
  'privacy.html': { path: '/privacy', desc: 'How KidPoshan handles your name and mobile number: what we keep, why, and how to have it removed.' },
};

function withMeta(html, { url, title, desc, type = 'website' }) {
  if (/<meta[^>]+name=["']description["']/i.test(html)) return html;
  const t = title || (html.match(/<title>([^<]*)<\/title>/i) || [, 'Poshan Score'])[1];
  const tags = [
    `<meta name="description" content="${esc(desc)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta property="og:type" content="${type}">`,
    `<meta property="og:site_name" content="Poshan Score by KidPoshan">`,
    `<meta property="og:title" content="${esc(t)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${SITE}/og-image.png">`,
    `<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(t)}">`,
    `<meta name="twitter:description" content="${esc(desc)}">`,
    `<meta name="twitter:image" content="${SITE}/og-image.png">`,
  ].join('\n');
  return html.replace(/<\/title>/i, (m) => m + '\n' + tags);
}

// ---- a 1200x630 share picture, drawn pixel by pixel (5x7 letters, no fonts or libraries) ----
const FONT = {
  A: '01110,10001,10001,11111,10001,10001,10001', B: '11110,10001,10001,11110,10001,10001,11110', C: '01110,10001,10000,10000,10000,10001,01110', D: '11110,10001,10001,10001,10001,10001,11110',
  E: '11111,10000,10000,11110,10000,10000,11111', F: '11111,10000,10000,11110,10000,10000,10000', G: '01110,10001,10000,10111,10001,10001,01111', H: '10001,10001,10001,11111,10001,10001,10001',
  I: '01110,00100,00100,00100,00100,00100,01110', J: '00111,00010,00010,00010,00010,10010,01100', K: '10001,10010,10100,11000,10100,10010,10001', L: '10000,10000,10000,10000,10000,10000,11111',
  M: '10001,11011,10101,10101,10001,10001,10001', N: '10001,11001,10101,10011,10001,10001,10001', O: '01110,10001,10001,10001,10001,10001,01110', P: '11110,10001,10001,11110,10000,10000,10000',
  Q: '01110,10001,10001,10001,10101,10010,01101', R: '11110,10001,10001,11110,10100,10010,10001', S: '01111,10000,10000,01110,00001,00001,11110', T: '11111,00100,00100,00100,00100,00100,00100',
  U: '10001,10001,10001,10001,10001,10001,01110', V: '10001,10001,10001,10001,10001,01010,00100', W: '10001,10001,10001,10101,10101,10101,01010', X: '10001,10001,01010,00100,01010,10001,10001',
  Y: '10001,10001,01010,00100,00100,00100,00100', Z: '11111,00001,00010,00100,01000,10000,11111',
  0: '01110,10001,10011,10101,11001,10001,01110', 1: '00100,01100,00100,00100,00100,00100,01110', 2: '01110,10001,00001,00010,00100,01000,11111', 3: '11110,00001,00001,01110,00001,00001,11110',
  4: '00010,00110,01010,10010,11111,00010,00010', 5: '11111,10000,11110,00001,00001,10001,01110', 6: '00110,01000,10000,11110,10001,10001,01110', 7: '11111,00001,00010,00100,01000,01000,01000',
  8: '01110,10001,10001,01110,10001,10001,01110', 9: '01110,10001,10001,01111,00001,00010,01100',
  '?': '01110,10001,00001,00010,00100,00000,00100', '.': '00000,00000,00000,00000,00000,01100,01100', ',': '00000,00000,00000,00000,01100,00100,01000', "'": '00100,00100,01000,00000,00000,00000,00000',
  '-': '00000,00000,00000,11111,00000,00000,00000', '/': '00001,00001,00010,00100,01000,10000,10000', ' ': '00000,00000,00000,00000,00000,00000,00000',
};
function crc32(buf) { let c, crc = ~0; for (let i = 0; i < buf.length; i++) { c = (crc ^ buf[i]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return ~crc >>> 0; }
function png(w, h, px) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; px.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function ogImage() {
  const W = 1200, H = 630, px = Buffer.alloc(W * H * 3);
  const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const rect = (x, y, w, h, c) => { const [r, g, b] = hex(c); for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) { const o = (j * W + i) * 3; px[o] = r; px[o + 1] = g; px[o + 2] = b; } };
  const disc = (cx, cy, rad, c) => { const [r, g, b] = hex(c); for (let j = cy - rad; j <= cy + rad; j++) for (let i = cx - rad; i <= cx + rad; i++) if ((i - cx) ** 2 + (j - cy) ** 2 <= rad * rad && i >= 0 && i < W && j >= 0 && j < H) { const o = (j * W + i) * 3; px[o] = r; px[o + 1] = g; px[o + 2] = b; } };
  const text = (str, x, y, s, c) => { let cx = x; for (const ch of str.toUpperCase()) { const g = (FONT[ch] || FONT[' ']).split(','); for (let r = 0; r < 7; r++) for (let k = 0; k < 5; k++) if (g[r][k] === '1') rect(cx + k * s, y + r * s, s, s, c); cx += 6 * s; } };
  const width = (str, s) => str.length * 6 * s - s;
  rect(0, 0, W, H, '#FDFBF6'); rect(0, 0, W, 22, '#3F6B3C'); rect(0, H - 22, W, 22, '#B5790A');
  [['#3F6B3C', 0], ['#B5790A', 1], ['#A6402A', 2], ['#4A3423', 3]].forEach(([c, i]) => rect(80, 80 + i * 34, 120 - i * 14, 26, c));
  text('POSHAN SCORE', 80, 250, 11, '#221A12');
  text('BY KIDPOSHAN', 84, 360, 6, '#6B5D4B');
  text("IS IT HEALTHY FOR YOUR CHILD?", 80, 440, 6, '#3F6B3C');
  text('SCORED OUT OF 100 FOR EVERY AGE', 80, 510, 5, '#6B5D4B');
  disc(1010, 190, 120, '#3F6B3C'); disc(1010, 190, 98, '#FDFBF6'); disc(1010, 190, 91, '#3F6B3C');
  text('100', 1010 - Math.round(width('100', 9) / 2), 190 - 31, 9, '#FDFBF6');
  return png(W, H, px);
}

const AGE_LABEL = { '6-12m': '6–12 months', '1-3y': '1–3 years', '4-6y': '4–6 years', '7-9y': '7–9 years', '10-12y': '10–12 years', '13-15y': '13–15 years', '16-18y': '16–18 years', adult: 'Adults' };
const slugOf = (p) => `${p.id}-${String(p.name || 'product').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '')}`;
// Why a score is held at 40 (Rarely): a treat by kind or by sugar, or one serving far over a daily limit.
const WHAT = { sugar: 'added sugar', sodium: 'salt (sodium)', satfat: 'saturated fat' };
const heldWhy = (x) => !x || !x.held ? '' : x.held_by === 'treat' ? 'Held at 40 because it is a sweet treat: fine now and then, not as a regular food.'
  : Array.isArray(x.held_by) && x.held_by.length ? `Held at 40 because one serving has ${x.held_by.map((h) => `${h.share}% of the day's ${WHAT[h.id] || h.id}`).join(' and ')}.` : 'Held at 40.';
const TIER_COLOR = { Good: '#3F6B3C', OK: '#B5790A', 'Rarely': '#A6402A' };

// Packs of the same kind that score higher, for the page of a pack that is not already Good: up to three, best first, one per brand where it can.
function swapsFor(it, all) {
  const own = Math.round(it.score);
  if (own >= 80 || !it.kind || !it.kind_checked) return [];
  const better = all.filter((x) => x.item.id !== it.id && x.item.kind === it.kind && x.item.kind_checked && Math.round(x.item.score) >= own + 10 && !/\d{8,}/.test(x.item.name))
    .sort((a, b) => b.item.score - a.item.score || String(a.item.name).localeCompare(String(b.item.name)));
  const top = better.filter((x) => x.item.score >= 80).length >= 1 ? better.filter((x) => x.item.score >= 80) : better;
  const seen = new Set(), out = [];
  for (const x of top) { const b = String(x.item.brand || x.item.name).toLowerCase(); if (!seen.has(b)) { seen.add(b); out.push(x); } if (out.length === 3) break; }
  for (const x of top) { if (out.length >= 3) break; if (!out.includes(x)) out.push(x); }
  return out;
}

// the next packs to look at, on every pack page: the same kind of food, best first, one per brand where it can, leaving out the ones already listed as better
function moreFor(it, all, shown = []) {
  if (!it.kind || !it.kind_checked) return [];
  const skip = new Set([it.id, ...shown.map((x) => x.item.id)]), brands = new Set([String(it.brand || it.name).toLowerCase()]), out = [];
  const pool = all.filter((x) => !skip.has(x.item.id) && x.item.kind === it.kind && x.item.kind_checked && !/\d{8,}/.test(x.item.name))
    .sort((a, b) => b.item.score - a.item.score || String(a.item.name).localeCompare(String(b.item.name)));
  for (const x of pool) { const b = String(x.item.brand || x.item.name).toLowerCase(); if (!brands.has(b)) { brands.add(b); out.push(x); } if (out.length === 3) break; }
  for (const x of pool) { if (out.length >= 3) break; if (!out.includes(x)) out.push(x); }
  return out;
}
function morePacksHtml(p, more = [], rankHref = null) {
  if (!more.length && !rankHref) return '';
  const low = String(p.kind_label || 'packs').toLowerCase();
  const cards = more.map((x) => `<a class="mt-card" href="/products/${x.slug}">${x.item.image_url ? `<img src="${esc(x.item.image_url)}" alt="" width="240" height="160" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : '<span class="mt-ph"></span>'}<span class="mt-t"><b>${esc(String(x.item.name).split('|')[0].replace(/\s+/g, ' ').trim())}</b><span class="fine">${Math.round(x.item.score)}/100${x.item.brand ? ' · ' + esc(x.item.brand) : ''}</span></span></a>`).join('');
  return `<section class="moretop packs">${cards ? `<h2>More ${esc(low)} to look at</h2><div class="mt-row">${cards}</div>` : ''}${rankHref ? `<p><a class="cta alt" href="${rankHref}">See all ${esc(low)} ranked</a></p>` : ''}</section>`;
}

function productPage(p, slug, extra = {}) {
  const url = `${SITE}/products/${slug}`;
  const score = Math.round(p.score), nm = p.name.split('|')[0].replace(/\s+/g, ' ').trim();
  const title = `Is ${nm} healthy for kids? Poshan Score ${score}/100`;
  const sodium = p.nutrition_per_100g?.sodium_mg, sugar = p.nutrition_per_100g?.added_sugars_g;
  const desc = `${nm} scores ${score} out of 100 (${p.capped ? 'held at OK' : p.band}) on the Poshan Score for ${p.age_label}. See the ten-check breakdown, the sugar, salt, fibre and protein per serving, and the score for every age group from 6 months to adults.`;
  const metrics = (p.metrics || []).map((m) => `<tr><td>${m.n}. ${esc(m.name)}</td><td class="r">${esc(m.reading)}</td><td class="m"><b>${m.score ? 'Yes' : 'No'}</b></td></tr>`).join('');
  const byAge = Object.entries(p.scores_by_age || {}).map(([a, v]) => `<tr><td>${esc(AGE_LABEL[a] || a)}</td><td class="m">${v == null ? 'Not for under 1' : '<b>' + v + '</b>/100'}</td></tr>`).join('');
  const n = p.nutrition_per_100g || {}, fmt = (v, u) => (v === '' || v == null ? 'not printed' : `${v} ${u}`);
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: nm, brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined, image: p.image_url || undefined, category: p.category, description: desc, url };
  let html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<style>
:root{--bg:#FDFBF6;--ink:#221A12;--dim:#6B5D4B;--line:#E7DFCE;--green:#3F6B3C;--card:#fff}
/* one cream look on every page, as on the home page (no dark version) */
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif}
nav{display:flex;align-items:center;gap:14px;padding:12px 18px;border-bottom:1px solid var(--line);flex-wrap:wrap}
nav a{color:var(--ink);text-decoration:none;font-size:14px}nav .brand{font-weight:700;margin-right:auto;white-space:nowrap}
main{max-width:760px;margin:0 auto;padding:22px 18px 60px}
h1{font-size:clamp(26px,6vw,36px);line-height:1.15;margin:6px 0 8px}h2{font-size:20px;margin:30px 0 8px}
.crumb{font-size:13px;color:var(--dim)}.crumb a{color:var(--dim)}
.hero{display:grid;grid-template-columns:140px 1fr;gap:18px;align-items:center;margin:14px 0}
.hero img{width:140px;height:140px;object-fit:contain;background:#fff;border-radius:14px;border:1px solid var(--line)}
.score{display:flex;align-items:center;gap:14px}.score b{width:84px;height:84px;border-radius:50%;display:grid;place-items:center;font-size:32px;color:#fff;background:${TIER_COLOR[p.capped ? 'OK' : p.band] || TIER_COLOR.Good}}
.score span{color:var(--dim);font-size:14px}
table{width:100%;border-collapse:collapse;font-size:14.5px}td{padding:8px 6px;border-bottom:1px solid var(--line);vertical-align:top}td.m{text-align:right;white-space:nowrap}td.r{color:var(--dim)}
.cta{display:inline-block;background:var(--ink);color:var(--bg);padding:11px 20px;border-radius:999px;text-decoration:none;font-weight:600;margin:6px 8px 6px 0}
.cta.alt{background:none;color:var(--ink);border:1.5px solid var(--ink)}
.fine{font-size:13px;color:var(--dim)}
${SHARE_CSS}${MORETOP_CSS}.packs .mt-card img{object-fit:contain;background:#fff}ul.swaps{list-style:none;padding:0;margin:0}ul.swaps li{display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)}ul.swaps li a{font-weight:600}ul.swaps li b{margin-left:auto;min-width:40px;text-align:center;color:#fff;border-radius:999px;padding:3px 10px}
.more{margin:14px 0}.more>summary{list-style:none;cursor:pointer;text-align:center;border:1.5px solid var(--green);color:var(--green);background:var(--card);font-weight:700;border-radius:12px;padding:13px 16px;font-size:16px}.more>summary::-webkit-details-marker{display:none}.more[open]>summary{background:#E3EEDF;color:#2d4f2b}
@media(max-width:520px){.hero{grid-template-columns:96px 1fr}.hero img{width:96px;height:96px}td.r{display:none}}
</style></head><body>
<nav><a class="brand" href="/">Poshan Score <small>by KidPoshan</small></a><a href="/products">Products</a><a href="/meal-ideas">Meal Ideas</a><a href="/age-metrics">Age &amp; Metrics</a></nav>
<main>
<p class="crumb"><a href="/">Home</a> › <a href="/products">Products</a> › ${esc(p.category)}</p>
<h1>Is ${esc(nm)} healthy for kids?</h1>
<div class="hero">${p.image_url ? `<img src="${esc(p.image_url)}" alt="${esc(nm)}" loading="eager" referrerpolicy="no-referrer">` : '<div></div>'}
<div class="score" id="kpscore"><b>${score}</b><div><div><strong>${esc(p.capped ? 'OK (capped)' : p.band)}</strong></div><span>Poshan Score for ${esc(p.age_label)}, out of 100${p.held ? '. ' + esc(heldWhy(p)) : p.capped ? '. Held at OK because one risk check failed.' : ''}</span></div></div></div>
<div id="kpm"></div><div id="kpclaim"></div>
<p>${esc(p.brand ? p.brand + ' · ' : '')}${esc(p.kind_label || '')}${p.pack_size ? ' · ' + esc(p.pack_size) : ''}. Scored ${esc(p.basis || 'per serving')}. The same product scores differently for different ages, because a younger child's daily limit for sugar, salt and saturated fat is smaller.</p>
${extra.swaps && extra.swaps.length ? `<h2>Better-scoring ${esc((p.kind_label || 'packs').toLowerCase())}</h2><p>${esc(nm)} scores ${score} for ${esc(p.age_label)}. These score higher on the same ten checks:</p><ul class="swaps">${extra.swaps.map((x) => `<li><a href="/products/${x.slug}">${esc(String(x.item.name).split('|')[0].replace(/\s+/g, ' ').trim())}</a> <span class="fine">${esc(x.item.brand || '')}</span> <b style="background:${TIER_COLOR[x.item.capped ? 'OK' : x.item.band] || TIER_COLOR.Good}">${Math.round(x.item.score)}</b></li>`).join('')}</ul>` : ''}
${morePacksHtml(p, extra.more, extra.rankHref)}
${shareHtml(SITE, `products/${slug}`, `${nm}: Poshan Score ${score}/100 for ${p.age_label}.`)}
${p.data_source === 'scan' ? '' : buyProduct((p.brand && !String(nm).toLowerCase().includes(String(p.brand).toLowerCase()) ? p.brand + ' ' : '') + nm)}
<p class="fine"><a href="/compare?a=${p.id}">Compare ${esc(nm)} with another pack</a></p>
<details class="more"><summary>See how this score is worked out</summary>
<h2>The score at every age</h2><table>${byAge}</table>
<h2>How the score is worked out: ten checks, each a yes or no</h2><table>${metrics}</table>
<p class="fine">The ten marks add up to a number from 10 to 100, which is stretched to a score from 0 to 100. <a href="/age-metrics">Every threshold and source is on the Age &amp; Metrics page.</a></p>
<h2>On the label (per 100 g)</h2><table>
<tr><td>Protein</td><td class="m">${fmt(n.protein_g, 'g')}</td></tr><tr><td>Fibre</td><td class="m">${fmt(n.fibre_g, 'g')}</td></tr><tr><td>Total sugars</td><td class="m">${fmt(n.sugars_g, 'g')}</td></tr>
<tr><td>Added sugar</td><td class="m">${fmt(n.added_sugars_g, 'g')}</td></tr><tr><td>Saturated fat</td><td class="m">${fmt(n.saturated_fat_g, 'g')}</td></tr><tr><td>Sodium</td><td class="m">${fmt(n.sodium_mg, 'mg')}</td></tr></table>
${p.ingredients && p.ingredients.length ? `<h2>Ingredients</h2><p>${esc(p.ingredients.join(', '))}</p>` : ''}
</details>
<p class="fine"><a href="#" id="kpreport">Report a mistake with this pack</a></p>
<p style="margin-top:22px"><a class="cta" href="/products?open=${p.id}">Change the age and see all workings</a>${p.url && p.data_source !== 'scan' ? (p.data_source === 'openfoodfacts' ? `<a class="cta alt" href="${esc(p.url)}" target="_blank" rel="noopener">Label on Open Food Facts</a>` : `<a class="cta alt" href="${esc(p.url)}" target="_blank" rel="sponsored nofollow noopener">See price on ${esc((p.retailer || 'the seller').replace(/^./, (c) => c.toUpperCase()))}</a>`) : ''}</p>
${p.data_source === 'openfoodfacts' ? `<p class="fine">Label data: <a href="https://world.openfoodfacts.org" rel="noopener">Open Food Facts</a> contributors, under the Open Database Licence${p.added_sugar_estimated ? '. Added sugar is not printed in the database, so total sugars are used, which can make the score a little stricter than the pack deserves' : ''}.</p>` : ''}
<p class="fine">Label values come from the pack's own product page (or Open Food Facts) and are checked before a product is listed. Poshan Score is an independent rating, not a certification, and the age guide is general, not medical advice.</p>
</main>${QR_SCRIPT}<script src="/kp-meter.js"></script><script>(function(){var m=window.kpMeter;if(!m)return;var d=${JSON.stringify({ score, band: p.band, capped: !!p.capped, why: (p.metrics || []).filter((x) => ['sugar', 'sodium', 'satfat', 'trans'].includes(x.id) && x.score <= 3).map((x) => ({ sugar: 'added sugar', sodium: 'sodium', satfat: 'saturated fat', trans: 'trans fat' })[x.id]) })};
document.getElementById('kpm').innerHTML=m({score:d.score,band:d.band,capped:d.capped,why:d.why,legend:true});m.animate(document);var s=document.getElementById('kpscore');if(s)s.style.display='none';var rp=document.getElementById('kpreport');if(rp)rp.onclick=function(e){e.preventDefault();if(window.kpReport)kpReport({product_id:${p.id},barcode:${JSON.stringify(p.barcode || '')},name:${JSON.stringify(nm)}})};
fetch('${PLATFORM}/api/kp/products/${p.id}').then(function(r){return r.json()}).then(function(j){if(j&&j.claim&&window.kpClaimCard)document.getElementById('kpclaim').innerHTML=kpClaimCard(j.claim)}).catch(function(){});})();</script><script src="/kp-visits.js" defer></script><script src="/kp-search.js" defer></script></body></html>`;
  html = withMeta(html, { url, title, desc, type: 'article' });
  return { html, url, title };
}

// ---- recipes: a page for every recipe, and an index page that links to all of them ----
const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
// "how often to eat it", worked out in the platform from how the dish is made (see src/recipes/dietfit.js); separate from the Poshan Score
const HOW = { everyday: ['Everyday', 'Fine most days, with variety'], often: ['Often', 'A few times a week'], sometimes: ['Sometimes', 'About once a week'], occasionally: ['Occasionally', 'A treat, once in a while'] };
const TR_LANGS = { hi: true, bn: false, gu: false };   // languages whose machine-translated ingredients and steps are shown (the others wait until a native speaker has read samples)
const STEPS_I18N = true;        // method steps in Hindi, Bengali and Gujarati: off until the owner has decided about translating the creators' text
const { shareHtml, SHARE_CSS, QR_SCRIPT, buyProduct, shopHtml } = require('./build-extras.cjs');
const SHOW_HOW = true;        // switch on when most recipes have their diet tags
const howLine = (d) => (SHOW_HOW && d.how_often && HOW[d.how_often] ? `<p class="howline"><b>How often:</b> <span class="how how-${d.how_often}">${HOW[d.how_often][0]}${d.how_often_why ? ' · ' + esc(d.how_often_why) : ''}</span> ${HOW[d.how_often][1]}. The Poshan Score shows how one serving does against a child's daily limits; this line is about how the food is made.</p>` : '');
const MEAL_LABEL = { breakfast: 'Breakfast', lunchbox: 'School lunchbox', lunch: 'Lunch', snack_4pm: '4 PM snack', dinner: 'Dinner' };
const DIET_WORD = { veg: 'Vegetarian', jain: 'Jain', egg: 'Egg', nonveg: 'Non-vegetarian' };
const recName = (n) => String(n || 'Recipe').split('|')[0].replace(/\s+/g, ' ').replace(/\s+recipes?\s*$/i, '').trim();
const isoTime = (m) => (m >= 60 ? `PT${Math.floor(m / 60)}H${m % 60 ? (m % 60) + 'M' : ''}` : `PT${m}M`);
const timeWord = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`);
const RECIPE_CSS = `:root{--bg:#FDFBF6;--ink:#221A12;--dim:#6B5D4B;--line:#E7DFCE;--green:#3F6B3C;--card:#fff;--link:#2F5A2C}
/* one cream look on every page, as on the home page (no dark version) */
a{color:var(--link)}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif}
nav{display:flex;align-items:center;gap:14px;padding:12px 18px;border-bottom:1px solid var(--line);flex-wrap:wrap}
nav a{color:var(--ink);text-decoration:none;font-size:14px}nav .brand{font-weight:700;margin-right:auto;white-space:nowrap}
main{max-width:760px;margin:0 auto;padding:22px 18px 60px}
h1{font-size:clamp(26px,6vw,36px);line-height:1.15;margin:6px 0 8px}h2{font-size:20px;margin:28px 0 8px}
.crumb{font-size:13px;color:var(--dim)}.crumb a{color:var(--dim)}
.hero{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;margin:14px 0}
.hero img{width:100%;height:auto;aspect-ratio:760/340;max-height:340px;object-fit:cover;border-radius:16px;border:1px solid var(--line)}
.how{display:inline-block;font-size:13px;font-weight:600;border-radius:999px;padding:2px 10px;background:#E3F0DE;color:#2F5A2C}.how-often{background:#EEF1D8;color:#55600F}.how-sometimes{background:#FBEBC6;color:#7A5200}.how-occasionally{background:#F8E3DC;color:#8F3622}
.howline{margin:12px 0;font-size:14.5px;color:var(--dim)}.howline b{color:var(--ink)}
.facts{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 0}.facts span{border:1px solid var(--line);border-radius:999px;padding:4px 12px;font-size:13.5px;color:var(--dim)}
table{width:100%;border-collapse:collapse;font-size:14.5px}td{padding:8px 6px;border-bottom:1px solid var(--line);vertical-align:top}td.m{text-align:right;white-space:nowrap}
ul.ing{padding-left:20px}ul.ing li{margin:4px 0}ol.steps{padding-left:22px}ol.steps li{margin:8px 0}
.cta{display:inline-block;background:var(--ink);color:var(--bg);padding:11px 20px;border-radius:999px;text-decoration:none;font-weight:600;margin:6px 8px 6px 0}
.cta.alt{background:none;color:var(--ink);border:1.5px solid var(--ink)}
.fine{font-size:13px;color:var(--dim)}.note{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 14px;font-size:14.5px}
.grp h2{margin-top:26px}.grp ul{list-style:none;padding:0;margin:0}.grp li{padding:7px 0;border-bottom:1px solid var(--line);display:flex;gap:10px;align-items:baseline}
.grp li a{color:var(--ink);font-weight:600;text-decoration:none}.grp li small{color:var(--dim);margin-left:auto;text-align:right}.grp li b{display:inline-block;min-width:34px;text-align:center;color:#fff;border-radius:999px;padding:1px 8px;font-size:13px}
@media(max-width:520px){.grp li{flex-wrap:wrap}.grp li small{margin-left:0;width:100%;text-align:left}}`;
const NAV = '<nav><a class="brand" href="/">Poshan Score <small>by KidPoshan</small></a><a href="/recipes">Recipes</a><a href="/products">Products</a><a href="/meal-ideas">Meal Ideas</a><a href="/age-metrics">Age &amp; Metrics</a></nav>';
const bandColor = (band, capped) => TIER_COLOR[capped ? 'OK' : band] || TIER_COLOR.Good;

const MORETOP_CSS = `.moretop{margin:18px 0 8px}.moretop h2{font-size:18px;margin:0 0 10px}.mt-row{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.mt-card{display:flex;flex-direction:column;gap:4px;text-decoration:none;color:var(--ink);border:1px solid var(--line);border-radius:14px;padding:8px;background:var(--card)}.mt-card img,.mt-ph{width:100%;aspect-ratio:3/2;object-fit:cover;border-radius:10px;background:#E3EEDF;display:block}.mt-card b{font-size:14px;line-height:1.3;display:block}.mt-t{display:block}
@media(max-width:560px){.mt-row{grid-template-columns:1fr}.mt-card{flex-direction:row;align-items:center;gap:10px}.mt-card img,.mt-ph{width:96px;flex:none}}`;

function recipePage(d, slug, extra = {}) {
  const url = `${SITE}/recipes/${slug}`, nm = recName(d.name), sc = d.score || {}, score = Math.round(sc.value ?? d.poshan_score);
  const credit = d.source?.name || 'the recipe creator';
  // what the score says for this dish, from its own checks and its score at every age
  const checks = sc.metrics || [], failed = checks.filter((m) => m.score === 0).map((m) => (m.id === 'hfss' ? 'being high in fat, sugar or salt' : m.name.toLowerCase())), passed = checks.filter((m) => m.score === 1).length;
  const ages = Object.entries(d.scores_by_age || {}), top = ages.length ? Math.max(...ages.map(([, v]) => v)) : null, low = ages.length ? Math.min(...ages.map(([, v]) => v)) : null;
  const topAges = ages.filter(([, v]) => v === top).map(([a]) => (AGE_LABEL[a] || a).toLowerCase());
  const val = (id) => { const m = checks.find((x) => x.id === id); return m && m.value != null ? Number(m.value) : null; };
  const nutr = { protein: val('protein'), fibre: val('fibre'), satfat: val('satfat'), sugar: val('sugar'), sodium: val('sodium') };
  const est = sc.kind !== 'exact';
  const faq = [
    [`Is ${nm} healthy for kids?`, `${nm} scores ${score} out of 100 (${sc.capped ? 'OK, held by a risk check' : sc.band}) for ${sc.age_band_label || 'ages 4 to 6'}. It passes ${passed} of the 10 checks${failed.length ? ` and loses points on ${failed.slice(0, 4).join(', ')}` : ''}.${sc.held ? ' ' + heldWhy(sc) : ''}`],
    ...(ages.length > 1 ? [[`What age is ${nm} best for?`, `It scores highest, ${top} out of 100, for ${topAges.slice(0, 3).join(' and ')}${low != null && low < top ? `, and lowest, ${low}, for ${(ages.find(([, v]) => v === low) || [''])[0] ? (AGE_LABEL[(ages.find(([, v]) => v === low) || [''])[0]] || '').toLowerCase() : 'the youngest ages'}` : ''}. The same dish scores differently as a child grows, because the daily limits for sugar, salt and saturated fat grow with them.`]] : []),
    ['How is the Poshan Score worked out?', 'Ten yes-or-no checks on one serving: added sugar, sodium, saturated fat, trans fat, fibre, protein, preservatives, artificial additives, the first ingredient, and whether it is high in fat, sugar or salt. Each passed check is worth 10 points. The limits come from ICMR-NIN 2020, WHO and FSSAI and change with the age.'],
  ];
  const nutrRows = [['Protein', nutr.protein, 'g'], ['Fibre', nutr.fibre, 'g'], ['Saturated fat', nutr.satfat, 'g'], ['Added sugar', nutr.sugar, 'g'], ['Sodium', nutr.sodium, 'mg']].filter((x) => x[1] != null);
  const fitHtml = `${nutrRows.length ? `<h2>Per serving</h2><table>${nutrRows.map(([k, v, u]) => `<tr><td>${k}</td><td class="m">${Math.round(v * 10) / 10} ${u}</td></tr>`).join('')}</table><p class="fine">${est ? 'Estimated from the ingredients' : 'From the recipe page'}, for one serving${d.servings ? ' (the recipe serves ' + esc(String(d.servings).replace(/^\s*(makes|serves|yields?|servings?:?)\s+/i, '')) + ')' : ''}.</p>` : ''}`;
  const moreHtml = `<div class="faq"><h2>Common questions</h2>${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}</div>
${(extra.similar || []).length ? `<h2>More like this</h2><ul class="ing">${extra.similar.map((x) => `<li><a href="/recipes/${x.slug}">${esc(x.name)}</a> <span class="fine">· ${x.score}/100${x.by ? ' · ' + esc(x.by) : ''}</span></li>`).join('')}</ul>` : ''}
${(extra.collections || []).length ? `<h2>More ideas</h2><p>${extra.collections.map((c) => `<a href="/ideas/${c.slug}">${esc(c.h1)}</a>`).join(' · ')}</p>` : ''}`;
  const topMore = (extra.similar || []).length ? `<section class="moretop"><h2>More recipes like this</h2><div class="mt-row">${extra.similar.slice(0, 3).map((x) => `<a class="mt-card" href="/recipes/${x.slug}">${x.img ? `<img src="${esc(x.img)}" alt="" width="240" height="160" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : '<span class="mt-ph"></span>'}<span class="mt-t"><b>${esc(x.name)}</b><span class="fine">${x.score}/100${x.by ? ' · ' + esc(x.by) : ''}</span></span></a>`).join('')}</div></section>` : '';
  const diet = DIET_WORD[d.diet] || '', meals = (d.meals || []).map((o) => MEAL_LABEL[o]).filter(Boolean);
  // search results show about 60 characters: a long name is cut at a word, and a dish that several creators share is told apart by its creator
  let shortNm = nm;
  if (nm.length > 50) {
    shortNm = nm.slice(0, 50).replace(/\s+\S*$/, ''); if (shortNm.lastIndexOf('(') > shortNm.lastIndexOf(')')) shortNm = shortNm.slice(0, shortNm.lastIndexOf('(')).trim();
    // never end on a joining word: "…Stewed Zucchini and" reads as a broken title in Google
    shortNm = shortNm.replace(/(?:[\s,&|\-–:]+(?:and|with|or|of|in|on|the|a|an|for|to|&))+\s*$/i, '').replace(/[\s,&|\-–:]+$/, '');
  }
  const title = `${shortNm}${/recipe/i.test(shortNm) ? '' : ' recipe'} for kids: Poshan Score ${score}/100${d.sharedName ? ` (${credit})` : ''}`;
  const desc = `${nm}${diet ? ', a ' + diet.toLowerCase() + ' recipe' : ''} by ${credit}. It scores ${score} out of 100 (${sc.held ? 'Rarely' : sc.capped ? 'held at OK' : sc.band}) on the Poshan Score for ${sc.age_band_label || 'ages 4–6'}. See the ingredients, the time it takes and the score for every age group, from toddlers to adults.`;
  const byAge = Object.entries(d.scores_by_age || {}).map(([a, v]) => `<tr><td>${esc(AGE_LABEL[a] || a)}</td><td class="m"><b>${v}</b>/100</td></tr>`).join('');
  const ings = (d.ingredients || []).map((i) => i.raw_text).filter((t) => t && !/^(null|undefined|\s)+$/i.test(String(t)));
  const steps = Array.isArray(d.method) ? d.method : [];
  const stepsHtml = (() => {
    if (!steps.length) return '';
    let out = '', open = false, cur = null, n = 0;
    for (const st of steps) {
      n++;
      if (st.section !== cur) { if (open) out += '</ol>'; cur = st.section; if (cur) out += `<h3>${esc(cur)}</h3>`; out += '<ol class="steps">'; open = true; }
      out += `<li id="step-${n}">${esc(st.text)}</li>`;
    }
    return (open ? out + '</ol>' : out);
  })();
  const ld = { '@context': 'https://schema.org', '@type': 'Recipe', name: nm, image: d.image_url ? [d.image_url] : undefined, author: { '@type': 'Person', name: credit }, description: desc, url,
    totalTime: d.total_minutes ? isoTime(d.total_minutes) : undefined, recipeYield: d.servings ? String(d.servings) : undefined, recipeCategory: meals[0] || undefined, recipeIngredient: ings.length ? ings : undefined,
    recipeInstructions: steps.length ? steps.map((st, i) => ({ '@type': 'HowToStep', name: `Step ${i + 1}`, text: st.text, url: `${url}#step-${i + 1}` })) : undefined, isBasedOn: d.source?.url || undefined, keywords: ['kids recipe', 'Poshan Score', diet].filter(Boolean).join(', ') };
  if (nutrRows.length) ld.nutrition = { '@type': 'NutritionInformation', servingSize: 'one serving', ...(nutr.protein != null ? { proteinContent: `${nutr.protein} g` } : {}), ...(nutr.fibre != null ? { fiberContent: `${nutr.fibre} g` } : {}), ...(nutr.satfat != null ? { saturatedFatContent: `${nutr.satfat} g` } : {}), ...(nutr.sodium != null ? { sodiumContent: `${nutr.sodium} mg` } : {}) };
  const ldFaq = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  const ldCrumb = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ name: 'Home', item: SITE + '/' }, { name: 'Recipes', item: SITE + '/recipes' }, ...(extra.mealCrumb ? [{ name: cap1(extra.mealCrumb.h1.replace(/^Healthy /, '')), item: `${SITE}/ideas/${extra.mealCrumb.slug}` }] : []), { name: nm, item: url }].map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.item })) };
  const facts = [d.total_minutes ? '⏱ ' + timeWord(d.total_minutes) : '', d.servings ? 'Serves ' + String(d.servings).replace(/^\s*serves\s*/i, '') : '', diet, ...meals, d.age_min_months ? 'From ' + (d.age_min_months < 12 ? d.age_min_months + ' months' : Math.floor(d.age_min_months / 12) + ' years') : ''].filter(Boolean).map((f) => `<span>${esc(f)}</span>`).join('');
  let html = `<!doctype html>
<html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
${[ld, ldFaq, ldCrumb].map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('')}
<style>${RECIPE_CSS}${SHARE_CSS}${MORETOP_CSS}</style></head><body>
${NAV}
<main>
<p class="crumb"><a href="/">Home</a> › <a href="/recipes">Recipes</a> › ${extra.mealCrumb ? `<a href="/ideas/${extra.mealCrumb.slug}">${esc(cap1(extra.mealCrumb.h1.replace(/^Healthy /, '')))}</a> › ` : ''}${esc(nm)}</p>
<h1>${esc(nm)}</h1>
<p class="fine">Recipe by ${d.source?.url ? `<a href="${esc(d.source.url)}" target="_blank" rel="noopener">${esc(credit)}</a>` : esc(credit)}</p>
${d.image_url ? `<div class="hero"><img src="${esc(d.image_url)}" alt="${esc(nm)}" width="760" height="340" loading="eager" fetchpriority="high" decoding="async" referrerpolicy="no-referrer"><span class="fine">Photo: ${esc(credit)}</span></div>` : ''}
<div class="facts">${facts}</div>
${howLine(d)}
${shareHtml(SITE, `recipes/${slug}`, `${nm}: Poshan Score ${score}/100 for ${sc.age_band_label || 'ages 4–6'}.`)}
${topMore}
<div id="kpm" style="margin:18px 0 6px"></div>
<p>${esc(nm)} scores <b>${score}</b> out of 100 (${esc(sc.capped ? 'OK, held by a risk check' : sc.band)}) for ${esc(sc.age_band_label || 'ages 4–6')}, worked out for one serving.${sc.held ? ' ' + esc(heldWhy(sc)) : ''} The same dish scores differently for different ages, because a younger child's daily limit for sugar, salt and saturated fat is smaller.</p>
${d.kid_note ? `<p class="note">${esc(d.kid_note)}</p>` : ''}
<h2>The score at every age</h2><table>${byAge || '<tr><td>Open the recipe to see the score for your child\'s age.</td></tr>'}</table>
${fitHtml}
${ings.length ? `<h2>Ingredients</h2>${shopHtml(ings, nm, `${SITE}/recipes/${slug}`, d.id)}` : ''}
${stepsHtml ? `<h2>Method</h2>${stepsHtml}<p class="fine">${d.method_by === 'kidposhan' ? `Steps in KidPoshan's own words. Recipe idea from ${esc(credit)}` : `Method by ${esc(credit)}`}${d.source?.url ? `. <a href="${esc(d.source.url)}" target="_blank" rel="noopener">See the original recipe</a>` : ''}.</p>` : (d.source?.url ? `<p><a class="cta alt" href="${esc(d.source.url)}" target="_blank" rel="noopener">See the method on ${esc(credit)}</a></p>` : '')}
${moreHtml}
<p style="margin-top:22px"><a class="cta" href="/meal-ideas#/r/${d.id}">Save it, check it for your child's age and plan your week</a><a class="cta alt" href="/recipes">More recipes</a></p>
<p class="fine">Poshan Score is an independent rating, not a certification, and the age guide is general, not medical advice. Recipe text and photos belong to their creators and link back to the original.</p>
</main>${QR_SCRIPT}<script src="/kp-meter.js"></script><script>(function(){var m=window.kpMeter;if(!m)return;document.getElementById('kpm').innerHTML=m({score:${score},band:${JSON.stringify(sc.band)},capped:${!!sc.capped},why:[],legend:true});m.animate(document)})();</script><script src="/kp-visits.js" defer></script><script src="/kp-search.js" defer></script></body></html>`;
  html = withMeta(html, { url, title, desc, type: 'article' });
  return { html, url, title };
}

function recipesIndexPage(items) {
  const url = `${SITE}/recipes`, title = 'Recipes for kids, each scored out of 100 for your child\'s age';
  const desc = `${items.length} kids' recipes from cooks and cookbooks, each with a Poshan Score for every age from toddlers to adults. Breakfast, lunchbox, lunch, snacks and dinner, vegetarian, Jain and non-vegetarian.`;
  const groups = {};
  for (const r of items) { const g = (r.occasions || []).find((o) => MEAL_LABEL[o]) || 'other'; (groups[g] = groups[g] || []).push(r); }
  const order = [...Object.keys(MEAL_LABEL), 'other'].filter((g) => groups[g]);
  const sections = order.map((g) => `<section class="grp"><h2>${g === 'other' ? 'More recipes' : MEAL_LABEL[g]} <small class="fine">(${groups[g].length})</small></h2><ul>${groups[g].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).map((r) => {
    const tier = r.score >= 80 ? 'Good' : r.score >= 50 ? 'OK' : 'Rarely';
    return `<li><b style="background:${TIER_COLOR[tier]}">${Math.round(r.score)}</b><a href="/recipes/${slugOf({ id: r.id, name: recName(r.name) })}">${esc(recName(r.name))}</a><small>${esc(r.minutes ? timeWord(r.minutes) : '')} · ${esc(r.by || '')}</small></li>`; }).join('')}</ul></section>`).join('');
  let html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>${RECIPE_CSS}</style></head><body>
${NAV}
<main>
<p class="crumb"><a href="/">Home</a> › Recipes</p>
<h1>Recipes for kids, scored for your child's age</h1>
<p>${items.length} recipes from various cooks and cookbooks, each credited to the person who wrote it. Every recipe has a Poshan Score out of 100, worked out for one serving and for every age group from toddlers to adults. Open one to see the ingredients and the score for your child's age, save it, and plan your week.</p>
<p><a class="cta" href="/meal-ideas">Find recipes for my child's age, meal and season</a><a class="cta alt" href="/ideas">Browse by taste, meal and age</a></p>
${sections}
<p class="fine">Poshan Score is an independent rating, not a certification, and the age guide is general, not medical advice.</p>
</main><script src="/kp-visits.js" defer></script><script src="/kp-search.js" defer></script></body></html>`;
  html = withMeta(html, { url, title, desc });
  return { html, url, title };
}

// everything read from the platform goes through the saved copies in build-cache.cjs, so a layout rebuild does not use up the database's daily allowance
const cache = require('./build-cache.cjs').createCache();
const getJson = cache.getJson;

async function run(out) {
  // 1. description, canonical and share card on every page
  for (const f of fs.readdirSync(out).filter((n) => n.endsWith('.html') && PAGE_META[n])) {
    const m = PAGE_META[f];
    fs.writeFileSync(path.join(out, f), withMeta(fs.readFileSync(path.join(out, f), 'utf8'), { url: SITE + (m.path === '/' ? '/' : m.path), title: m.title, desc: m.desc }));
  }
  // 2. the share picture and robots.txt
  fs.writeFileSync(path.join(out, 'og-image.png'), ogImage());
  fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /bot\n\nSitemap: ${SITE}/sitemap.xml\n`);
  // 3. a page for every scored product
  const urls = Object.values(PAGE_META).map((m) => ({ loc: SITE + (m.path === '/' ? '/' : m.path), pr: m.path === '/' ? '1.0' : '0.8' }));
  const map = {}, packsData = []; let nLang0 = 0;
  try {
    const list = await getJson(`${PLATFORM}/api/kp/products?age=4-6y&limit=1000`);
    const dir = path.join(out, 'products');
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) if (f.endsWith('.html')) fs.unlinkSync(path.join(dir, f));       // pages of packs that are no longer listed must not linger
    for (const code of Object.keys(require('./i18n.cjs').LANGS)) { const pd0 = path.join(out, code, 'products'); if (fs.existsSync(pd0)) for (const f of fs.readdirSync(pd0)) if (f.endsWith('.html')) fs.unlinkSync(path.join(pd0, f)); }
    const one = async (it) => {
      try {
        const d = await getJson(`${PLATFORM}/api/kp/products/${it.id}?age=4-6y`);
        packsData.push({ item: it, detail: d, slug: slugOf({ id: it.id, name: it.name }) });
      } catch (e) { console.warn('product page skipped', it.id, e.message); }
    };
    for (let i = 0; i < list.items.length; i += 8) await Promise.all(list.items.slice(i, i + 8).map(one));       // eight at a time
    packsData.sort((a, b) => a.item.id - b.item.id);
    for (const pd of packsData) {
      const better = swapsFor(pd.item, packsData), sameKind = pd.item.kind && pd.item.kind_checked ? packsData.filter((x) => x.item.kind === pd.item.kind && x.item.kind_checked).length : 0;
      const pg = productPage(pd.detail, pd.slug, { swaps: better, more: moreFor(pd.item, packsData, better), rankHref: sameKind >= 3 ? '/best/' + require('./build-best.cjs').slugKind(pd.item.kind) : null });
      fs.writeFileSync(path.join(dir, pd.slug + '.html'), require('./build-i18n.cjs').decorateEn(pg.html, SITE, 'products/' + pd.slug));
      map[pd.item.id] = pd.slug; urls.push({ loc: pg.url, pr: '0.7', lm: pd.item.updated });
      // the same page in Hindi, Bengali and Gujarati
      const sw = swapsFor(pd.item, packsData);
      for (const code of Object.keys(require('./i18n.cjs').LANGS)) {
        const lp = require('./build-i18n-packs.cjs').packPageLocal({ ...pd.detail, kind: pd.detail.kind || pd.item.kind }, pd.slug, sw, code, { esc, withMeta, SITE, TIER_COLOR, RECIPE_CSS, AGE_LABEL });
        fs.mkdirSync(path.join(out, code, 'products'), { recursive: true });
        fs.writeFileSync(path.join(out, lp.path), lp.html);
        urls.push({ loc: lp.url, pr: '0.5', lm: pd.item.updated }); nLang0++;
      }
    }
  } catch (e) { console.warn('no product pages this build:', e.message); }
  // the Products page links each card to its own page (a card for a product added since this build still opens the pop-up)
  for (const name of ['products.html', 'index.html']) {
    const pf = path.join(out, name);
    if (fs.existsSync(pf)) { let h = fs.readFileSync(pf, 'utf8'); h = h.replace('window.KP_PRODUCT_PAGES=window.KP_PRODUCT_PAGES||{};', 'window.KP_PRODUCT_PAGES=' + JSON.stringify(map) + ';'); fs.writeFileSync(pf, h); }
  }
  // 3b. a ranking page for each kind of food that has enough scored packs, and the index that links to them
  let nBest = 0, nBrands = 0, brandLinks = [], brandData = [], bestGroups = [], nExtra = 0;
  // 3a. a page for each health-drink brand with at least two scored packs ("Is Bournvita healthy for kids?"), and the page that lists them
  try {
    const brands = require('./build-brands.cjs').build(packsData, { esc, withMeta, SITE, TIER_COLOR, RECIPE_CSS, NAV, slugOf });
    const brdir = path.join(out, 'brands');
    fs.mkdirSync(brdir, { recursive: true });
    for (const f of fs.readdirSync(brdir)) if (f.endsWith('.html')) fs.unlinkSync(path.join(brdir, f));
    for (const f of brands.files) fs.writeFileSync(path.join(out, f.path), f.html);
    urls.push(...brands.urls); nBrands = brands.count; brandLinks = brands.links; brandData = brands.brands || [];
  } catch (e) { console.warn('no brand pages this build:', e.message); }
  try {
    const best = require('./build-best.cjs').build(packsData, { esc, withMeta, SITE, TIER_COLOR, RECIPE_CSS, NAV, slugOf, brandLinks });
    const bdir = path.join(out, 'best');
    fs.mkdirSync(bdir, { recursive: true });
    for (const f of fs.readdirSync(bdir)) if (f.endsWith('.html')) fs.unlinkSync(path.join(bdir, f));
    for (const f of best.files) fs.writeFileSync(path.join(out, f.path), f.html);
    urls.push(...best.urls); nBest = best.count; bestGroups = best.groups || [];
    // the rankings and the brand pages in Hindi, Bengali and Gujarati
    const lb = require('./build-i18n-best.cjs').localize({ groups: best.groups, brands: brandData, ctx: { esc, withMeta, SITE, RECIPE_CSS, TIER_COLOR } });
    for (const code of Object.keys(lb)) {
      for (const sub of ['best', 'brands']) { const d0 = path.join(out, code, sub); fs.mkdirSync(d0, { recursive: true }); for (const f of fs.readdirSync(d0)) if (f.endsWith('.html')) fs.unlinkSync(path.join(d0, f)); }
      for (const f of lb[code].files) fs.writeFileSync(path.join(out, f.path), f.html);
      urls.push(...lb[code].urls); nLang0 += lb[code].files.length;
    }
  } catch (e) { console.warn('no ranking pages this build:', e.message); }
  // 3c. the page that puts two packs side by side
  try {
    const cmp = require('./build-compare.cjs').build({ withMeta, SITE, RECIPE_CSS, NAV, PLATFORM });
    fs.writeFileSync(path.join(out, 'compare.html'), cmp.html);
    urls.push({ loc: cmp.url, pr: '0.7' });
  } catch (e) { console.warn('no compare page this build:', e.message); }
  // 3d. the weekly healthy tiffin email: the sign-up page (it also handles the confirm and unsubscribe links)
  try {
    const NL_TITLE = 'A healthy tiffin plan in your inbox every week', NL_DESC = 'Five lunchbox ideas a week for your child\'s age, each scoring Good on the Poshan Score and not deep-fried. Free, one email a week, unsubscribe in one click.';
    let nl = `<!doctype html>
<html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${NL_TITLE}</title><style>${RECIPE_CSS}
.nlf{display:grid;gap:12px;margin:16px 0;max-width:460px}.nlf label{font-size:14px;font-weight:600;display:block;margin-bottom:4px}.nlf input[type=email],.nlf select{width:100%;font:inherit;padding:11px 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink)}
.nlf .chk{display:flex;gap:10px;align-items:flex-start;font-size:14px;font-weight:400}.nlf .chk input{margin-top:4px}.nlf button{font:700 16px system-ui;background:#3F6B3C;color:#fff;border:0;border-radius:14px;padding:14px;cursor:pointer}
#nlmsg{margin:12px 0;padding:12px 14px;border-radius:12px;background:var(--card);border:1px solid var(--line);display:none}
</style></head><body>
${NAV}
<main>
<p class="crumb"><a href="/">Home</a> › Weekly tiffin email</p>
<h1>${NL_TITLE}</h1>
<p>Every week we email five lunchbox ideas for your child's age. Each one scores <b>Good (80 or more)</b> on the Poshan Score for that age, is not deep-fried, and takes an hour or less. Free. No brand pays to be in it.</p>
<div id="nlmsg" role="status"></div>
<form id="nlform" class="nlf" novalidate>
<div><label for="nlemail">Your email</label><input id="nlemail" type="email" autocomplete="email" required placeholder="you@example.com"></div>
<div><label for="nlband">Your child's age</label><select id="nlband"><option value="1-3">1 to 3 years</option><option value="4-6" selected>4 to 6 years</option><option value="7-9">7 to 9 years</option><option value="10-12">10 to 12 years</option></select></div>
<div><label for="nldiet">Food preference</label><select id="nldiet"><option value="veg">Vegetarian</option><option value="jain">Jain</option><option value="nonveg">Includes egg and non-veg</option></select></div>
<label class="chk"><input id="nlok" type="checkbox"> I want this email every week. I can unsubscribe at any time with one click. See the <a href="/privacy">privacy page</a>.</label>
<button type="submit">Send me the weekly email</button>
</form>
<p class="fine">We first send one email to confirm the address is yours, and nothing more until you confirm. The age guide is general, not medical advice. Poshan Score is an independent rating, not a certification.</p>
</main>
<script>(function(){var API='${PLATFORM}',q=new URLSearchParams(location.search),msg=document.getElementById('nlmsg'),form=document.getElementById('nlform');
function say(t){msg.textContent=t;msg.style.display='block';}
function call(path,opt){return fetch(API+path,opt).then(function(r){return r.json();});}
if(q.get('confirm')){form.style.display='none';call('/api/kp/newsletter/confirm?t='+encodeURIComponent(q.get('confirm'))).then(function(d){say(d&&d.ok?'You are signed up. Your first email comes next week.':'That link is not valid any more. Please sign up again.');}).catch(function(){say('Something went wrong. Please try the link again.');});}
else if(q.get('unsubscribe')){form.style.display='none';call('/api/kp/newsletter/unsubscribe?t='+encodeURIComponent(q.get('unsubscribe'))).then(function(d){say(d&&d.ok?'You are unsubscribed. We will not send you any more email.':'You are already unsubscribed, or the link is not valid.');}).catch(function(){say('Something went wrong. Please try the link again.');});}
form.addEventListener('submit',function(e){e.preventDefault();var b=form.querySelector('button');b.disabled=true;
call('/api/kp/newsletter/subscribe',{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({email:document.getElementById('nlemail').value,band:document.getElementById('nlband').value,diet:document.getElementById('nldiet').value,consent:document.getElementById('nlok').checked})}).then(function(d){say(d&&d.message||'Done.');if(d&&d.ok)form.style.display='none';b.disabled=false;}).catch(function(){say('Something went wrong. Please try again.');b.disabled=false;});});})();</script>
<script src="/kp-visits.js" defer></script><script src="/kp-search.js" defer></script></body></html>`;
    nl = withMeta(nl, { url: `${SITE}/newsletter`, title: NL_TITLE, desc: NL_DESC });
    fs.writeFileSync(path.join(out, 'newsletter.html'), nl);
    urls.push({ loc: `${SITE}/newsletter`, pr: '0.5' });
  } catch (e) { console.warn('no newsletter page this build:', e.message); }
  // 4. a page for every recipe, the collection pages ("tangy lunchbox ideas for kids") that link to them, and the Recipes index
  let nRecipes = 0, nIdeas = 0, nLang = 0;
  try {
    const idx = await getJson(`${PLATFORM}/api/kp/recipes-index`);
    const rdir = path.join(out, 'recipes'), idir = path.join(out, 'ideas');
    fs.mkdirSync(rdir, { recursive: true }); fs.mkdirSync(idir, { recursive: true });
    for (const f of fs.readdirSync(rdir)) if (f.endsWith('.html')) fs.unlinkSync(path.join(rdir, f));
    for (const code of Object.keys(require('./i18n.cjs').LANGS)) { const ld0 = path.join(out, code, 'recipes'); if (fs.existsSync(ld0)) for (const f of fs.readdirSync(ld0)) if (f.endsWith('.html')) fs.unlinkSync(path.join(ld0, f)); }
    for (const f of fs.readdirSync(idir)) if (f.endsWith('.html')) fs.unlinkSync(path.join(idir, f));
    const nameCount = {};
    for (const it of idx.items) { const k = recName(it.name).toLowerCase(); nameCount[k] = (nameCount[k] || 0) + 1; }
    // pass 1: every recipe's details
    const have = [];
    const fetchRecipe = async (it) => {
      try {
        const d = await getJson(`${PLATFORM}/api/kp/recipes/${it.id}?lite=1`);
        if (!d || !d.score) return;
        d.meals = it.occasions || [];
        d.sharedName = nameCount[recName(d.name).toLowerCase()] > 1;
        have.push({ it, d, slug: slugOf({ id: it.id, name: recName(d.name) }) });
      } catch (e) { console.warn('recipe skipped', it.id, e.message); }
    };
    for (let i = 0; i < idx.items.length; i += 8) await Promise.all(idx.items.slice(i, i + 8).map(fetchRecipe));
    have.sort((a, b) => a.it.id - b.it.id);
    // pass 2: the collection pages, which need every recipe's score for every age
    let ideas = { files: [], urls: [], membership: new Map(), count: 0 };
    try {
      const sm = await getJson(`${PLATFORM}/api/kp/score-method`);
      const refs = Object.fromEntries((sm.nin_bands || []).map((b) => [b.id, b.reference]));
      ideas = require('./build-ideas.cjs').build({ recipes: have, refs, ctx: { esc, withMeta, SITE, TIER_COLOR, RECIPE_CSS, NAV, recName, timeWord } });
      for (const f of ideas.files) fs.writeFileSync(path.join(out, f.path), f.html);
      urls.push(...ideas.urls); nIdeas = ideas.count;
      // the same collection pages in Hindi, Bengali and Gujarati (/hi/ideas/..., /bn/ideas/..., /gu/ideas/...)
      const loc = require('./build-i18n.cjs').localize({ pages: ideas.pages, ctx: { esc, withMeta, SITE, TIER_COLOR, RECIPE_CSS, NAV, recName }, refs });
      for (const code of Object.keys(loc)) {
        const ldir = path.join(out, code, 'ideas');
        fs.mkdirSync(ldir, { recursive: true });
        for (const f of fs.readdirSync(ldir)) if (f.endsWith('.html')) fs.unlinkSync(path.join(ldir, f));
        for (const f of loc[code].files) fs.writeFileSync(path.join(out, f.path), f.html);
        urls.push(...loc[code].urls); nLang += loc[code].files.length;
      }
    } catch (e) { console.warn('no collection pages this build:', e.message); }
    // the ingredient lines (and steps) the platform has translated so far, for the language pages
    const tr = {};
    for (const code of Object.keys(require('./i18n.cjs').LANGS)) { try { tr[code] = (await getJson(`${PLATFORM}/api/kp/recipes-i18n?lang=${code}`)).items || {}; } catch (e) { tr[code] = {}; } }
    // pass 3: the recipe pages, each with similar recipes and the collections it is on
    const MEAL_ORDER = ['breakfast', 'lunchbox', 'lunch', 'snack_4pm', 'dinner'];
    // the words that say what a dish is (paneer, rice, dosa), not how it is cooked or sold, are what makes two recipes similar
    const GENERIC = new Set(['recipe', 'recipes', 'easy', 'instant', 'style', 'homemade', 'with', 'kids', 'kid', 'healthy', 'simple', 'quick', 'best', 'indian', 'from', 'pressure', 'cooker', 'make', 'how', 'for', 'and', 'the', 'mix', 'veg', 'vegetable', 'vegetables', 'pot', 'baby', 'toddlers', 'toddler', 'lunch', 'tiffin', 'box', 'lunchbox', 'snack', 'breakfast', 'dinner', 'minute', 'minutes', 'authentic', 'traditional', 'restaurant', 'tasty', 'delicious', 'special', 'no', 'onion', 'garlic']);
    const dishWords = (name) => new Set(String(name || '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 4 && !GENERIC.has(w)).map((w) => w.replace(/s$/, '')));
    for (const r of have) r.words = dishWords(recName(r.d.name));
    for (const r of have) {
      const mine = r.it.tastes || {}, myMeal = MEAL_ORDER.find((o) => (r.it.occasions || []).includes(o));
      const sim = have.filter((o) => o !== r && o.d.poshan_score >= 50).map((o) => {
        const shared = Object.keys(mine).filter((t) => (o.it.tastes || {})[t]).length;
        const sameMeal = myMeal && (o.it.occasions || []).includes(myMeal) ? 1 : 0;
        const sharedWords = [...r.words].filter((w) => o.words.has(w)).length;
        return { o, rank: shared * 3 + Math.min(sharedWords, 2) * 3 + sameMeal * 2 + (o.it.diet === r.it.diet ? 1 : 0) };
      }).filter((x) => x.rank >= 5).sort((a, b) => (b.rank + (b.o.it.world === 'india' ? 3 : 0)) - (a.rank + (a.o.it.world === 'india' ? 3 : 0)) || b.o.it.score - a.o.it.score || a.o.it.id - b.o.it.id).slice(0, 6)
        .map((x) => ({ slug: x.o.slug, name: recName(x.o.d.name), score: Math.round(x.o.d.score.value ?? x.o.it.score), by: x.o.it.by, img: x.o.d.image_url || null }));
      if (sim.length < 3) {
        const got = new Set(sim.map((x) => x.slug));
        have.filter((o) => o !== r && !got.has(o.slug) && o.d.poshan_score >= 80 && o.d.image_url && o.it.diet === r.it.diet && (!myMeal || (o.it.occasions || []).includes(myMeal)))
          .sort((a, b) => b.it.score - a.it.score || a.it.id - b.it.id).slice(0, 3 - sim.length)
          .forEach((o) => sim.push({ slug: o.slug, name: recName(o.d.name), score: Math.round(o.d.score.value ?? o.it.score), by: o.it.by, img: o.d.image_url || null }));
      }
      // A recipe from outside India still points Indian parents to Indian dishes: the first three suggestions (the ones shown near the top) hold
      // at least two Indian recipes of the same diet and meal, best scored first.
      if (r.it.world !== 'india') {
        const indianTop = sim.slice(0, 3).filter((x) => (have.find((o) => o.slug === x.slug)?.it.world) === 'india').length;
        if (indianTop < 2) {
          const got = new Set(sim.map((x) => x.slug));
          const add = have.filter((o) => o !== r && !got.has(o.slug) && o.it.world === 'india' && o.d.poshan_score >= 80 && o.d.image_url && o.it.diet === r.it.diet && (!myMeal || (o.it.occasions || []).includes(myMeal)))
            .sort((a, b) => b.it.score - a.it.score || a.it.id - b.it.id).slice(0, 2 - indianTop)
            .map((o) => ({ slug: o.slug, name: recName(o.d.name), score: Math.round(o.d.score.value ?? o.it.score), by: o.it.by, img: o.d.image_url || null }));
          sim.splice(0, 0, ...add); sim.length = Math.min(sim.length, 6);
        }
      }
      const cols = (ideas.membership.get(r.it.id) || []).filter((p) => p.age.generic).slice(0, 8).map((p) => ({ slug: p.slug, h1: p.h1 }));
      const crumb = (ideas.membership.get(r.it.id) || []).find((p) => p.kind === 'meal' && p.age.generic && p.meal && (myMeal === 'snack_4pm' ? p.meal.id === 'snack' : p.meal.id === myMeal));
      const pg = recipePage(r.d, r.slug, { similar: sim, collections: cols, mealCrumb: crumb ? { slug: crumb.slug, h1: crumb.h1 } : null });
      fs.writeFileSync(path.join(rdir, r.slug + '.html'), require('./build-i18n.cjs').decorateEn(pg.html, SITE, 'recipes/' + r.slug));
      urls.push({ loc: pg.url, pr: '0.6', lm: r.it.updated }); nRecipes++;
      // the same page in Hindi, Bengali and Gujarati
      const h1Of = (slug, code) => { const p = ideas.bySlug && ideas.bySlug.get(slug); return (p && p['h1_' + code]) || slug; };
      for (const code of Object.keys(require('./i18n.cjs').LANGS)) {
        const lp = require('./build-i18n-recipes.cjs').recipePageLocal(r.d, r.slug, { similar: sim, collections: cols, mealCrumb: crumb ? { slug: crumb.slug } : null }, code, { esc, withMeta, SITE, TIER_COLOR, RECIPE_CSS, AGE_LABEL, isoTime, recName, h1Of, showHow: SHOW_HOW, tr, showSteps: STEPS_I18N, trLangs: TR_LANGS });
        const ld2 = path.join(out, code, 'recipes'); fs.mkdirSync(ld2, { recursive: true });
        fs.writeFileSync(path.join(out, lp.path), lp.html);
        urls.push({ loc: lp.url, pr: '0.5', lm: r.it.updated }); nLang++;
      }
    }
    const hub = recipesIndexPage(have.map((r) => r.it));
    fs.writeFileSync(path.join(out, 'recipes.html'), hub.html);
    urls.push({ loc: hub.url, pr: '0.8', lm: have.map((r) => r.it.updated).filter(Boolean).sort().pop() || null });
    // which recipe has a page of its own: search results link to the page when it exists, and to the planner when it does not
    // the pages parents search for: "best [food] for [age]" and "A vs B" with homemade alternatives, from the packs' real scores
    try {
      const ex = require('./build-extras.cjs').build(packsData, bestGroups, have, { esc, withMeta, SITE, TIER_COLOR, RECIPE_CSS, NAV, slugOf, recName });
      const cdir = path.join(out, 'compare'); fs.mkdirSync(cdir, { recursive: true });
      for (const f of fs.readdirSync(cdir)) if (f.endsWith('.html')) fs.unlinkSync(path.join(cdir, f));
      for (const f of ex.files) fs.writeFileSync(path.join(out, f.path), f.html);
      urls.push(...ex.urls); nExtra = ex.files.length;
      // each food type's ranking page links to its age pages and its comparisons
      for (const [slug, links] of Object.entries(ex.ageLinks)) {
        const bf = path.join(out, 'best', slug + '.html'); if (!fs.existsSync(bf)) continue;
        const pl = ex.pairLinks[slug] || [];
        const block = `<h2>By age</h2><p>${links.map((l) => `<a href="${l.href}">Best for ${esc(l.text)}</a>`).join(' · ')}</p>` + (pl.length ? `<h2>Comparisons</h2><p>${pl.slice(0, 6).map((l) => `<a href="${l.href}">${esc(l.text)}</a>`).join(' · ')}</p>` : '');
        fs.writeFileSync(bf, fs.readFileSync(bf, 'utf8').replace('<div class="faq">', block + '\n<div class="faq">'));
      }
    } catch (e) { console.warn('no age or comparison pages this build:', e.message); }
    fs.writeFileSync(path.join(out, 'recipe-pages.js'), `window.KP_RECIPE_PAGES=${JSON.stringify(Object.fromEntries(have.map((r) => [r.it.id, r.slug])))};\n`);
  } catch (e) { console.warn('no recipe pages this build:', e.message); }
  const today = new Date().toISOString().slice(0, 10);
  // the static pages (Home, Age & Metrics, Why We Do This, Products, Scan, Meal Ideas ...) in Hindi, Bengali and Gujarati, from the translation memory kept by the platform.
  // A page is published in a language only when most of its words are translated; what is not translated yet is listed in ui-seed.sql to be queued.
  const avail = {}, allUnits = new Set(); let nStatic = 0;
  try {
    const stat = require('./build-i18n-static.cjs');
    const PAGES = [['index.html', '/'], ['age-metrics.html', '/age-metrics'], ['why-we-do-this.html', '/why-we-do-this'], ['built-with-parents.html', '/built-with-parents'], ['privacy.html', '/privacy'], ['products.html', '/products'], ['recipes.html', '/recipes'], ['scan.html', '/scan'], ['meal-ideas.html', '/meal-ideas'], ['compare.html', '/compare']];
    const COVER = 0.85;
    const I18N = require('./i18n.cjs'), CODES3 = Object.keys(I18N.LANGS), CODES_ALL = Object.keys(I18N.STATIC_LANGS);
    const maps = {}, srcs = {};
    for (const [file, rel] of PAGES) { const f = path.join(out, file); if (fs.existsSync(f)) srcs[rel] = [file, fs.readFileSync(f, 'utf8')]; }
    // first, which pages are translated enough in each language (the generated pages in Hindi, Bengali and Gujarati always exist; Bahasa Indonesia and Bahasa Melayu have only the static pages)
    for (const code of CODES_ALL) {
      let map = {};
      // KP_UI_MAP_DIR: a folder of <code>.json translation maps, to check a build before the lines are loaded into the platform
      if (process.env.KP_UI_MAP_DIR && fs.existsSync(path.join(process.env.KP_UI_MAP_DIR, code + '.json'))) map = JSON.parse(fs.readFileSync(path.join(process.env.KP_UI_MAP_DIR, code + '.json'), 'utf8'));
      else try { map = (await getJson(`${PLATFORM}/api/kp/ui-i18n?lang=${code}`)).map || {}; } catch (e) { map = {}; }
      maps[code] = map;
      const ok = I18N.LANGS[code] ? ['/best', '/brands', '/ideas'] : [];
      for (const [rel, [file, html]] of Object.entries(srcs)) { const r = stat.bake(html, { map, rel, code, SITE, units: allUnits }); if (r.total && r.done / r.total >= COVER) ok.push(rel); }
      avail[code] = ok;
    }
    // then the pages, each with links to the other languages it exists in
    for (const code of CODES_ALL) {
      const have = new Set(avail[code]);
      fs.mkdirSync(path.join(out, code), { recursive: true });
      for (const [rel, [file, html]] of Object.entries(srcs)) {
        const target = path.join(out, code, rel === '/' ? 'index.html' : file);
        if (!have.has(rel)) { if (fs.existsSync(target)) fs.unlinkSync(target); continue; }
        const codes = [...CODES3, ...CODES_ALL.filter((c) => !I18N.LANGS[c] && avail[c].includes(rel))];
        fs.writeFileSync(target, stat.bake(html, { map: maps[code], rel, code, SITE, units: new Set(), avail: have, codes }).html);
        urls.push({ loc: SITE + '/' + code + (rel === '/' ? '/' : rel), pr: '0.6' }); nStatic++;
      }
    }
    fs.writeFileSync(path.join(out, 'i18n-pages.json'), JSON.stringify(avail));
    // and the words the apps write onto the page
    let nJs = 0;
    for (const f of [path.join(__dirname, '..', 'public', 'meal-ideas-kp.html'), path.join(__dirname, '..', 'public', 'kp-search.js'), path.join(__dirname, '..', 'public', 'kp-meter.js'), path.join(__dirname, 'build-compare.cjs'), path.join(__dirname, 'live-backup', 'index.html'), path.join(out, 'scan.html'), path.join(out, 'products.html')]) {
      try { for (const k of stat.jsStrings(fs.readFileSync(f, 'utf8'))) if (!allUnits.has(k)) { allUnits.add(k); nJs++; } } catch (e) { /* a file that is not there */ }
    }
    const q = (v) => "'" + String(v).replace(/'/g, "''") + "'";
    fs.writeFileSync(path.join(__dirname, 'ui-seed.sql'), [...allUnits].sort().map((u) => `INSERT OR IGNORE INTO kp_ui_src (key, hits, first_seen) VALUES (${q(u)}, 1, datetime('now'));`).join('\n') + '\n');
    console.log(`static language pages: ${nStatic} published, ${allUnits.size} lines to translate, ${nJs} of them from the apps (ui-seed.sql)`);
  } catch (e) { console.warn('no static language pages this build:', e.message); }
  fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc><lastmod>${u.lm || today}</lastmod><priority>${u.pr}</priority></url>`).join('\n')}\n</urlset>\n`);
  console.log(`seo: ${Object.keys(map).length} product pages, ${nRecipes} recipe pages, ${nIdeas} collection pages, ${nBest} ranking pages, ${nBrands} brand pages, ${nExtra} age and comparison pages, ${nLang + nLang0} Hindi/Bengali/Gujarati pages, sitemap with ${urls.length} addresses`);
  const data = cache.report();
  for (const line of data.lines) console.log(line);
  // a build without its products or recipes would take their pages off the site
  if (!Object.keys(map).length || !nRecipes) console.log('DO NOT DEPLOY: this build has no product pages or no recipe pages.');
  if (!data.ok || !Object.keys(map).length || !nRecipes) process.exitCode = 1;
}

module.exports = { run, withMeta, slugOf, productPage, recipePage, recipesIndexPage, get ctx() { return { esc, withMeta, SITE, TIER_COLOR, RECIPE_CSS, NAV, recName, timeWord }; } };
