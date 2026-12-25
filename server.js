const express = require('express');
const path = require('path');
const fs = require('fs');
const os = require('os');
const dns = require('dns').promises;
const net = require('net');
const { XMLParser } = require('fast-xml-parser');

const app = express();
const PORT = parseInt(process.env.PORT || '8080', 10);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.use(express.json({ limit: '4mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Persistent local JSON store (uses /tmp on Vercel serverless read-only filesystem)
const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'samachar-studio-data')
  : path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'studio-db.json');

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(
      DB_FILE,
      JSON.stringify({ projects: [], customFeeds: [] }, null, 2),
      'utf8'
    );
  }
}

function readDb() {
  ensureDb();
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      customFeeds: Array.isArray(parsed.customFeeds) ? parsed.customFeeds : []
    };
  } catch {
    return { projects: [], customFeeds: [] };
  }
}

function writeDb(data) {
  ensureDb();
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// Curated live US and Indian news RSS channels
const NEWS_FEEDS = [
  // US News Channels
  {
    id: 'nyt-home',
    name: 'New York Times',
    region: 'us',
    category: 'top',
    url: 'https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml'
  },
  {
    id: 'nbc-news',
    name: 'NBC News',
    region: 'us',
    category: 'top',
    url: 'https://feeds.nbcnews.com/nbcnews/public/news'
  },
  {
    id: 'cbs-main',
    name: 'CBS News',
    region: 'us',
    category: 'top',
    url: 'https://www.cbsnews.com/latest/rss/main'
  },
  {
    id: 'google-us',
    name: 'Google News US',
    region: 'us',
    category: 'top',
    url: 'https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en'
  },
  {
    id: 'nyt-us',
    name: 'NYT US News',
    region: 'us',
    category: 'national',
    url: 'https://rss.nytimes.com/services/xml/rss/nyt/US.xml'
  },
  {
    id: 'cbs-us',
    name: 'CBS News US',
    region: 'us',
    category: 'national',
    url: 'https://www.cbsnews.com/latest/rss/us'
  },
  {
    id: 'npr-news',
    name: 'NPR News',
    region: 'us',
    category: 'national',
    url: 'https://feeds.npr.org/1001/rss.xml'
  },
  {
    id: 'nyt-business',
    name: 'NYT Business',
    region: 'us',
    category: 'business',
    url: 'https://rss.nytimes.com/services/xml/rss/nyt/Business.xml'
  },
  {
    id: 'cbs-moneywatch',
    name: 'CBS MoneyWatch',
    region: 'us',
    category: 'business',
    url: 'https://www.cbsnews.com/latest/rss/moneywatch'
  },
  {
    id: 'nyt-tech',
    name: 'NYT Technology',
    region: 'us',
    category: 'tech',
    url: 'https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml'
  },
  {
    id: 'cbs-tech',
    name: 'CBS Tech',
    region: 'us',
    category: 'tech',
    url: 'https://www.cbsnews.com/latest/rss/technology'
  },
  {
    id: 'nyt-sports',
    name: 'NYT Sports',
    region: 'us',
    category: 'sports',
    url: 'https://rss.nytimes.com/services/xml/rss/nyt/Sports.xml'
  },
  {
    id: 'nyt-arts',
    name: 'NYT Arts & Culture',
    region: 'us',
    category: 'entertainment',
    url: 'https://rss.nytimes.com/services/xml/rss/nyt/Arts.xml'
  },

  // India News Channels
  {
    id: 'ndtv-india',
    name: 'NDTV India',
    region: 'india',
    category: 'national',
    url: 'https://feeds.feedburner.com/ndtvnews-india-news'
  },
  {
    id: 'toi-top',
    name: 'Times of India',
    region: 'india',
    category: 'top',
    url: 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms'
  },
  {
    id: 'hindu-national',
    name: 'The Hindu',
    region: 'india',
    category: 'national',
    url: 'https://www.thehindu.com/news/national/feeder/default.rss'
  },
  {
    id: 'google-india',
    name: 'Google News India',
    region: 'india',
    category: 'top',
    url: 'https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en'
  },
  {
    id: 'toi-business',
    name: 'Times of India Business',
    region: 'india',
    category: 'business',
    url: 'https://timesofindia.indiatimes.com/rssfeeds/1898055.cms'
  },
  {
    id: 'hindu-business',
    name: 'The Hindu Business',
    region: 'india',
    category: 'business',
    url: 'https://www.thehindu.com/business/feeder/default.rss'
  },
  {
    id: 'toi-tech',
    name: 'Times of India Tech',
    region: 'india',
    category: 'tech',
    url: 'https://timesofindia.indiatimes.com/rssfeeds/66949542.cms'
  },
  {
    id: 'hindu-scitech',
    name: 'The Hindu Sci-Tech',
    region: 'india',
    category: 'tech',
    url: 'https://www.thehindu.com/sci-tech/feeder/default.rss'
  },
  {
    id: 'toi-sports',
    name: 'Times of India Sports',
    region: 'india',
    category: 'sports',
    url: 'https://timesofindia.indiatimes.com/rssfeeds/4719148.cms'
  },
  {
    id: 'hindu-sport',
    name: 'The Hindu Sport',
    region: 'india',
    category: 'sports',
    url: 'https://www.thehindu.com/sport/feeder/default.rss'
  },
  {
    id: 'toi-entertainment',
    name: 'Times of India Entertainment',
    region: 'india',
    category: 'entertainment',
    url: 'https://timesofindia.indiatimes.com/rssfeeds/1081479906.cms'
  }
];

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  trimValues: true,
  parseTagValue: false
});

