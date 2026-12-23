import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// Secret Founder Passcode
const ADMIN_PASSCODE = process.env.ADMIN_PASSCODE || 'across2026';

app.use(cors());
app.use(express.json({ limit: '16mb' }));

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const WAITLIST_FILE = path.join(DATA_DIR, 'waitlist.json');
const ANALYTICS_FILE = path.join(DATA_DIR, 'analytics.json');
const SAAS_DEMAND_FILE = path.join(DATA_DIR, 'saas_requests.json');
const VIP_CODES_FILE = path.join(DATA_DIR, 'vip_codes.json');
const ADS_FILE = path.join(DATA_DIR, 'ads.json');
const ADS_MEDIA_DIR = path.join(DATA_DIR, 'ads-media');

if (!fs.existsSync(ADS_MEDIA_DIR)) {
  fs.mkdirSync(ADS_MEDIA_DIR, { recursive: true });
}
if (!fs.existsSync(ADS_FILE)) {
  fs.writeFileSync(ADS_FILE, JSON.stringify([], null, 2));
}

const ALLOWED_AD_DOMAINS = ['across.app', 'www.across.app', 'invocco.netlify.app', 'invoco.netlify.app'];
const ALLOWED_AD_MIMES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
};
const MAX_AD_IMAGE_BYTES = 10 * 1024 * 1024;

function validateAdTargetUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { valid: false, error: 'Destination URL is required.' };
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return { valid: true, normalized: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, error: 'Only http/https or internal "/" routes are allowed.' };
    }
    const host = parsed.hostname.toLowerCase();
    const ok = ALLOWED_AD_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
    if (!ok) {
      return { valid: false, error: `External domain "${host}" is not allowlisted for ACROSS house ads.` };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, error: 'Invalid destination URL.' };
  }
}

const VALID_TOOLS = {
  'converse-qa': 'Across ConverseQA',
  'solo-report': 'Across SoloReport',
  'review-flow': 'Across ReviewFlow',
  'commit-track': 'Across CommitTrack',
  'invoice-verify': 'Across InvoiceVerify',
  'order-hub': 'Across OrderHub',
  'ca-docflow': 'Across CA DocFlow',
  'support-lens': 'Across SupportLens'
};

const VIP_TTL_MS = 2 * 60 * 1000; // 2 minutes
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_MAX = 15;
const vipRateLimitMap = new Map();
const redeemingLocks = new Set();

function hashVipCode(code) {
  return crypto.createHash('sha256').update(String(code).trim().toUpperCase()).digest('hex');
}

function maskVipCode(code) {
  const parts = code.split('-');
  if (parts.length === 4) {
    return `${parts[0]}-${parts[1]}-${parts[2]}-**${parts[3].slice(-2)}`;
  }
  return code.slice(0, 8) + '****';
}

function generateSecureVipCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const randPart = (len) => {
    const bytes = crypto.randomBytes(len);
    let out = '';
    for (let i = 0; i < len; i++) {
      out += chars[bytes[i] % chars.length];
    }
    return out;
  };
  return `AC-VIP-${randPart(4)}-${randPart(4)}`;
}

function syncExpiredCodes(codes) {
  const now = Date.now();
  let changed = false;
  for (const c of codes) {
    if (c.status === 'Unused' && now > new Date(c.expiresAt).getTime()) {
      c.status = 'Expired';
      changed = true;
    }
  }
  return changed;
}

// Initialize storage files if missing with clean empty data (Zero Demo Data)
if (!fs.existsSync(WAITLIST_FILE)) {
  fs.writeFileSync(WAITLIST_FILE, JSON.stringify([], null, 2));
}
if (!fs.existsSync(VIP_CODES_FILE)) {
  fs.writeFileSync(VIP_CODES_FILE, JSON.stringify([], null, 2));
}

if (!fs.existsSync(SAAS_DEMAND_FILE)) {
  fs.writeFileSync(SAAS_DEMAND_FILE, JSON.stringify([], null, 2));
}

if (!fs.existsSync(ANALYTICS_FILE)) {
  fs.writeFileSync(ANALYTICS_FILE, JSON.stringify({
    pageVisits: 0,
    toolClicks: {},
    sandboxRuns: {},
    deviceStats: {
      desktop: 0,
      mobile: 0
    }
  }, null, 2));
}

