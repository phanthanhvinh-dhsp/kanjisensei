import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DB_PATH = process.env.KANJI_DB_PATH
  ? path.resolve(process.env.KANJI_DB_PATH)
  : path.join(__dirname, 'database.json');
const DATABASE_URL = (process.env.DATABASE_URL || '').trim();
const ADMIN_INITIAL_PASSWORD = process.env.ADMIN_INITIAL_PASSWORD || 'Admin@2026';
const CATALOG_PATH = path.join(ROOT_DIR, 'src', 'data', 'kanjiCatalog.json');
const PORT = Number(process.env.KANJI_API_PORT || 5174);
const HOST = process.env.KANJI_API_HOST || '127.0.0.1';

// Load Kanji -> JLPT map for accurate per-level admin metrics
let kanjiLevelMap = {};
try {
  const raw = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8'));
  for (const item of raw) {
    kanjiLevelMap[item.id] = item.jlpt;
  }
} catch (err) {
  console.warn('[KanjiSensei API] Could not load kanjiCatalog.json:', err.message);
}

const VALID_LEVELS = new Set(['N5', 'N4', 'N3', 'N2', 'N1']);
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

// ---- Password hashing (scrypt + per-user random salt) ----
function hashPassword(password, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  const actualBuf = crypto.scryptSync(String(password), salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function createDefaultStore(fullName, targetJlpt = 'N5') {
  return {
    version: 1,
    createdAt: Date.now(),
    settings: {
      learnerName: fullName || 'Người học tiếng Nhật',
      targetJlpt: VALID_LEVELS.has(targetJlpt) ? targetJlpt : 'N5',
      dailyNewGoal: 5,
      dailyReviewGoal: 20,
      theme: 'light',
      autoPlayAudio: false,
      showHanVietHint: true,
    },
    progress: {},
    mistakes: [],
    dailyStats: {},
    sessions: [],
  };
}

function createSeedAnnouncements(now = Date.now()) {
  return [
    {
      id: 'ann_welcome_v1',
      title: 'Chào mừng đến với Bảng xếp hạng KanjiSensei!',
      body: 'Học đều mỗi ngày, ôn SRS đúng nhịp và gõ đáp án để tích điểm XP. Toàn bộ kho 2.185 Hán tự N5–N1 đã có đánh số nét chuẩn KanjiVG và hỗ trợ cài App PWA trên điện thoại/iPad.',
      pinned: true,
      authorName: 'Quản trị viên hệ thống',
      createdAt: now,
    },
  ];
}

function createSeedAdmin(now = Date.now()) {
  return {
    id: 'usr_admin_root',
    username: 'admin',
    email: 'admin@kanjisensei.vn',
    fullName: 'Quản trị viên hệ thống',
    passwordHash: hashPassword(ADMIN_INITIAL_PASSWORD),
    role: 'admin',
    status: 'active',
    targetJlpt: 'N1',
    createdAt: now,
    lastLoginAt: null,
    loginCount: 0,
  };
}

// ========================================================
// STORAGE BACKEND: PostgreSQL (DATABASE_URL) or Local JSON
// ========================================================
const isLocalPg =
  DATABASE_URL.includes('localhost') ||
  DATABASE_URL.includes('127.0.0.1') ||
  DATABASE_URL.includes('sslmode=disable');

const pgPool = DATABASE_URL
  ? new pg.Pool({
      connectionString: DATABASE_URL,
      ssl: isLocalPg ? false : { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 15000,
    })
  : null;

if (pgPool) {
  pgPool.on('error', (err) => {
    console.error('[KanjiSensei PG Pool Error]', err.message);
  });
}

let db = {
  version: 1,
  users: [],
  stores: {},
  sessions: {},
  announcements: [],
};

let dbInitPromise = null;

function saveJsonDb(state) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const tmpPath = `${DB_PATH}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}

function loadJsonDb() {
  if (fs.existsSync(DB_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
      if (parsed && Array.isArray(parsed.users) && parsed.stores && parsed.sessions) {
        if (!Array.isArray(parsed.announcements)) {
          parsed.announcements = createSeedAnnouncements();
          saveJsonDb(parsed);
        }
        return parsed;
      }
    } catch (err) {
      console.error('[KanjiSensei API] Corrupt database.json, recreating backup:', err.message);
      fs.copyFileSync(DB_PATH, `${DB_PATH}.bak.${Date.now()}`);
    }
  }
  const now = Date.now();
  const admin = createSeedAdmin(now);
  const fresh = {
    version: 1,
    users: [admin],
    stores: {
      [admin.id]: createDefaultStore(admin.fullName, admin.targetJlpt),
    },
    sessions: {},
    announcements: createSeedAnnouncements(now),
  };
  saveJsonDb(fresh);
  return fresh;
}

async function initPostgresDb() {
  await pgPool.query(`
    CREATE TABLE IF NOT EXISTS ks_users (
      id TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS ks_stores (
      user_id TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS ks_sessions (
      token TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      expires_at BIGINT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ks_announcements (
      id TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      created_at BIGINT NOT NULL
    );
  `);

  const now = Date.now();
  await pgPool.query('DELETE FROM ks_sessions WHERE expires_at < $1', [now]);

  const [usersRes, storesRes, sessionsRes, annsRes] = await Promise.all([
    pgPool.query('SELECT id, data FROM ks_users'),
    pgPool.query('SELECT user_id, data FROM ks_stores'),
    pgPool.query('SELECT token, data FROM ks_sessions WHERE expires_at >= $1', [now]),
    pgPool.query('SELECT id, data FROM ks_announcements ORDER BY created_at DESC LIMIT 30'),
  ]);

  const loaded = {
    version: 1,
    users: usersRes.rows.map((r) => r.data),
    stores: {},
    sessions: {},
    announcements: annsRes.rows.map((r) => r.data),
  };
  for (const row of storesRes.rows) {
    loaded.stores[row.user_id] = row.data;
  }
  for (const row of sessionsRes.rows) {
    loaded.sessions[row.token] = row.data;
  }

  // Ensure at least one admin account exists
  if (!loaded.users.some((u) => u.role === 'admin')) {
    const admin = createSeedAdmin(now);
    const adminStore = createDefaultStore(admin.fullName, admin.targetJlpt);
    loaded.users.unshift(admin);
    loaded.stores[admin.id] = adminStore;
    await pgPool.query(
      'INSERT INTO ks_users (id, data, updated_at) VALUES ($1, $2::jsonb, NOW()) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()',
      [admin.id, JSON.stringify(admin)]
    );
    await pgPool.query(
      'INSERT INTO ks_stores (user_id, data, updated_at) VALUES ($1, $2::jsonb, NOW()) ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()',
      [admin.id, JSON.stringify(adminStore)]
    );
  }

  // Seed welcome announcement on completely fresh DB
  if (loaded.announcements.length === 0 && usersRes.rows.length === 0) {
    const seeds = createSeedAnnouncements(now);
    loaded.announcements = seeds;
    for (const ann of seeds) {
      await pgPool.query(
        'INSERT INTO ks_announcements (id, data, created_at) VALUES ($1, $2::jsonb, $3) ON CONFLICT (id) DO NOTHING',
        [ann.id, JSON.stringify(ann), ann.createdAt]
      );
    }
  }

  db = loaded;
  console.log(`[KanjiSensei DB] PostgreSQL connected | Users: ${db.users.length}`);
}

export function getDbEngine() {
  return pgPool ? 'postgres' : 'json';
}

export async function ensureDbReady() {
  if (!dbInitPromise) {
    dbInitPromise = (async () => {
      if (pgPool) {
        await initPostgresDb();
      } else {
        db = loadJsonDb();
        if (!db.users.some((u) => u.role === 'admin')) {
          const admin = createSeedAdmin(Date.now());
          db.users.unshift(admin);
          db.stores[admin.id] = createDefaultStore(admin.fullName, admin.targetJlpt);
          saveJsonDb(db);
        }
      }
    })().catch((err) => {
      dbInitPromise = null;
      throw err;
    });
  }
  await dbInitPromise;
}

// ---- Row-level durable persistence helpers ----
async function persistUser(user) {
  if (pgPool) {
    await pgPool.query(
      'INSERT INTO ks_users (id, data, updated_at) VALUES ($1, $2::jsonb, NOW()) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()',
      [user.id, JSON.stringify(user)]
    );
  } else {
    saveJsonDb(db);
  }
}

async function persistStore(userId, store) {
  if (pgPool) {
    await pgPool.query(
      'INSERT INTO ks_stores (user_id, data, updated_at) VALUES ($1, $2::jsonb, NOW()) ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()',
      [userId, JSON.stringify(store)]
    );
  } else {
    saveJsonDb(db);
  }
}

async function persistSession(token, sess) {
  if (pgPool) {
    await pgPool.query(
      'INSERT INTO ks_sessions (token, data, expires_at) VALUES ($1, $2::jsonb, $3) ON CONFLICT (token) DO UPDATE SET data = EXCLUDED.data, expires_at = EXCLUDED.expires_at',
      [token, JSON.stringify(sess), sess.expiresAt]
    );
  } else {
    saveJsonDb(db);
  }
}

async function removeSession(token) {
  delete db.sessions[token];
  if (pgPool) {
    await pgPool.query('DELETE FROM ks_sessions WHERE token = $1', [token]);
  } else {
    saveJsonDb(db);
  }
}

async function removeUserSessions(userId) {
  for (const [tok, sess] of Object.entries(db.sessions)) {
    if (sess && sess.userId === userId) delete db.sessions[tok];
  }
  if (pgPool) {
    await pgPool.query("DELETE FROM ks_sessions WHERE data->>'userId' = $1", [userId]);
  } else {
    saveJsonDb(db);
  }
}

async function persistAnnouncement(ann) {
  if (pgPool) {
    await pgPool.query(
      'INSERT INTO ks_announcements (id, data, created_at) VALUES ($1, $2::jsonb, $3) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data',
      [ann.id, JSON.stringify(ann), ann.createdAt]
    );
  } else {
    saveJsonDb(db);
  }
}

async function removeAnnouncement(annId) {
  db.announcements = (db.announcements || []).filter((a) => a.id !== annId);
  if (pgPool) {
    await pgPool.query('DELETE FROM ks_announcements WHERE id = $1', [annId]);
  } else {
    saveJsonDb(db);
  }
}

async function deleteUserCascade(userId) {
  const idx = db.users.findIndex((u) => u.id === userId);
  if (idx >= 0) db.users.splice(idx, 1);
  delete db.stores[userId];
  for (const [tok, sess] of Object.entries(db.sessions)) {
    if (sess && sess.userId === userId) delete db.sessions[tok];
  }
  if (pgPool) {
    await Promise.all([
      pgPool.query('DELETE FROM ks_users WHERE id = $1', [userId]),
      pgPool.query('DELETE FROM ks_stores WHERE user_id = $1', [userId]),
      pgPool.query("DELETE FROM ks_sessions WHERE data->>'userId' = $1", [userId]),
    ]);
  } else {
    saveJsonDb(db);
  }
}

function sanitizeUser(u) {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    fullName: u.fullName,
    role: u.role,
    status: u.status,
    targetJlpt: u.targetJlpt,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
    loginCount: u.loginCount || 0,
  };
}

function getDateKey(ts = Date.now()) {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function computeStreak(dailyStats) {
  let streak = 0;
  const now = new Date();
  const todayKey = getDateKey(now.getTime());
  const startOffset =
    dailyStats[todayKey] &&
    dailyStats[todayKey].reviewsCount + dailyStats[todayKey].newLearnedCount > 0
      ? 0
      : 1;
  for (let i = startOffset; i < 365; i++) {
    const d = new Date(now.getTime() - i * 86400000);
    const k = getDateKey(d.getTime());
    const st = dailyStats[k];
    if (st && st.reviewsCount + st.newLearnedCount > 0) streak++;
    else break;
  }
  return streak;
}

function computeUserMetrics(store) {
  const now = Date.now();
  const safeStore = store || createDefaultStore('');
  const progressEntries = Object.values(safeStore.progress || {});
  let studiedCount = 0;
  let masteredCount = 0;
  let reviewCount = 0;
  let learningCount = 0;
  let dueNowCount = 0;
  let totalReviews = 0;
  let totalAttempts = 0;
  let totalCorrect = 0;
  let lastActivityAt = null;
  const masteredByLevel = { N5: 0, N4: 0, N3: 0, N2: 0, N1: 0 };

  for (const p of progressEntries) {
    if (!p || p.status === 'new') continue;
    studiedCount++;
    if (p.status === 'mastered') {
      masteredCount++;
      const lvl = kanjiLevelMap[p.kanjiId];
      if (lvl && masteredByLevel[lvl] !== undefined) masteredByLevel[lvl]++;
    } else if (p.status === 'review') {
      reviewCount++;
    } else {
      learningCount++;
    }
    if (p.dueAt && p.dueAt <= now) dueNowCount++;
    totalReviews += p.totalReviews || 0;
    if (p.lastReviewedAt && (!lastActivityAt || p.lastReviewedAt > lastActivityAt)) {
      lastActivityAt = p.lastReviewedAt;
    }
    for (const st of [
      p.meaningStats,
      p.onyomiStats,
      p.kunyomiStats,
      p.writingStats,
      p.vocabContextStats,
    ]) {
      if (st) {
        totalAttempts += st.attempts || 0;
        totalCorrect += st.correct || 0;
      }
    }
  }

  return {
    studiedCount,
    masteredCount,
    reviewCount,
    learningCount,
    dueNowCount,
    totalReviews,
    accuracyPct: totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0,
    currentStreak: computeStreak(safeStore.dailyStats || {}),
    mistakesCount: Array.isArray(safeStore.mistakes) ? safeStore.mistakes.length : 0,
    sessionsCount: Array.isArray(safeStore.sessions) ? safeStore.sessions.length : 0,
    lastActivityAt,
    masteredByLevel,
  };
}

function computeWeeklyTurns(dailyStats) {
  let sum = 0;
  const now = Date.now();
  for (let i = 0; i < 7; i++) {
    const k = getDateKey(now - i * 86400000);
    const st = dailyStats?.[k];
    if (st) sum += (st.reviewsCount || 0) + (st.newLearnedCount || 0);
  }
  return sum;
}

function buildLeaderboardEntry(user, store) {
  const safeStore = store || createDefaultStore(user.fullName, user.targetJlpt);
  const metrics = computeUserMetrics(safeStore);
  const weeklyTurns = computeWeeklyTurns(safeStore.dailyStats || {});
  const score =
    metrics.masteredCount * 25 +
    metrics.studiedCount * 6 +
    metrics.totalReviews * 2 +
    metrics.currentStreak * 15;
  return {
    id: user.id,
    username: user.username,
    fullName: safeStore.settings?.learnerName || user.fullName,
    avatarDataUrl: safeStore.settings?.avatarDataUrl || undefined,
    role: user.role,
    targetJlpt: user.targetJlpt,
    score,
    masteredCount: metrics.masteredCount,
    studiedCount: metrics.studiedCount,
    totalReviews: metrics.totalReviews,
    weeklyTurns,
    accuracyPct: metrics.accuracyPct,
    currentStreak: metrics.currentStreak,
    lastActivityAt: metrics.lastActivityAt,
  };
}

async function createSession(userId) {
  const now = Date.now();
  for (const [tok, sess] of Object.entries(db.sessions)) {
    if (!sess || sess.expiresAt < now) delete db.sessions[tok];
  }
  const token = crypto.randomBytes(32).toString('hex');
  const sessObj = {
    userId,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };
  db.sessions[token] = sessObj;
  await persistSession(token, sessObj);
  return token;
}

async function authenticate(req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  const sess = db.sessions[token];
  if (!sess || sess.expiresAt < Date.now()) {
    if (sess) {
      await removeSession(token);
    }
    return null;
  }
  const user = db.users.find((u) => u.id === sess.userId);
  if (!user || user.status !== 'active') return null;
  return { user, token };
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Dữ liệu gửi lên quá lớn.'));
        req.destroy();
        return;
      }
      raw += chunk.toString('utf-8');
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Định dạng JSON không hợp lệ.'));
      }
    });
    req.on('error', reject);
  });
}

function validateNewAccountFields({ username, email, fullName, password, targetJlpt }) {
  const cleanUser = String(username || '').trim().toLowerCase();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(fullName || '').trim();
  const cleanPass = String(password || '');
  const cleanLevel = VALID_LEVELS.has(targetJlpt) ? targetJlpt : 'N5';

  if (cleanName.length < 2 || cleanName.length > 60) {
    return { error: 'Họ và tên phải có từ 2 đến 60 ký tự.' };
  }
  if (!/^[a-z0-9_.-]{3,24}$/.test(cleanUser)) {
    return { error: 'Tên đăng nhập gồm 3–24 ký tự không dấu (chữ, số, ., _, -).' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { error: 'Địa chỉ email không hợp lệ.' };
  }
  if (cleanPass.length < 6) {
    return { error: 'Mật khẩu phải có ít nhất 6 ký tự.' };
  }
  if (db.users.some((u) => u.username.toLowerCase() === cleanUser)) {
    return { error: `Tên đăng nhập "${cleanUser}" đã có người sử dụng.` };
  }
  if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return { error: `Email "${cleanEmail}" đã được đăng ký trước đó.` };
  }

  return {
    cleanUser,
    cleanEmail,
    cleanName,
    cleanPass,
    cleanLevel,
  };
}

export async function handleApiRequest(req, res, next) {
  const rawUrl = req.url || '/';
  if (!rawUrl.startsWith('/api/')) {
    if (typeof next === 'function') return next();
    return sendJson(res, 404, { error: 'Not found' });
  }
  const urlObj = new URL(rawUrl, `http://${HOST}:${PORT}`);
  const pathname = urlObj.pathname;
  const method = req.method || 'GET';

  try {
    await ensureDbReady();

    // ---- Health ----
    if ((method === 'GET' || method === 'HEAD') && pathname === '/api/health') {
      if (method === 'HEAD') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end();
        return;
      }
      return sendJson(res, 200, {
        ok: true,
        mode: 'server',
        dbEngine: getDbEngine(),
        totalUsers: db.users.length,
        timestamp: Date.now(),
      });
    }

    // ---- Open Registration ----
    if (method === 'POST' && pathname === '/api/auth/register') {
      const body = await readJsonBody(req);
      const check = validateNewAccountFields(body);
      if (check.error) return sendJson(res, 400, { error: check.error });

      const now = Date.now();
      const userId = `usr_${now}_${crypto.randomBytes(4).toString('hex')}`;
      const newUser = {
        id: userId,
        username: check.cleanUser,
        email: check.cleanEmail,
        fullName: check.cleanName,
        passwordHash: hashPassword(check.cleanPass),
        role: 'learner',
        status: 'active',
        targetJlpt: check.cleanLevel,
        createdAt: now,
        lastLoginAt: now,
        loginCount: 1,
      };
      const initStore = createDefaultStore(check.cleanName, check.cleanLevel);
      db.users.push(newUser);
      db.stores[userId] = initStore;
      await Promise.all([persistUser(newUser), persistStore(userId, initStore)]);
      const token = await createSession(userId);

      return sendJson(res, 201, {
        token,
        user: sanitizeUser(newUser),
        store: initStore,
        storageMode: 'server',
      });
    }

    // ---- Login ----
    if (method === 'POST' && pathname === '/api/auth/login') {
      const body = await readJsonBody(req);
      const identifier = String(body.identifier || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!identifier || !password) {
        return sendJson(res, 400, { error: 'Vui lòng nhập tên đăng nhập/email và mật khẩu.' });
      }
      const user = db.users.find(
        (u) => u.username.toLowerCase() === identifier || u.email.toLowerCase() === identifier
      );
      if (!user || !verifyPassword(password, user.passwordHash)) {
        return sendJson(res, 401, { error: 'Tên đăng nhập hoặc mật khẩu không chính xác.' });
      }
      if (user.status === 'locked') {
        return sendJson(res, 403, {
          error: 'Tài khoản này đang bị tạm khóa bởi quản trị viên hệ thống.',
        });
      }

      user.lastLoginAt = Date.now();
      user.loginCount = (user.loginCount || 0) + 1;
      let createdStore = false;
      if (!db.stores[user.id]) {
        db.stores[user.id] = createDefaultStore(user.fullName, user.targetJlpt);
        createdStore = true;
      }
      await persistUser(user);
      if (createdStore) await persistStore(user.id, db.stores[user.id]);
      const token = await createSession(user.id);

      return sendJson(res, 200, {
        token,
        user: sanitizeUser(user),
        store: db.stores[user.id],
        storageMode: 'server',
      });
    }

    // ---- Logout ----
    if (method === 'POST' && pathname === '/api/auth/logout') {
      const auth = req.headers.authorization || '';
      if (auth.startsWith('Bearer ')) {
        const token = auth.slice(7).trim();
        if (db.sessions[token]) {
          await removeSession(token);
        }
      }
      return sendJson(res, 200, { ok: true });
    }

    // ---- Session Restore ----
    if (method === 'GET' && pathname === '/api/auth/me') {
      const auth = await authenticate(req);
      if (!auth) return sendJson(res, 401, { error: 'Phiên đăng nhập đã hết hạn.' });
      if (!db.stores[auth.user.id]) {
        db.stores[auth.user.id] = createDefaultStore(auth.user.fullName, auth.user.targetJlpt);
        await persistStore(auth.user.id, db.stores[auth.user.id]);
      }
      return sendJson(res, 200, {
        user: sanitizeUser(auth.user),
        store: db.stores[auth.user.id],
        storageMode: 'server',
      });
    }

    // ---- Change Own Password ----
    if (method === 'PUT' && pathname === '/api/auth/password') {
      const auth = await authenticate(req);
      if (!auth) return sendJson(res, 401, { error: 'Chưa đăng nhập.' });
      const body = await readJsonBody(req);
      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');
      if (!verifyPassword(currentPassword, auth.user.passwordHash)) {
        return sendJson(res, 400, { error: 'Mật khẩu hiện tại không đúng.' });
      }
      if (newPassword.length < 6) {
        return sendJson(res, 400, { error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
      }
      auth.user.passwordHash = hashPassword(newPassword);
      await persistUser(auth.user);
      return sendJson(res, 200, { ok: true });
    }

    // ---- Save Authenticated User's Learning Progress ----
    if (method === 'PUT' && pathname === '/api/progress') {
      const auth = await authenticate(req);
      if (!auth) return sendJson(res, 401, { error: 'Chưa đăng nhập.' });
      const body = await readJsonBody(req);
      if (!body || !body.store || typeof body.store !== 'object') {
        return sendJson(res, 400, { error: 'Thiếu dữ liệu tiến độ học tập.' });
      }
      db.stores[auth.user.id] = body.store;
      let userChanged = false;
      if (body.store.settings?.targetJlpt && VALID_LEVELS.has(body.store.settings.targetJlpt)) {
        if (auth.user.targetJlpt !== body.store.settings.targetJlpt) {
          auth.user.targetJlpt = body.store.settings.targetJlpt;
          userChanged = true;
        }
      }
      if (
        body.store.settings?.learnerName &&
        typeof body.store.settings.learnerName === 'string' &&
        body.store.settings.learnerName.trim().length >= 2
      ) {
        const cleanName = body.store.settings.learnerName.trim().slice(0, 60);
        if (auth.user.fullName !== cleanName) {
          auth.user.fullName = cleanName;
          userChanged = true;
        }
      }
      await persistStore(auth.user.id, body.store);
      if (userChanged) await persistUser(auth.user);
      return sendJson(res, 200, { ok: true, user: sanitizeUser(auth.user) });
    }

    // ---- Community Shared Leaderboard & Announcements (all signed-in users) ----
    if (method === 'GET' && pathname === '/api/community/leaderboard') {
      const auth = await authenticate(req);
      if (!auth) return sendJson(res, 401, { error: 'Chưa đăng nhập.' });
      const entries = db.users
        .filter((u) => u.status === 'active' && u.role !== 'admin')
        .map((u) => buildLeaderboardEntry(u, db.stores[u.id]))
        .sort(
          (a, b) =>
            b.score - a.score || b.masteredCount - a.masteredCount || b.currentStreak - a.currentStreak
        );
      const announcements = [...(db.announcements || [])].sort(
        (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.createdAt - a.createdAt
      );
      return sendJson(res, 200, {
        storageMode: 'server',
        generatedAt: Date.now(),
        entries,
        announcements,
      });
    }

    // ========================================================
    // ADMIN-ONLY ENDPOINTS (require role === 'admin')
    // ========================================================
    if (pathname.startsWith('/api/admin/')) {
      const auth = await authenticate(req);
      if (!auth) return sendJson(res, 401, { error: 'Chưa đăng nhập.' });
      if (auth.user.role !== 'admin') {
        return sendJson(res, 403, { error: 'Bạn không có quyền truy cập trang quản trị hệ thống.' });
      }

      // GET /api/admin/overview
      if (method === 'GET' && pathname === '/api/admin/overview') {
        const todayKey = getDateKey();
        const sevenDaysAgo = Date.now() - 7 * 86400000;
        const targetDist = { N5: 0, N4: 0, N3: 0, N2: 0, N1: 0 };
        let activeTodayCount = 0;
        let newLast7DaysCount = 0;
        let totalMasteredAcrossSystem = 0;
        let totalReviewsAcrossSystem = 0;

        const summaries = db.users
          .map((u) => {
            const st = db.stores[u.id] || createDefaultStore(u.fullName, u.targetJlpt);
            const metrics = computeUserMetrics(st);
            const todayStat = st.dailyStats?.[todayKey];
            const loggedInToday = u.lastLoginAt && getDateKey(u.lastLoginAt) === todayKey;
            const studiedToday =
              todayStat && todayStat.reviewsCount + todayStat.newLearnedCount > 0;
            if (loggedInToday || studiedToday) activeTodayCount++;
            if (u.createdAt >= sevenDaysAgo) newLast7DaysCount++;
            if (targetDist[u.targetJlpt] !== undefined) targetDist[u.targetJlpt]++;
            totalMasteredAcrossSystem += metrics.masteredCount;
            totalReviewsAcrossSystem += metrics.totalReviews;
            return {
              ...sanitizeUser(u),
              metrics,
            };
          })
          .sort((a, b) => b.createdAt - a.createdAt);

        return sendJson(res, 200, {
          storageMode: 'server',
          generatedAt: Date.now(),
          totalUsers: db.users.length,
          learnersCount: db.users.filter((u) => u.role === 'learner').length,
          adminsCount: db.users.filter((u) => u.role === 'admin').length,
          activeUsersCount: db.users.filter((u) => u.status === 'active').length,
          lockedUsersCount: db.users.filter((u) => u.status === 'locked').length,
          activeTodayCount,
          newLast7DaysCount,
          totalMasteredAcrossSystem,
          totalReviewsAcrossSystem,
          targetJlptDistribution: targetDist,
          users: summaries,
        });
      }

      // POST /api/admin/announcements
      if (method === 'POST' && pathname === '/api/admin/announcements') {
        const body = await readJsonBody(req);
        const title = String(body.title || '').trim().slice(0, 120);
        const content = String(body.body || '').trim().slice(0, 600);
        if (title.length < 3 || content.length < 5) {
          return sendJson(res, 400, {
            error: 'Tiêu đề (≥ 3 ký tự) và nội dung thông báo (≥ 5 ký tự) không được để trống.',
          });
        }
        const item = {
          id: `ann_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
          title,
          body: content,
          pinned: Boolean(body.pinned),
          authorName: auth.user.fullName,
          createdAt: Date.now(),
        };
        if (!Array.isArray(db.announcements)) db.announcements = [];
        db.announcements.unshift(item);
        db.announcements = db.announcements.slice(0, 30);
        await persistAnnouncement(item);
        return sendJson(res, 201, { announcement: item });
      }

      // DELETE /api/admin/announcements/:id
      const annMatch = pathname.match(/^\/api\/admin\/announcements\/([^/]+)$/);
      if (method === 'DELETE' && annMatch) {
        const annId = decodeURIComponent(annMatch[1]);
        await removeAnnouncement(annId);
        return sendJson(res, 200, { ok: true });
      }

      // POST /api/admin/users
      if (method === 'POST' && pathname === '/api/admin/users') {
        const body = await readJsonBody(req);
        const check = validateNewAccountFields(body);
        if (check.error) return sendJson(res, 400, { error: check.error });
        const role = body.role === 'admin' ? 'admin' : 'learner';
        const now = Date.now();
        const userId = `usr_${now}_${crypto.randomBytes(4).toString('hex')}`;
        const newUser = {
          id: userId,
          username: check.cleanUser,
          email: check.cleanEmail,
          fullName: check.cleanName,
          passwordHash: hashPassword(check.cleanPass),
          role,
          status: 'active',
          targetJlpt: check.cleanLevel,
          createdAt: now,
          lastLoginAt: null,
          loginCount: 0,
        };
        const initStore = createDefaultStore(check.cleanName, check.cleanLevel);
        db.users.push(newUser);
        db.stores[userId] = initStore;
        await Promise.all([persistUser(newUser), persistStore(userId, initStore)]);
        return sendJson(res, 201, { user: sanitizeUser(newUser) });
      }

      // GET /api/admin/users/:id/store
      const storeMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)\/store$/);
      if (method === 'GET' && storeMatch) {
        const targetId = decodeURIComponent(storeMatch[1]);
        const target = db.users.find((u) => u.id === targetId);
        if (!target) return sendJson(res, 404, { error: 'Không tìm thấy tài khoản.' });
        return sendJson(res, 200, {
          user: sanitizeUser(target),
          store: db.stores[target.id] || createDefaultStore(target.fullName, target.targetJlpt),
        });
      }

      // PATCH /api/admin/users/:id
      const userMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
      if (method === 'PATCH' && userMatch) {
        const targetId = decodeURIComponent(userMatch[1]);
        const target = db.users.find((u) => u.id === targetId);
        if (!target) return sendJson(res, 404, { error: 'Không tìm thấy tài khoản.' });
        const body = await readJsonBody(req);

        const activeAdmins = db.users.filter((u) => u.role === 'admin' && u.status === 'active');
        let revokedSessions = false;
        if (body.status === 'locked') {
          if (target.id === auth.user.id) {
            return sendJson(res, 400, { error: 'Không thể tự khóa tài khoản đang đăng nhập.' });
          }
          if (target.role === 'admin' && activeAdmins.length <= 1) {
            return sendJson(res, 400, { error: 'Phải giữ ít nhất 1 tài khoản quản trị hoạt động.' });
          }
          target.status = 'locked';
          revokedSessions = true;
        } else if (body.status === 'active') {
          target.status = 'active';
        }

        if (body.role === 'admin' || body.role === 'learner') {
          if (target.id === auth.user.id && body.role !== 'admin') {
            return sendJson(res, 400, { error: 'Không thể tự hạ quyền quản trị của chính mình.' });
          }
          if (target.role === 'admin' && body.role === 'learner' && activeAdmins.length <= 1) {
            return sendJson(res, 400, { error: 'Phải giữ ít nhất 1 quản trị viên trong hệ thống.' });
          }
          target.role = body.role;
        }

        if (typeof body.newPassword === 'string' && body.newPassword.length > 0) {
          if (body.newPassword.length < 6) {
            return sendJson(res, 400, { error: 'Mật khẩu đặt lại phải có ít nhất 6 ký tự.' });
          }
          target.passwordHash = hashPassword(body.newPassword);
        }

        let storeUpdated = false;
        if (body.targetJlpt && VALID_LEVELS.has(body.targetJlpt)) {
          target.targetJlpt = body.targetJlpt;
          if (db.stores[target.id]?.settings) {
            db.stores[target.id].settings.targetJlpt = body.targetJlpt;
            storeUpdated = true;
          }
        }

        await persistUser(target);
        if (storeUpdated) await persistStore(target.id, db.stores[target.id]);
        if (revokedSessions) await removeUserSessions(target.id);
        return sendJson(res, 200, { user: sanitizeUser(target) });
      }

      // DELETE /api/admin/users/:id
      if (method === 'DELETE' && userMatch) {
        const targetId = decodeURIComponent(userMatch[1]);
        const idx = db.users.findIndex((u) => u.id === targetId);
        if (idx < 0) return sendJson(res, 404, { error: 'Không tìm thấy tài khoản.' });
        const target = db.users[idx];
        if (target.id === auth.user.id) {
          return sendJson(res, 400, { error: 'Không thể xóa tài khoản đang đăng nhập.' });
        }
        const remainingAdmins = db.users.filter((u) => u.id !== target.id && u.role === 'admin');
        if (target.role === 'admin' && remainingAdmins.length === 0) {
          return sendJson(res, 400, { error: 'Không thể xóa quản trị viên duy nhất của hệ thống.' });
        }
        await deleteUserCascade(target.id);
        return sendJson(res, 200, { ok: true });
      }
    }

    return sendJson(res, 404, { error: 'API endpoint không tồn tại.' });
  } catch (err) {
    console.error('[KanjiSensei API Error]', err);
    return sendJson(res, 500, { error: err?.message || 'Lỗi máy chủ nội bộ.' });
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  ensureDbReady()
    .then(() => {
      const server = http.createServer((req, res) => {
        void handleApiRequest(req, res);
      });
      server.listen(PORT, HOST, () => {
        console.log(
          `[KanjiSensei Auth API] Running on http://${HOST}:${PORT} | Engine: ${getDbEngine()} | Users: ${db.users.length}`
        );
      });
    })
    .catch((err) => {
      console.error('[KanjiSensei Auth API] Failed to initialize DB:', err);
      process.exit(1);
    });
}