// Simple in-memory caches
const feedCache = new Map(); // key -> { ts, items }
const imageCache = new Map(); // url -> { ts, contentType, buffer }
const FEED_CACHE_TTL = 4 * 60 * 1000; // 4 minutes
const IMAGE_CACHE_TTL = 10 * 60 * 1000; // 10 minutes
const MAX_IMAGE_CACHE_ITEMS = 80;

// SSRF protection for outbound URL fetches (custom RSS feeds & image proxy)
function isPrivateIp(ip) {
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (
      lower === '::1' ||
      lower === '::' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80') ||
      lower.startsWith('::ffff:127.') ||
      lower.startsWith('::ffff:10.') ||
      lower.startsWith('::ffff:192.168.') ||
      lower.startsWith('::ffff:169.254.')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function validatePublicUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS URLs are allowed');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new Error('Restricted hostname');
  }
  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) throw new Error('Private IP addresses are not allowed');
    return parsed.toString();
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Could not resolve hostname');
  }
  for (const rec of records) {
    if (isPrivateIp(rec.address)) {
      throw new Error('URL resolves to a restricted network address');
    }
  }
  return parsed.toString();
}

function decodeHtmlEntities(str) {
  if (!str) return '';
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(parseInt(num, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripHtml(html) {
  if (!html) return '';
  const decoded = decodeHtmlEntities(html);
  return decoded
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isLikelyImageUrl(url, medium = '', type = '') {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  const med = String(medium).toLowerCase();
  const mime = String(type).toLowerCase();
  if (med === 'video' || med === 'audio') return false;
  if (mime.startsWith('video/') || mime.startsWith('audio/')) return false;
  if (/\.(m3u8|mp4|webm|mp3|wav)(\?|$)/i.test(url)) return false;
  return true;
}

function extractImageFromItem(item) {
  // Check media:content (skip video streams like NBC .m3u8)
  const mediaContent = item['media:content'];
  if (mediaContent) {
    const arr = Array.isArray(mediaContent) ? mediaContent : [mediaContent];
    for (const m of arr) {
      const url = m?.['@_url'] || m?.url;
      if (isLikelyImageUrl(url, m?.['@_medium'], m?.['@_type'])) return url;
    }
  }
  // Check media:thumbnail
  const mediaThumb = item['media:thumbnail'];
  if (mediaThumb) {
    const arr = Array.isArray(mediaThumb) ? mediaThumb : [mediaThumb];
    for (const m of arr) {
      const url = m?.['@_url'] || m?.url;
      if (isLikelyImageUrl(url, m?.['@_medium'], m?.['@_type'])) return url;
    }
  }
  // Check CBS-style <image> tag on <item>
  if (item.image) {
    const rawImg = typeof item.image === 'string' ? item.image : item.image?.url || item.image?.['#text'];
    if (isLikelyImageUrl(rawImg)) return rawImg.trim();
  }
  // Check enclosure
  const enclosure = item.enclosure;
  if (enclosure) {
    const arr = Array.isArray(enclosure) ? enclosure : [enclosure];
    for (const e of arr) {
      const url = e?.['@_url'] || e?.url;
      const type = (e?.['@_type'] || '').toLowerCase();
      if (isLikelyImageUrl(url, '', type) && (!type || type.startsWith('image/'))) {
        return url;
      }
    }
  }
  // Check inline <img> in description or content:encoded
  const htmlFields = [
    item['content:encoded'],
    item.description,
    item.summary,
    item.content
  ];
  for (const field of htmlFields) {
    const raw = typeof field === 'object' ? field?.['#text'] : field;
    if (typeof raw === 'string') {
      const match = raw.match(/<img[^>]+src=["']([^"']+)["']/i);
      if (match && match[1] && isLikelyImageUrl(match[1])) {
        return decodeHtmlEntities(match[1]);
      }
    }
  }
  return null;
}

function getTextField(val) {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object') {
    if (typeof val['#text'] === 'string') return val['#text'];
    if (typeof val['@_href'] === 'string') return val['@_href'];
  }
  return '';
}

function parseRssFeed(xmlText, feedMeta) {
  const parsed = xmlParser.parse(xmlText);
  let rawItems = [];

  if (parsed?.rss?.channel?.item) {
    rawItems = Array.isArray(parsed.rss.channel.item)
      ? parsed.rss.channel.item
      : [parsed.rss.channel.item];
  } else if (parsed?.feed?.entry) {
    rawItems = Array.isArray(parsed.feed.entry)
      ? parsed.feed.entry
      : [parsed.feed.entry];
  } else if (parsed?.['rdf:RDF']?.item) {
    rawItems = Array.isArray(parsed['rdf:RDF'].item)
      ? parsed['rdf:RDF'].item
      : [parsed['rdf:RDF'].item];
  }

  const articles = [];
  for (let i = 0; i < rawItems.length && articles.length < 25; i++) {
    const item = rawItems[i];
    let title = stripHtml(getTextField(item.title));
    if (!title) continue;

    // For Google News, extract publisher suffix if present
    let sourceName = feedMeta.name;
    if (item.source) {
      const sText = stripHtml(getTextField(item.source));
      if (sText) sourceName = sText;
    }
    if ((feedMeta.id === 'google-india' || feedMeta.id === 'google-us') && title.includes(' - ')) {
      const idx = title.lastIndexOf(' - ');
      if (idx > 20) {
        const suffix = title.slice(idx + 3).trim();
        if (suffix.length <= 45) {
          sourceName = suffix;
          title = title.slice(0, idx).trim();
        }
      }
    }

    const rawDesc =
      getTextField(item.description) ||
      getTextField(item['content:encoded']) ||
      getTextField(item.summary) ||
      '';
    let summary = stripHtml(rawDesc);
    // Clean Google News repetitive summary
    if (summary === title || (summary.startsWith(title) && summary.length < title.length + 35)) {
      summary = '';
    }
    if (summary.length > 360) {
      summary = summary.slice(0, 357).replace(/\s+\S*$/, '') + '...';
    }
    const regionLabel = feedMeta.region === 'us' ? 'the United States' : feedMeta.region === 'india' ? 'India' : 'the region';
    if (!summary) {
      summary = `Latest reporting from ${sourceName} covering developments across ${regionLabel}.`;
    }

    let link = getTextField(item.link);
    if (!link && Array.isArray(item.link)) {
      const alt = item.link.find((l) => l?.['@_rel'] === 'alternate') || item.link[0];
      link = alt?.['@_href'] || getTextField(alt);
    }

    const pubRaw =
      getTextField(item.pubDate) ||
      getTextField(item.published) ||
      getTextField(item.updated) ||
      getTextField(item['dc:date']) ||
      '';
    const parsedDate = pubRaw ? new Date(pubRaw) : new Date();
    const publishedAt = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    const imageUrl = extractImageFromItem(item);
    const idSeed = `${feedMeta.id}:${link || title}`;
    const id = Buffer.from(idSeed).toString('base64url').slice(0, 28);

    articles.push({
      id,
      title,
      summary,
      link: link || '',
      imageUrl,
      source: sourceName,
      feedId: feedMeta.id,
      region: feedMeta.region || 'custom',
      category: feedMeta.category || 'custom',
      publishedAt
    });
  }

  return articles;
}

async function fetchSingleFeed(feedMeta, forceRefresh = false) {
  const cached = feedCache.get(feedMeta.url);
  if (!forceRefresh && cached && Date.now() - cached.ts < FEED_CACHE_TTL) {
    return { ok: true, items: cached.items, feed: feedMeta };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(feedMeta.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'IndiaAmericaTimes/1.0 (+https://localhost; RSS News Video Studio)',
        Accept: 'application/rss+xml, application/xml, text/xml, application/atom+xml, */*'
      }
    });
    clearTimeout(timeout);

    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const xml = await resp.text();
    const items = parseRssFeed(xml, feedMeta);
    feedCache.set(feedMeta.url, { ts: Date.now(), items });
    return { ok: true, items, feed: feedMeta };
  } catch (err) {
    if (cached) {
      return { ok: true, items: cached.items, feed: feedMeta, stale: true };
    }
    return { ok: false, items: [], feed: feedMeta, error: err.message };
  }
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// List available built-in + custom feeds
app.get('/api/feeds', (_req, res) => {
  const db = readDb();
  res.json({
    builtin: NEWS_FEEDS,
    custom: db.customFeeds
  });
});

// Add a custom RSS feed
app.post('/api/feeds', async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim().slice(0, 60);
    const urlRaw = String(req.body?.url || '').trim();
    const category = String(req.body?.category || 'custom').trim().toLowerCase().slice(0, 24);
    const rawRegion = String(req.body?.region || 'us').trim().toLowerCase();
    const region = ['us', 'india', 'custom'].includes(rawRegion) ? rawRegion : 'custom';

    if (!name || !urlRaw) {
      return res.status(400).json({ error: 'Feed name and RSS URL are required.' });
    }

    const safeUrl = await validatePublicUrl(urlRaw);
    const testFeed = {
      id: `custom-${Date.now()}`,
      name,
      region,
      category: category || 'custom',
      url: safeUrl
    };

    const result = await fetchSingleFeed(testFeed, true);
    if (!result.ok || result.items.length === 0) {
      return res.status(422).json({
        error: `Could not read RSS stories from that URL (${result.error || 'no items found'}).`
      });
    }

    const db = readDb();
    db.customFeeds.unshift(testFeed);
    writeDb(db);

    res.status(201).json({ feed: testFeed, sampleCount: result.items.length });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Invalid RSS feed URL' });
  }
});