// Helper: Extract client IP & device metadata
function getClientMeta(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = forwarded ? forwarded.split(',')[0].trim() : req.socket.remoteAddress || '127.0.0.1';
  const ua = req.headers['user-agent'] || '';

  let device = 'Desktop';
  if (/mobile|android|iphone|ipad|phone/i.test(ua)) {
    device = /ipad|tablet/i.test(ua) ? 'Tablet' : 'Mobile';
  }
  if (/windows/i.test(ua)) device += ' (Windows)';
  else if (/macintosh|mac os x/i.test(ua)) device += ' (macOS)';
  else if (/android/i.test(ua)) device += ' (Android)';
  else if (/iphone|ios/i.test(ua)) device += ' (iOS)';
  else if (/linux/i.test(ua)) device += ' (Linux)';

  return { ip, device };
}

// ========================================================
// FOUNDER AUTHENTICATION GATE
// ========================================================
app.post('/api/admin/auth', (req, res) => {
  const { passcode } = req.body;
  if (passcode === ADMIN_PASSCODE) {
    const token = 'founder_token_' + Buffer.from(Date.now().toString()).toString('base64');
    res.json({ success: true, token });
  } else {
    res.status(401).json({ success: false, error: 'Incorrect Passcode. Access Denied.' });
  }
});

// ========================================================
// SAAS ON DEMAND INQUIRIES API (WORLDWIDE CAPTURE)
// ========================================================
app.get('/api/saas-on-demand', (req, res) => {
  try {
    const data = JSON.parse(fs.readFileSync(SAAS_DEMAND_FILE, 'utf-8'));
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read requests' });
  }
});

app.post('/api/saas-on-demand', (req, res) => {
  try {
    const { ip, device } = getClientMeta(req);
    const body = req.body;

    const requestItem = {
      id: body.id || 'req_' + Date.now(),
      category: body.category || 'Custom Internal Tool',
      toolNameIdea: body.toolNameIdea || 'Custom SaaS Tool',
      description: body.description || '',
      currentWorkaround: body.currentWorkaround || '',
      targetUsers: body.targetUsers || '',
      email: body.email || null,
      whatsapp: body.whatsapp || null,
      phone: body.phone || null,
      instagram: body.instagram || null,
      device,
      ip,
      status: 'New',
      createdAt: body.createdAt || new Date().toISOString()
    };

    const data = JSON.parse(fs.readFileSync(SAAS_DEMAND_FILE, 'utf-8'));
    data.unshift(requestItem);
    fs.writeFileSync(SAAS_DEMAND_FILE, JSON.stringify(data, null, 2));

    console.log(`[SaaS on Demand] New submission from ${ip} (${device}): ${requestItem.toolNameIdea}`);
    res.json({ success: true, requestItem });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save SaaS request' });
  }
});

app.patch('/api/saas-on-demand/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const data = JSON.parse(fs.readFileSync(SAAS_DEMAND_FILE, 'utf-8'));
    const item = data.find(r => r.id === id);
    if (item) {
      item.status = status;
      fs.writeFileSync(SAAS_DEMAND_FILE, JSON.stringify(data, null, 2));
      res.json({ success: true, item });
    } else {
      res.status(404).json({ error: 'Item not found' });
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to update request' });
  }
});

app.delete('/api/saas-on-demand/:id', (req, res) => {
  try {
    const { id } = req.params;
    let data = JSON.parse(fs.readFileSync(SAAS_DEMAND_FILE, 'utf-8'));
    data = data.filter(r => r.id !== id);
    fs.writeFileSync(SAAS_DEMAND_FILE, JSON.stringify(data, null, 2));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete' });
  }
});

// ========================================================
// EARLY ACCESS WAITLIST API (WORLDWIDE CAPTURE)
// ========================================================
app.get('/api/waitlist', (req, res) => {
  try {
    const data = JSON.parse(fs.readFileSync(WAITLIST_FILE, 'utf-8'));
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read waitlist' });
  }
});