// Delete a custom RSS feed
app.delete('/api/feeds/:id', (req, res) => {
  const db = readDb();
  const before = db.customFeeds.length;
  db.customFeeds = db.customFeeds.filter((f) => f.id !== req.params.id);
  if (db.customFeeds.length === before) {
    return res.status(404).json({ error: 'Custom feed not found' });
  }
  writeDb(db);
  res.json({ deleted: true });
});

// Fetch live US & India news stories
app.get('/api/news', async (req, res) => {
  try {
    const region = String(req.query.region || 'all').toLowerCase();
    const category = String(req.query.category || 'all').toLowerCase();
    const search = String(req.query.q || '').trim().toLowerCase();
    const forceRefresh = req.query.refresh === '1';

    const db = readDb();
    const allFeeds = [...NEWS_FEEDS, ...db.customFeeds];

    const regionFiltered =
      region === 'us' || region === 'india'
        ? allFeeds.filter((f) => (f.region || 'custom') === region)
        : allFeeds;

    let targetFeeds;
    if (category === 'all') {
      // Pick rich primary US & India channels across categories for fast aggregation
      const primaryIds = new Set([
        'nyt-home',
        'nbc-news',
        'cbs-us',
        'nyt-business',
        'nyt-tech',
        'ndtv-india',
        'toi-top',
        'hindu-national',
        'toi-business',
        'toi-sports'
      ]);
      targetFeeds = regionFiltered.filter(
        (f) => primaryIds.has(f.id) || f.id.startsWith('custom-')
      );
    } else if (category === 'custom') {
      targetFeeds = db.customFeeds.filter(
        (f) => region === 'all' || (f.region || 'custom') === region
      );
    } else {
      targetFeeds = regionFiltered.filter((f) => f.category === category);
    }

    const results = await Promise.all(
      targetFeeds.map((feed) => fetchSingleFeed(feed, forceRefresh))
    );

    const seenTitles = new Set();
    let articles = [];
    const feedStatus = [];

    for (const r of results) {
      feedStatus.push({
        id: r.feed.id,
        name: r.feed.name,
        region: r.feed.region || 'custom',
        ok: r.ok,
        count: r.items.length,
        error: r.error || null
      });
      for (const item of r.items) {
        const normTitle = item.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        if (!normTitle || seenTitles.has(normTitle)) continue;
        seenTitles.add(normTitle);
        articles.push(item);
      }
    }

    if (search) {
      articles = articles.filter(
        (a) =>
          a.title.toLowerCase().includes(search) ||
          a.summary.toLowerCase().includes(search) ||
          a.source.toLowerCase().includes(search) ||
          (a.region || '').toLowerCase().includes(search)
      );
    }

    // Sort newest first; when showing both US and India, interleave so both regions stay prominent
    articles.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

    if (region === 'all') {
      const usItems = articles.filter((a) => a.region === 'us');
      const inItems = articles.filter((a) => a.region === 'india');
      const otherItems = articles.filter((a) => a.region !== 'us' && a.region !== 'india');
      const interleaved = [];
      const maxLen = Math.max(usItems.length, inItems.length);
      for (let i = 0; i < maxLen; i++) {
        if (i < usItems.length) interleaved.push(usItems[i]);
        if (i < inItems.length) interleaved.push(inItems[i]);
      }
      articles = [...interleaved, ...otherItems];
    }

    res.json({
      fetchedAt: new Date().toISOString(),
      region,
      category,
      total: articles.length,
      articles: articles.slice(0, 72),
      feeds: feedStatus
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load news feeds', detail: err.message });
  }
});

// CORS-safe Image Proxy for HTML5 Canvas Video Rendering
app.get('/api/image-proxy', async (req, res) => {
  const rawUrl = String(req.query.url || '').trim();
  if (!rawUrl) {
    return res.status(400).send('Missing url parameter');
  }

  try {
    const safeUrl = await validatePublicUrl(rawUrl);
    const cached = imageCache.get(safeUrl);
    if (cached && Date.now() - cached.ts < IMAGE_CACHE_TTL) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=600');
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      return res.send(cached.buffer);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(safeUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; SamacharStudio/1.0)',
        Accept: 'image/avif,image/webp,image/apng,image/jpeg,image/png,image/*,*/*;q=0.8'
      }
    });
    clearTimeout(timeout);

    if (!resp.ok) {
      return res.status(502).send('Upstream image unavailable');
    }

    const contentType = (resp.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!contentType.startsWith('image/')) {
      return res.status(415).send('Target is not an image');
    }

    const arrayBuf = await resp.arrayBuffer();
    if (arrayBuf.byteLength > 8 * 1024 * 1024) {
      return res.status(413).send('Image too large');
    }

    const buffer = Buffer.from(arrayBuf);
    if (imageCache.size >= MAX_IMAGE_CACHE_ITEMS) {
      const oldestKey = imageCache.keys().next().value;
      imageCache.delete(oldestKey);
    }
    imageCache.set(safeUrl, { ts: Date.now(), contentType, buffer });

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=600');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    return res.send(buffer);
  } catch (err) {
    return res.status(400).send('Image proxy rejected: ' + (err.message || 'error'));
  }
});