app.post('/api/waitlist', (req, res) => {
  let codeHash = null;
  try {
    const { ip, device } = getClientMeta(req);
    const body = req.body || {};
    const toolSlug = body.toolSlug;
    const rawVipCode = String(body.code || body.vipCode || '').trim().toUpperCase();

    if (!rawVipCode) {
      return res.status(400).json({
        success: false,
        errorCode: 'MISSING_CODE',
        error: 'VIP invitation code is required. Please generate your code to continue.'
      });
    }

    if (!toolSlug || !VALID_TOOLS[toolSlug]) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_TOOL',
        error: 'Please select a valid Across tool for early access.'
      });
    }

    codeHash = hashVipCode(rawVipCode);
    if (redeemingLocks.has(codeHash)) {
      return res.status(409).json({
        success: false,
        errorCode: 'USED_CODE',
        error: 'This invitation code has already been used.'
      });
    }
    redeemingLocks.add(codeHash);

    const vipCodes = JSON.parse(fs.readFileSync(VIP_CODES_FILE, 'utf-8'));
    const expiredChanged = syncExpiredCodes(vipCodes);
    const codeRecord = vipCodes.find((c) => c.codeHash === codeHash);

    if (!codeRecord) {
      if (expiredChanged) fs.writeFileSync(VIP_CODES_FILE, JSON.stringify(vipCodes, null, 2));
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_CODE',
        error: 'Invalid VIP invitation code. Please check your code and try again.'
      });
    }

    if (codeRecord.status === 'Revoked') {
      if (expiredChanged) fs.writeFileSync(VIP_CODES_FILE, JSON.stringify(vipCodes, null, 2));
      return res.status(400).json({
        success: false,
        errorCode: 'REVOKED_CODE',
        error: 'This invitation code has been revoked. Please generate a new one.'
      });
    }

    if (codeRecord.status === 'Used') {
      if (expiredChanged) fs.writeFileSync(VIP_CODES_FILE, JSON.stringify(vipCodes, null, 2));
      return res.status(400).json({
        success: false,
        errorCode: 'USED_CODE',
        error: 'This invitation code has already been used.'
      });
    }

    if (codeRecord.status === 'Expired' || Date.now() > new Date(codeRecord.expiresAt).getTime()) {
      codeRecord.status = 'Expired';
      fs.writeFileSync(VIP_CODES_FILE, JSON.stringify(vipCodes, null, 2));
      return res.status(400).json({
        success: false,
        errorCode: 'EXPIRED_CODE',
        error: 'Your VIP invitation code has expired. Please generate a new one.'
      });
    }

    if (codeRecord.toolSlug !== toolSlug) {
      if (expiredChanged) fs.writeFileSync(VIP_CODES_FILE, JSON.stringify(vipCodes, null, 2));
      return res.status(400).json({
        success: false,
        errorCode: 'WRONG_TOOL',
        error: `This invitation code is only valid for ${codeRecord.toolName}. Please generate a code for ${VALID_TOOLS[toolSlug]}.`
      });
    }

    const data = JSON.parse(fs.readFileSync(WAITLIST_FILE, 'utf-8'));
    const nextQueue = (data[0] ? (data[0].queueNumber || data.length) : 140) + 1;
    const entryId = body.id || 'wl_' + Date.now();
    const nowIso = new Date().toISOString();

    const entry = {
      id: entryId,
      name: body.name || null,
      email: body.email || null,
      phone: body.phone || null,
      instagram: body.instagram || null,
      preferredContact: body.preferredContact || 'email',
      role: body.role || 'Other',
      vipCodeMasked: codeRecord.codeMasked,
      toolSlug,
      queueNumber: nextQueue,
      device,
      ip,
      status: 'New',
      createdAt: body.createdAt || nowIso
    };

    // Atomic redemption + waitlist write
    codeRecord.status = 'Used';
    codeRecord.redeemedAt = nowIso;
    codeRecord.waitlistId = entryId;
    codeRecord.waitlistContact = [body.name, body.email || body.phone || body.instagram].filter(Boolean).join(' • ');

    fs.writeFileSync(VIP_CODES_FILE, JSON.stringify(vipCodes, null, 2));
    data.unshift(entry);
    fs.writeFileSync(WAITLIST_FILE, JSON.stringify(data, null, 2));

    // Update analytics
    const analytics = JSON.parse(fs.readFileSync(ANALYTICS_FILE, 'utf-8'));
    if (entry.toolSlug && entry.toolSlug !== 'all') {
      analytics.toolClicks[entry.toolSlug] = (analytics.toolClicks[entry.toolSlug] || 0) + 1;
    }
    fs.writeFileSync(ANALYTICS_FILE, JSON.stringify(analytics, null, 2));

    console.log(`[Waitlist] VIP Signup #${nextQueue} for ${toolSlug} (${codeRecord.codeMasked})`);
    res.json({ success: true, entry, queueNumber: nextQueue, isVip: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save waitlist entry' });
  } finally {
    if (codeHash) redeemingLocks.delete(codeHash);
  }
});