// Saved Video Projects CRUD (local persistence)
app.get('/api/projects', (_req, res) => {
  const db = readDb();
  res.json({ projects: db.projects });
});

app.post('/api/projects', (req, res) => {
  const payload = req.body || {};
  const title = String(payload.title || 'US & India Daily News Bulletin').trim().slice(0, 100);
  const scenes = Array.isArray(payload.scenes) ? payload.scenes.slice(0, 20) : [];
  if (scenes.length === 0) {
    return res.status(400).json({ error: 'Add at least one news scene before saving.' });
  }

  const db = readDb();
  const now = new Date().toISOString();
  const existingIdx = payload.id
    ? db.projects.findIndex((p) => p.id === payload.id)
    : -1;

  const projectRecord = {
    id: existingIdx >= 0 ? db.projects[existingIdx].id : `proj-${Date.now()}`,
    title,
    channelName: String(payload.channelName || 'INDIA AMERICA TIMES').slice(0, 40),
    aspectRatio: payload.aspectRatio || '9:16',
    theme: payload.theme || 'crimson',
    musicTrack: payload.musicTrack || 'breaking',
    musicVolume: typeof payload.musicVolume === 'number' ? payload.musicVolume : 0.45,
    tickerText: String(payload.tickerText || '').slice(0, 500),
    showIntro: payload.showIntro !== false,
    showOutro: payload.showOutro !== false,
    showTicker: payload.showTicker !== false,
    scenes,
    createdAt: existingIdx >= 0 ? db.projects[existingIdx].createdAt : now,
    updatedAt: now
  };

  if (existingIdx >= 0) {
    db.projects[existingIdx] = projectRecord;
  } else {
    db.projects.unshift(projectRecord);
  }

  writeDb(db);
  res.status(existingIdx >= 0 ? 200 : 201).json({ project: projectRecord });
});

app.delete('/api/projects/:id', (req, res) => {
  const db = readDb();
  const before = db.projects.length;
  db.projects = db.projects.filter((p) => p.id !== req.params.id);
  if (db.projects.length === before) {
    return res.status(404).json({ error: 'Project not found' });
  }
  writeDb(db);
  res.json({ deleted: true });
});

// Explicit error-handling middleware (recommended for Vercel Functions)
app.use((err, _req, res, next) => {
  if (res.headersSent) return next(err);
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

if (require.main === module) {
  app.listen(PORT, HOST, () => {
    console.log(`India America Times running at http://localhost:${PORT}`);
  });
}

module.exports = app;