app.patch('/api/waitlist/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const data = JSON.parse(fs.readFileSync(WAITLIST_FILE, 'utf-8'));
    const item = data.find(w => w.id === id);
    if (item) {
      item.status = status;
      fs.writeFileSync(WAITLIST_FILE, JSON.stringify(data, null, 2));
      res.json({ success: true, item });
    } else {
      res.status(404).json({ error: 'Item not found' });
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to update waitlist item' });
  }
});

app.delete('/api/waitlist/:id', (req, res) => {
  try {
    const { id } = req.params;
    let data = JSON.parse(fs.readFileSync(WAITLIST_FILE, 'utf-8'));
    data = data.filter(w => w.id !== id);
    fs.writeFileSync(WAITLIST_FILE, JSON.stringify(data, null, 2));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete' });
  }
});

// ========================================================
// VIP INVITATION CODE GENERATOR & ADMIN MANAGEMENT API
// ========================================================
app.post('/api/vip-codes/generate', (req, res) => {
  try {
    const { ip } = getClientMeta(req);
    const now = Date.now();
    const history = (vipRateLimitMap.get(ip) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (history.length >= RATE_LIMIT_MAX) {
      return res.status(429).json({ error: 'Too many VIP code requests. Please wait a few minutes and try again.' });
    }
    history.push(now);
    vipRateLimitMap.set(ip, history);

    const { toolSlug } = req.body || {};
    if (!toolSlug || !VALID_TOOLS[toolSlug]) {
      return res.status(400).json({ error: 'Please select a valid Across tool.' });
    }

    const vipCodes = JSON.parse(fs.readFileSync(VIP_CODES_FILE, 'utf-8'));
    syncExpiredCodes(vipCodes);

    let code = '';
    let codeHash = '';
    for (let attempt = 0; attempt < 10; attempt++) {
      code = generateSecureVipCode();
      codeHash = hashVipCode(code);
      if (!vipCodes.some((c) => c.codeHash === codeHash)) break;
    }

    const createdAt = new Date(now).toISOString();
    const expiresAt = new Date(now + VIP_TTL_MS).toISOString();

    const record = {
      id: 'vip_' + now + '_' + crypto.randomBytes(2).toString('hex'),
      codeHash,
      codeMasked: maskVipCode(code),
      toolSlug,
      toolName: VALID_TOOLS[toolSlug],
      status: 'Unused',
      createdAt,
      expiresAt,
      redeemedAt: null,
      revokedAt: null,
      waitlistId: null,
      waitlistContact: null
    };

    vipCodes.unshift(record);
    fs.writeFileSync(VIP_CODES_FILE, JSON.stringify(vipCodes, null, 2));

    res.json({
      success: true,
      code,
      toolSlug,
      toolName: record.toolName,
      createdAt,
      expiresAt,
      serverNow: createdAt
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate VIP code' });
  }
});

app.post('/api/vip-codes/check', (req, res) => {
  try {
    const rawCode = String(req.body?.code || '').trim().toUpperCase();
    if (!rawCode) {
      return res.status(400).json({ valid: false, status: 'Invalid' });
    }
    const codeHash = hashVipCode(rawCode);
    const vipCodes = JSON.parse(fs.readFileSync(VIP_CODES_FILE, 'utf-8'));
    const changed = syncExpiredCodes(vipCodes);
    if (changed) fs.writeFileSync(VIP_CODES_FILE, JSON.stringify(vipCodes, null, 2));

    const record = vipCodes.find((c) => c.codeHash === codeHash);
    if (!record) {
      return res.json({ valid: false, status: 'Invalid', serverNow: new Date().toISOString() });
    }
    return res.json({
      valid: record.status === 'Unused',
      status: record.status,
      toolSlug: record.toolSlug,
      toolName: record.toolName,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      serverNow: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to verify code status' });
  }
});

app.get('/api/admin/vip-codes', (req, res) => {
  const passcode = req.headers['x-admin-passcode'];
  if (passcode !== ADMIN_PASSCODE) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const vipCodes = JSON.parse(fs.readFileSync(VIP_CODES_FILE, 'utf-8'));
    const changed = syncExpiredCodes(vipCodes);
    if (changed) fs.writeFileSync(VIP_CODES_FILE, JSON.stringify(vipCodes, null, 2));

    const stats = {
      total: vipCodes.length,
      unused: vipCodes.filter((c) => c.status === 'Unused').length,
      used: vipCodes.filter((c) => c.status === 'Used').length,
      expired: vipCodes.filter((c) => c.status === 'Expired').length,
      revoked: vipCodes.filter((c) => c.status === 'Revoked').length
    };
    res.json({ codes: vipCodes, stats });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load VIP codes' });
  }
});

app.post('/api/admin/vip-codes/:id/revoke', (req, res) => {
  const passcode = req.headers['x-admin-passcode'];
  if (passcode !== ADMIN_PASSCODE) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const vipCodes = JSON.parse(fs.readFileSync(VIP_CODES_FILE, 'utf-8'));
    syncExpiredCodes(vipCodes);
    const record = vipCodes.find((c) => c.id === req.params.id);
    if (!record) return res.status(404).json({ error: 'Code not found' });
    if (record.status !== 'Unused') {
      return res.status(400).json({ error: `Cannot revoke code with status: ${record.status}` });
    }
    record.status = 'Revoked';
    record.revokedAt = new Date().toISOString();
    fs.writeFileSync(VIP_CODES_FILE, JSON.stringify(vipCodes, null, 2));
    res.json({ success: true, record });
  } catch (err) {
    res.status(500).json({ error: 'Failed to revoke code' });
  }
});

// ========================================================
// TELEMETRY & ANALYTICS API
// ========================================================
app.get('/api/analytics', (req, res) => {
  try {
    const analytics = JSON.parse(fs.readFileSync(ANALYTICS_FILE, 'utf-8'));
    const waitlist = JSON.parse(fs.readFileSync(WAITLIST_FILE, 'utf-8'));
    const saasRequests = JSON.parse(fs.readFileSync(SAAS_DEMAND_FILE, 'utf-8'));

    res.json({
      ...analytics,
      waitlistCount: waitlist.length,
      saasRequestsCount: saasRequests.length
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to read analytics' });
  }
});

app.post('/api/analytics/event', (req, res) => {
  try {
    const { type, slug } = req.body;
    const { device } = getClientMeta(req);
    const analytics = JSON.parse(fs.readFileSync(ANALYTICS_FILE, 'utf-8'));

    if (type === 'visit') {
      analytics.pageVisits++;
      if (device.includes('Mobile')) {
        analytics.deviceStats.mobile++;
      } else {
        analytics.deviceStats.desktop++;
      }
    }
    if (type === 'tool_click' && slug) analytics.toolClicks[slug] = (analytics.toolClicks[slug] || 0) + 1;
    if (type === 'sandbox_run' && slug) analytics.sandboxRuns[slug] = (analytics.sandboxRuns[slug] || 0) + 1;

    fs.writeFileSync(ANALYTICS_FILE, JSON.stringify(analytics, null, 2));
    res.json({ success: true, analytics });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update event' });
  }
});

// ========================================================
// PURGE / RESET DEMO DATA ENDPOINT
// ========================================================
app.post('/api/admin/clear-demo', (req, res) => {
  try {
    const { passcode } = req.body;
    if (passcode !== ADMIN_PASSCODE) {
      return res.status(401).json({ error: 'Unauthorized passcode' });
    }
    fs.writeFileSync(WAITLIST_FILE, JSON.stringify([], null, 2));
    fs.writeFileSync(SAAS_DEMAND_FILE, JSON.stringify([], null, 2));
    fs.writeFileSync(ANALYTICS_FILE, JSON.stringify({
      pageVisits: 0,
      toolClicks: {},
      sandboxRuns: {},
      deviceStats: { desktop: 0, mobile: 0 }
    }, null, 2));
    res.json({ success: true, message: 'All demo data has been purged successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to purge data' });
  }
});

// ========================================================
// FIRST-PARTY HOUSE ADS & VISUAL PLACEMENT API
// ========================================================
app.get('/api/ads', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  try {
    const ads = JSON.parse(fs.readFileSync(ADS_FILE, 'utf-8'));
    const activeAds = ads
      .filter((a) => a.is_active === true && Boolean(a.slot_id))
      .sort((a, b) => (a.display_order || 0) - (b.display_order || 0) || new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    res.json(activeAds);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load active ads' });
  }
});

app.get('/api/ads/media/:filename', (req, res) => {
  const safeName = path.basename(req.params.filename || '');
  const filePath = path.join(ADS_MEDIA_DIR, safeName);
  if (!safeName || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Media not found' });
  }
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(filePath);
});

app.get('/api/admin/ads', (req, res) => {
  if (req.headers['x-admin-passcode'] !== ADMIN_PASSCODE) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  res.setHeader('Cache-Control', 'no-store');
  try {
    const ads = JSON.parse(fs.readFileSync(ADS_FILE, 'utf-8'));
    res.json(ads);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read ads' });
  }
});

app.post('/api/admin/ads/upload', (req, res) => {
  if (req.headers['x-admin-passcode'] !== ADMIN_PASSCODE) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const { mimeType, dataBase64 } = req.body || {};
    const ext = ALLOWED_AD_MIMES[String(mimeType || '').toLowerCase()];
    if (!ext) {
      return res.status(400).json({ error: 'Only PNG, JPG, and WebP images are allowed.' });
    }
    const cleanBase64 = String(dataBase64 || '').replace(/^data:[^;]+;base64,/, '');
    if (!cleanBase64) {
      return res.status(400).json({ error: 'Empty image payload.' });
    }
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length > MAX_AD_IMAGE_BYTES) {
      return res.status(400).json({ error: 'Image size exceeds the 10 MB maximum limit.' });
    }
    const filename = `${crypto.randomUUID()}.${ext}`;
    fs.writeFileSync(path.join(ADS_MEDIA_DIR, filename), buffer);
    res.json({ success: true, image_url: `/api/ads/media/${filename}`, filename });
  } catch (err) {
    res.status(500).json({ error: 'Failed to upload ad image' });
  }
});

app.post('/api/admin/ads', (req, res) => {
  if (req.headers['x-admin-passcode'] !== ADMIN_PASSCODE) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const body = req.body || {};
    const urlCheck = validateAdTargetUrl(body.target_url);
    if (!urlCheck.valid) {
      return res.status(400).json({ error: urlCheck.error });
    }
    if (!body.title || !body.image_url) {
      return res.status(400).json({ error: 'Ad title and uploaded image are required.' });
    }
    const now = new Date().toISOString();
    const ad = {
      id: crypto.randomUUID(),
      title: String(body.title).trim(),
      image_url: String(body.image_url).trim(),
      mobile_image_url: body.mobile_image_url ? String(body.mobile_image_url).trim() : '',
      alt_text: String(body.alt_text || body.title).trim(),
      target_url: urlCheck.normalized,
      target_scope: String(body.target_scope || 'landing'),
      slot_id: String(body.slot_id || ''),
      width_preset: ['compact', 'standard', 'wide'].includes(body.width_preset) ? body.width_preset : 'standard',
      alignment: ['left', 'center', 'right'].includes(body.alignment) ? body.alignment : 'center',
      device_visibility: ['all', 'desktop', 'mobile'].includes(body.device_visibility) ? body.device_visibility : 'all',
      offset_x: Number.isFinite(Number(body.offset_x)) ? Number(body.offset_x) : 0,
      offset_y: Number.isFinite(Number(body.offset_y)) ? Number(body.offset_y) : 0,
      custom_width: body.custom_width ? Math.max(120, Math.min(1400, Number(body.custom_width))) : null,
      custom_height: body.custom_height ? Math.max(60, Math.min(900, Number(body.custom_height))) : null,
      is_active: Boolean(body.is_active),
      display_order: Number.isFinite(Number(body.display_order)) ? Number(body.display_order) : 0,
      created_at: now,
      updated_at: now,
    };
    const ads = JSON.parse(fs.readFileSync(ADS_FILE, 'utf-8'));
    ads.unshift(ad);
    fs.writeFileSync(ADS_FILE, JSON.stringify(ads, null, 2));
    res.json({ success: true, ad });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create ad' });
  }
});

app.patch('/api/admin/ads/:id', (req, res) => {
  if (req.headers['x-admin-passcode'] !== ADMIN_PASSCODE) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const ads = JSON.parse(fs.readFileSync(ADS_FILE, 'utf-8'));
    const ad = ads.find((a) => a.id === req.params.id);
    if (!ad) return res.status(404).json({ error: 'Ad not found' });

    const body = req.body || {};
    if (body.target_url !== undefined) {
      const urlCheck = validateAdTargetUrl(body.target_url);
      if (!urlCheck.valid) return res.status(400).json({ error: urlCheck.error });
      ad.target_url = urlCheck.normalized;
    }
    if (body.title !== undefined) ad.title = String(body.title).trim();
    if (body.image_url !== undefined) ad.image_url = String(body.image_url).trim();
    if (body.mobile_image_url !== undefined) ad.mobile_image_url = String(body.mobile_image_url).trim();
    if (body.alt_text !== undefined) ad.alt_text = String(body.alt_text).trim();
    if (body.target_scope !== undefined) ad.target_scope = String(body.target_scope);
    if (body.slot_id !== undefined) ad.slot_id = String(body.slot_id);
    if (body.width_preset !== undefined && ['compact', 'standard', 'wide'].includes(body.width_preset)) {
      ad.width_preset = body.width_preset;
    }
    if (body.alignment !== undefined && ['left', 'center', 'right'].includes(body.alignment)) {
      ad.alignment = body.alignment;
    }
    if (body.device_visibility !== undefined && ['all', 'desktop', 'mobile'].includes(body.device_visibility)) {
      ad.device_visibility = body.device_visibility;
    }
    if (body.offset_x !== undefined && Number.isFinite(Number(body.offset_x))) {
      ad.offset_x = Number(body.offset_x);
    }
    if (body.offset_y !== undefined && Number.isFinite(Number(body.offset_y))) {
      ad.offset_y = Number(body.offset_y);
    }
    if (body.custom_width !== undefined) {
      ad.custom_width = body.custom_width === null || body.custom_width === 0 ? null : Math.max(120, Math.min(1400, Number(body.custom_width)));
    }
    if (body.custom_height !== undefined) {
      ad.custom_height = body.custom_height === null || body.custom_height === 0 ? null : Math.max(60, Math.min(900, Number(body.custom_height)));
    }
    if (body.is_active !== undefined) ad.is_active = Boolean(body.is_active);
    if (body.display_order !== undefined && Number.isFinite(Number(body.display_order))) {
      ad.display_order = Number(body.display_order);
    }
    ad.updated_at = new Date().toISOString();

    fs.writeFileSync(ADS_FILE, JSON.stringify(ads, null, 2));
    res.json({ success: true, ad });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update ad' });
  }
});

app.delete('/api/admin/ads/:id', (req, res) => {
  if (req.headers['x-admin-passcode'] !== ADMIN_PASSCODE) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const ads = JSON.parse(fs.readFileSync(ADS_FILE, 'utf-8'));
    const idx = ads.findIndex((a) => a.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Ad not found' });

    const [removed] = ads.splice(idx, 1);
    fs.writeFileSync(ADS_FILE, JSON.stringify(ads, null, 2));

    for (const urlField of [removed.image_url, removed.mobile_image_url]) {
      if (urlField && urlField.startsWith('/api/ads/media/')) {
        const safeName = path.basename(urlField);
        const filePath = path.join(ADS_MEDIA_DIR, safeName);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      }
    }

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete ad' });
  }
});

// ========================================================
// STATIC SERVING OF PRODUCTION BUILD (UNIFIED FULL-STACK)
// ========================================================
const DIST_DIR = path.join(__dirname, '..', 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Across Full-Stack OS Server running on http://0.0.0.0:${PORT}`);
});
