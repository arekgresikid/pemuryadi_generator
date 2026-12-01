import type { D1Database } from '@cloudflare/workers-types'
import { Hono } from 'hono'
import { handle } from 'hono/cloudflare-pages'
import { sign, verify } from 'hono/jwt'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'

type Bindings = {
  DB: D1Database
  POLLINATIONS_API_KEY?: string
  GOOGLE_CLIENT_ID: string
  GOOGLE_CLIENT_SECRET: string
  JWT_SECRET: string
  ADMIN_EMAILS?: string
}

type Variables = {
  user: any
}

const app = new Hono<{ Bindings: Bindings, Variables: Variables }>().basePath('/api')

let _schemaEnsured = false;
async function ensureDbSchema(db: D1Database) {
  if (_schemaEnsured) return;
  try {
    const info = await db.prepare("PRAGMA table_info(users)").all();
    const cols = (info && (info as any).results) || [];
    const hasActiveUntil = cols.some((c: any) => c.name === 'activeUntil');
    const hasIsBanned = cols.some((c: any) => c.name === 'isBanned');
    const hasLastActive = cols.some((c: any) => c.name === 'lastActive');
    const hasSuspendedUntil = cols.some((c: any) => c.name === 'suspendedUntil');
    
    try {
      if (!hasActiveUntil) await db.prepare("ALTER TABLE users ADD COLUMN activeUntil TEXT").run();
      if (!hasIsBanned) await db.prepare("ALTER TABLE users ADD COLUMN isBanned INTEGER DEFAULT 0").run();
      if (!hasLastActive) await db.prepare("ALTER TABLE users ADD COLUMN lastActive TEXT").run();
      if (!hasSuspendedUntil) await db.prepare("ALTER TABLE users ADD COLUMN suspendedUntil TEXT").run();
      const hasLogoUrl = cols.some((c: any) => c.name === 'logoUrl');
      if (!hasLogoUrl) await db.prepare("ALTER TABLE users ADD COLUMN logoUrl TEXT").run();
      await db.prepare(`CREATE TABLE IF NOT EXISTS token_usage_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uid TEXT NOT NULL,
        action TEXT NOT NULL,
        tokens_spent INTEGER NOT NULL,
        timestamp TEXT NOT NULL
      )`).run();
    } catch (e) {
      console.error('Failed to update columns:', e);
    }
  } catch (e) {
    // If PRAGMA fails, don't block the app; log and continue
    console.error('Failed to ensure DB schema:', e);
  }
  _schemaEnsured = true;
}

// --- Rate Limiting (In-Memory per Isolate) ---
const userRateLimits = new Map<string, { count: number, resetAt: number }>();
function checkUserRateLimit(uid: string): boolean {
  const now = Date.now();
  const limit = userRateLimits.get(uid);
  if (!limit || now > limit.resetAt) {
    userRateLimits.set(uid, { count: 1, resetAt: now + 60000 }); // 1 min window
    return true;
  }
  if (limit.count >= 20) { // Max 20 requests per minute
    return false; 
  }
  limit.count += 1;
  return true;
}

// --- Middleware for Auth ---
app.use('/*', async (c, next) => {
  const path = c.req.path;
  try {
    await ensureDbSchema(c.env.DB as D1Database);
  } catch (e) {
    // ignore
  }

  // Local Development Bypass
  const url = new URL(c.req.url);
  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  
  if (isLocal) {
    try {
      const db = c.env.DB as D1Database;
      const existing = await db.prepare('SELECT uid FROM users WHERE uid = ?').bind('local-dev-user').first();
      if (!existing) {
        await db.prepare(
          `INSERT INTO users (uid, email, displayName, role, tier, tokens, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          'local-dev-user', 'local@dev.com', 'Local Developer', 'owner', 'Titan', 999999, new Date().toISOString()
        ).run();
      }
    } catch (e) {
      // ignore
    }
  }
  // Public routes
  if (path.startsWith('/api/auth/login') || path.startsWith('/api/auth/native-login') || path.startsWith('/api/auth/callback') || path.startsWith('/api/stats') || path.startsWith('/api/settings') || path.startsWith('/api/blog/cron') || path.startsWith('/api/blog/public') || path.startsWith('/api/blog/github-upload') || path.startsWith('/api/blog/debug-env')) {
    return next();
  }

  const token = getCookie(c, 'auth_token');
  const mockLoggedOut = getCookie(c, 'mock_logged_out');
  if (!token) {
    if (isLocal && !mockLoggedOut) {
      c.set('user', { uid: 'local-dev-user', email: 'local@dev.com', role: 'owner', tier: 'Titan' });
      return next();
    }
    if (path === '/api/auth/me') return c.json({ user: null });
    return c.json({ error: 'Unauthorized' }, 401);
  }

  try {
    const payload = await verify(token, c.env.JWT_SECRET, 'HS256');
    c.set('user', payload);
    return next();
  } catch (e) {
    if (isLocal && !mockLoggedOut) {
      c.set('user', { uid: 'local-dev-user', email: 'local@dev.com', role: 'owner', tier: 'Titan' });
      return next();
    }
    if (path === '/api/auth/me') return c.json({ user: null });
    return c.json({ error: 'Unauthorized' }, 401);
  }
});

// --- Auth Routes ---
app.post('/auth/native-login', async (c) => {
  try {
    const { idToken } = await c.req.json();
    if (!idToken) return c.json({ error: 'No idToken provided' }, 400);

    const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${idToken}`);
    if (!verifyRes.ok) {
      return c.json({ error: 'Invalid token' }, 401);
    }
    const tokenData: any = await verifyRes.json();
    
    const db = c.env.DB;
    const existingUser = await db.prepare('SELECT * FROM users WHERE email = ?').bind(tokenData.email).first();
    
    const adminEmailsStr = c.env.ADMIN_EMAILS || 'p.e.muryadi@gmail.com,arekgresikid@gmail.com,arekgresik@gmail.com';
    const adminEmails = adminEmailsStr.split(',').map((e: string) => e.trim());
    const isAdmin = adminEmails.includes(tokenData.email);
    let role = isAdmin ? 'owner' : 'siswa';
    let initialTier = isAdmin ? 'Titan' : 'Free';
    
    if (!existingUser) {
      let initialTokens = isAdmin ? 999999 : 2;
      let activeUntilStr: string | null = null;
      
      if (!isAdmin) {
        try {
          const trialActiveRow = await db.prepare("SELECT value FROM settings WHERE key = 'promo_trial_active'").first();
          if (trialActiveRow && trialActiveRow.value === 'true') {
            const trialEmailsRow = await db.prepare("SELECT value FROM settings WHERE key = 'promo_trial_emails'").first();
            const allowedEmails = trialEmailsRow?.value ? (trialEmailsRow.value as string).toLowerCase().split(',').map(e => e.trim()).filter(e => e) : [];
            const userEmailLower = tokenData.email.toLowerCase();
            const isEligible = allowedEmails.length === 0 || allowedEmails.includes(userEmailLower);
            
            if (isEligible) {
              const trialDaysRow = await db.prepare("SELECT value FROM settings WHERE key = 'promo_trial_days'").first();
              const trialTierRow = await db.prepare("SELECT value FROM settings WHERE key = 'promo_trial_tier'").first();
              const trialTokensRow = await db.prepare("SELECT value FROM settings WHERE key = 'promo_trial_tokens'").first();
              
              const trialDays = trialDaysRow?.value ? parseInt(trialDaysRow.value as string) : 3;
              initialTier = (trialTierRow?.value as string) || 'Premium';
              initialTokens = (trialTokensRow && trialTokensRow.value) ? parseInt(trialTokensRow.value as string) : 50;
              
              const trialDate = new Date();
              trialDate.setDate(trialDate.getDate() + trialDays);
              activeUntilStr = trialDate.toISOString();
            }
          }
        } catch (e) {
          console.error("Failed to apply trial settings:", e);
        }
      }
      
      await db.prepare(
        `INSERT INTO users (uid, email, displayName, photoURL, role, tier, tokens, activeUntil, createdAt, tahunPelajaran) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '2026/2027')`
      ).bind(
        tokenData.sub, tokenData.email, tokenData.name, tokenData.picture, role, initialTier, initialTokens, activeUntilStr, new Date().toISOString()
      ).run();
    } else {
      await db.prepare(
        `UPDATE users SET uid = ?, photoURL = ?, displayName = COALESCE(?, displayName) WHERE email = ?`
      ).bind(tokenData.sub, tokenData.picture, tokenData.name, tokenData.email).run();
    }

    const jwtPayload = {
      uid: tokenData.sub,
      email: tokenData.email,
      exp: Math.floor(Date.now() / 1000) + (60 * 60 * 24 * 7) // 7 days
    };
    const token = await sign(jwtPayload, c.env.JWT_SECRET);
    
    setCookie(c, 'auth_token', token, {
      path: '/',
      secure: true,
      httpOnly: true,
      sameSite: 'Lax',
      maxAge: 60 * 60 * 24 * 7
    });

    return c.json({ success: true });
  } catch (error: any) {
    return c.json({ error: 'Native auth failed', details: error.message }, 500);
  }
});

app.get('/auth/login', (c) => {
  let origin = new URL(c.req.url).origin;
  if (origin.includes('127.0.0.1:8788')) {
    origin = 'http://localhost:3000';
  }
  const redirectUri = origin + '/api/auth/callback';
  const state = crypto.randomUUID();
  setCookie(c, 'oauth_state', state, { path: '/', secure: true, httpOnly: true, maxAge: 600 });
  const url = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${c.env.GOOGLE_CLIENT_ID}&redirect_uri=${redirectUri}&response_type=code&scope=email profile&access_type=offline&prompt=select_account&state=${state}`;
  return c.redirect(url);
});

app.get('/auth/callback', async (c) => {
  const code = c.req.query('code');
  if (!code) return c.json({ error: 'No code provided' }, 400);

  const state = c.req.query('state');
  const savedState = getCookie(c, 'oauth_state');
  if (!state || !savedState || state !== savedState) {
    return c.json({ error: 'Invalid state parameter for CSRF protection' }, 400);
  }
  deleteCookie(c, 'oauth_state', { path: '/' });

  let origin = new URL(c.req.url).origin;
  if (origin.includes('127.0.0.1:8788')) {
    origin = 'http://localhost:3000';
  }
  const redirectUri = origin + '/api/auth/callback';
  
  try {
    // 1. Get tokens from Google
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: c.env.GOOGLE_CLIENT_ID,
        client_secret: c.env.GOOGLE_CLIENT_SECRET,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri
      })
    });
    
    const tokenData: any = await tokenRes.json();
    if (tokenData.error) throw new Error(tokenData.error_description);

    // 2. Get user info
    const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    const userData: any = await userRes.json();

    // 3. Upsert user in D1 based on EMAIL (allows admin to pre-register users)
    const db = c.env.DB;
    const existingUser = await db.prepare('SELECT * FROM users WHERE email = ?').bind(userData.email).first();
    
    const adminEmailsStr = c.env.ADMIN_EMAILS || 'p.e.muryadi@gmail.com,arekgresikid@gmail.com,arekgresik@gmail.com';
    const adminEmails = adminEmailsStr.split(',').map((e: string) => e.trim());
    const isAdmin = adminEmails.includes(userData.email);
    let role = isAdmin ? 'owner' : 'siswa';
    let initialTier = isAdmin ? 'Titan' : 'Free';
    
    if (!existingUser) {
      // Default to 2 tokens for Free tier, or 999999 if admin
      let initialTokens = isAdmin ? 999999 : 2;
      let activeUntilStr: string | null = null;
      
      if (!isAdmin) {
        try {
          const trialActiveRow = await db.prepare("SELECT value FROM settings WHERE key = 'promo_trial_active'").first();
          if (trialActiveRow && trialActiveRow.value === 'true') {
            const trialEmailsRow = await db.prepare("SELECT value FROM settings WHERE key = 'promo_trial_emails'").first();
            const allowedEmails = trialEmailsRow?.value ? (trialEmailsRow.value as string).toLowerCase().split(',').map(e => e.trim()).filter(e => e) : [];
            
            const userEmailLower = userData.email.toLowerCase();
            const isEligible = allowedEmails.length === 0 || allowedEmails.includes(userEmailLower);
            
            if (isEligible) {
              const trialDaysRow = await db.prepare("SELECT value FROM settings WHERE key = 'promo_trial_days'").first();
              const trialTierRow = await db.prepare("SELECT value FROM settings WHERE key = 'promo_trial_tier'").first();
              const trialTokensRow = await db.prepare("SELECT value FROM settings WHERE key = 'promo_trial_tokens'").first();
              
              const trialDays = trialDaysRow?.value ? parseInt(trialDaysRow.value as string) : 3;
              initialTier = (trialTierRow?.value as string) || 'Premium';
              if (trialTokensRow && trialTokensRow.value) {
                initialTokens = parseInt(trialTokensRow.value as string) || 50;
              } else {
                initialTokens = 50; // default for trial
              }
              
              const trialDate = new Date();
              trialDate.setDate(trialDate.getDate() + trialDays);
              activeUntilStr = trialDate.toISOString();
            }
          }
        } catch (e) {
          console.error("Failed to apply trial settings:", e);
        }
      }
      
      await db.prepare(
        `INSERT INTO users (uid, email, displayName, photoURL, role, tier, tokens, activeUntil, createdAt, tahunPelajaran) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '2026/2027')`
      ).bind(
        userData.id, userData.email, userData.name, userData.picture, role, initialTier, initialTokens, activeUntilStr, new Date().toISOString()
      ).run();
    } else {
      // Update uid (if pre-registered), photo, and name
      await db.prepare(
        `UPDATE users SET uid = ?, photoURL = ?, displayName = COALESCE(?, displayName) WHERE email = ?`
      ).bind(userData.id, userData.picture, userData.name, userData.email).run();
    }

    // 4. Set JWT cookie
    const jwtPayload = {
      uid: userData.id,
      email: userData.email,
      exp: Math.floor(Date.now() / 1000) + (60 * 60 * 24 * 7) // 7 days
    };
    const token = await sign(jwtPayload, c.env.JWT_SECRET);
    
    setCookie(c, 'auth_token', token, {
      path: '/',
      secure: true,
      httpOnly: true,
      sameSite: 'Lax',
      maxAge: 60 * 60 * 24 * 7
    });

    // 5. Redirect back to app
    return c.redirect('/');
  } catch (error: any) {
    return c.json({ error: 'OAuth failed', details: error.message }, 500);
  }
});

app.get('/auth/me', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ user: null });
  
  const db = c.env.DB;
  let profile = await db.prepare('SELECT * FROM users WHERE uid = ?').bind(user.uid).first();
  
  if (profile) {
    const adminEmailsStr = c.env.ADMIN_EMAILS || 'p.e.muryadi@gmail.com,arekgresikid@gmail.com';
    const adminEmails = adminEmailsStr.split(',').map((e: string) => e.trim());
    const isAdmin = adminEmails.includes(profile.email as string);
    
    // Auto-upgrade admins to owner and Titan tier
    if (isAdmin && (profile.role !== 'owner' || profile.tier !== 'Titan')) {
      await db.prepare('UPDATE users SET role = ?, tier = ? WHERE uid = ?')
        .bind('owner', 'Titan', user.uid)
        .run();
      profile = await db.prepare('SELECT * FROM users WHERE uid = ?').bind(user.uid).first();
    }

    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    if (profile.lastResetDate !== today && profile.tier === 'Free') {
      await db.prepare('UPDATE users SET tokens = 2, lastResetDate = ? WHERE uid = ?')
        .bind(today, user.uid)
        .run();
      profile = await db.prepare('SELECT * FROM users WHERE uid = ?').bind(user.uid).first();
    }

    // Check activeUntil for subscription expiration
    if (profile.activeUntil && profile.tier !== 'Free' && profile.role !== 'owner') {
      const activeUntilDate = new Date(profile.activeUntil as string);
      const now = new Date();
      if (now > activeUntilDate) {
        // Subscription expired, revert to Free
        await db.prepare('UPDATE users SET tier = ?, activeUntil = NULL WHERE uid = ?')
          .bind('Free', user.uid)
          .run();
        profile = await db.prepare('SELECT * FROM users WHERE uid = ?').bind(user.uid).first();
      }
    }

    try {
      const nowIso = new Date().toISOString();
      await db.prepare('UPDATE users SET lastActive = ? WHERE uid = ?').bind(nowIso, user.uid).run();
      profile.lastActive = nowIso;
    } catch (e) { }

    let isSuspended = false;
    if (profile.suspendedUntil) {
      if (new Date() < new Date(profile.suspendedUntil as string)) {
        isSuspended = true;
      } else {
        await db.prepare('UPDATE users SET suspendedUntil = NULL WHERE uid = ?').bind(user.uid).run();
        profile.suspendedUntil = null;
      }
    }

    if (profile.isBanned === 1 || isSuspended) {
      deleteCookie(c, 'auth_token', { path: '/' });
      return c.json({ user: null, profile: null, error: 'Banned or Suspended' });
    }
  }
  
  return c.json({ user, profile });
});

app.post('/auth/logout', (c) => {
  deleteCookie(c, 'auth_token', { path: '/' });
  const url = new URL(c.req.url);
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
    setCookie(c, 'mock_logged_out', '1', { path: '/' });
  }
  return c.json({ success: true });
});

// --- Profile Routes ---
app.post('/profile', async (c) => {
  const user = c.get('user');
  const body = await c.req.json();
  const db = c.env.DB;

  // Dynamically build update query
  const keys = Object.keys(body).filter(k => ['displayName', 'nip', 'jenjang', 'tahunPelajaran', 'namaSekolah', 'kepalaSekolah', 'jenisNipKepalaSekolah', 'nipKepalaSekolah', 'jenisNipGuru', 'logoUrl'].includes(k));
  
  if (keys.length === 0) return c.json({ success: true });

  const setClause = keys.map(k => `${k} = ?`).join(', ');
  const values = keys.map(k => body[k]);
  values.push(user.uid);

  await db.prepare(`UPDATE users SET ${setClause} WHERE uid = ?`).bind(...values).run();
  
  return c.json({ success: true });
});

// --- Admin Routes ---
app.get('/admin/stats', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const result = await db.prepare(`
    SELECT 
      COUNT(*) as totalUsers,
      SUM(CASE WHEN tier = 'Essential' THEN 1 ELSE 0 END) as totalEssential,
      SUM(CASE WHEN tier = 'Premium' THEN 1 ELSE 0 END) as totalPremium,
      SUM(CASE WHEN tier = 'Ultimate' THEN 1 ELSE 0 END) as totalUltimate,
      SUM(CASE WHEN tier = 'Supreme' OR tier = 'SUPREME' THEN 1 ELSE 0 END) as totalSupreme,
      SUM(CASE WHEN tier = 'Titan' THEN 1 ELSE 0 END) as totalTitan,
      SUM(CASE WHEN tier = 'Guru Pertama' THEN 1 ELSE 0 END) as totalGuruPertama,
      SUM(CASE WHEN tier = 'Guru Muda' THEN 1 ELSE 0 END) as totalGuruMuda,
      SUM(CASE WHEN tier = 'Guru Madya' THEN 1 ELSE 0 END) as totalGuruMadya,
      SUM(CASE WHEN tier = 'Guru Utama' THEN 1 ELSE 0 END) as totalGuruUtama
    FROM users
  `).first();
  
  let growth = [];
  try {
    const growthRes = await db.prepare(`
      SELECT date(createdAt) as date, COUNT(*) as count 
      FROM users 
      WHERE createdAt IS NOT NULL AND createdAt >= date('now', '-30 days')
      GROUP BY date(createdAt)
      ORDER BY date ASC
    `).all();
    growth = growthRes.results;
  } catch (e) {
    // Graceful fallback if sqlite date functions fail
  }
  
  return c.json({ ...result, growth });
});

app.get('/admin/logs', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  await db.prepare('CREATE TABLE IF NOT EXISTS admin_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, admin_email TEXT, action TEXT, created_at TEXT)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS activity_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, msg TEXT NOT NULL, status TEXT NOT NULL, color TEXT NOT NULL, time TEXT NOT NULL, timestamp INTEGER NOT NULL)').run();
  
  const adminLogs = await db.prepare('SELECT * FROM admin_logs ORDER BY id DESC LIMIT 50').all();
  const activityLogs = await db.prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 50').all();
  
  return c.json({
    adminLogs: adminLogs.results,
    activityLogs: activityLogs.results
  });
});

app.post('/admin/logs', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role, email FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const { action } = await c.req.json();
  if (!action) return c.json({ error: 'Action is required' }, 400);
  
  await db.prepare('CREATE TABLE IF NOT EXISTS admin_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, admin_email TEXT, action TEXT, created_at TEXT)').run();
  await db.prepare('INSERT INTO admin_logs (admin_email, action, created_at) VALUES (?, ?, ?)')
    .bind(adminProfile.email, action, new Date().toISOString())
    .run();
  return c.json({ success: true });
});

app.get('/admin/users', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  try {
    const { results } = await db.prepare('SELECT * FROM users ORDER BY createdAt DESC').all();
    return c.json(results);
  } catch (e: any) {
    try {
      // Fallback if createdAt doesn't exist in production yet
      const { results } = await db.prepare('SELECT * FROM users ORDER BY uid DESC').all();
      return c.json(results);
    } catch (e2: any) {
      return c.json({ error: e2.message }, 500);
    }
  }
});

app.put('/admin/users/:uid', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const targetUid = c.req.param('uid');
  const body = await c.req.json();
  const { role, tier, activeUntil, displayName, tokens, isBanned, suspendedUntil } = body;

  // Build dynamic update for role, tier, activeUntil, displayName, isBanned, suspendedUntil
  const updates = [];
  const values = [];
  if (role !== undefined) { updates.push('role = ?'); values.push(role); }
  if (tier !== undefined) { updates.push('tier = ?'); values.push(tier); }
  if (activeUntil !== undefined) { updates.push('activeUntil = ?'); values.push(activeUntil === '' ? null : activeUntil); }
  if (displayName !== undefined) { updates.push('displayName = ?'); values.push(displayName); }
  if (tokens !== undefined) { updates.push('tokens = ?'); values.push(tokens); }
  if (isBanned !== undefined) { updates.push('isBanned = ?'); values.push(isBanned ? 1 : 0); }
  if (suspendedUntil !== undefined) { updates.push('suspendedUntil = ?'); values.push(suspendedUntil === '' ? null : suspendedUntil); }

  if (updates.length > 0) {
    values.push(targetUid);
    await db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE uid = ?`).bind(...values).run();
  }

  return c.json({ success: true });
});

app.post('/admin/users', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const body = await c.req.json();
  const { email, displayName, role, tier, activeUntil, tokens } = body;
  
  if (!email) return c.json({ error: 'Email is required' }, 400);

  const existing = await db.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
  if (existing) {
    return c.json({ error: 'Email already exists' }, 400);
  }

  const tempUid = 'pending-' + Date.now();
  let initialTokens = 0;
  if (tokens !== undefined) initialTokens = tokens;
  else if (role === 'owner' || role === 'admin') initialTokens = 999999;
  else if (tier === 'Titan') initialTokens = 2500;
  else if (tier === 'Supreme' || tier === 'SUPREME') initialTokens = 1000;
  else if (tier === 'Ultimate') initialTokens = 600;
  else if (tier === 'Premium') initialTokens = 250;
  else if (tier === 'Essential') initialTokens = 85;
  else if (tier === 'Guru Utama') initialTokens = 1000;
  else if (tier === 'Guru Madya') initialTokens = 500;
  else if (tier === 'Guru Muda') initialTokens = 250;
  else if (tier === 'Guru Pertama') initialTokens = 80;
  else if (tier === 'Free') initialTokens = 2;
  
  await db.prepare(
    `INSERT INTO users (uid, email, displayName, role, tier, tokens, activeUntil, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    tempUid, email, displayName || null, role || 'siswa', tier || 'Free', initialTokens, activeUntil || null, new Date().toISOString()
  ).run();

  return c.json({ success: true });
});

app.post('/admin/users/bulk', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const body = await c.req.json();
  const { action, uids, tier, role, tokens, suspendedUntil } = body;
  
  if (!uids || !Array.isArray(uids) || uids.length === 0) {
    return c.json({ error: 'No users selected' }, 400);
  }

  const placeholders = uids.map(() => '?').join(',');

  if (action === 'delete') {
    await db.prepare(`DELETE FROM users WHERE uid IN (${placeholders})`).bind(...uids).run();
  } else if (action === 'updateTier' && tier) {
    await db.prepare(`UPDATE users SET tier = ? WHERE uid IN (${placeholders})`).bind(tier, ...uids).run();
  } else if (action === 'updateRole' && role) {
    await db.prepare(`UPDATE users SET role = ? WHERE uid IN (${placeholders})`).bind(role, ...uids).run();
  } else if (action === 'suspend') {
    await db.prepare(`UPDATE users SET isBanned = 1, suspendedUntil = NULL WHERE uid IN (${placeholders})`).bind(...uids).run();
  } else if (action === 'suspendTemp' && suspendedUntil !== undefined) {
    await db.prepare(`UPDATE users SET isBanned = 0, suspendedUntil = ? WHERE uid IN (${placeholders})`).bind(suspendedUntil, ...uids).run();
  } else if (action === 'unsuspend') {
    await db.prepare(`UPDATE users SET isBanned = 0, suspendedUntil = NULL WHERE uid IN (${placeholders})`).bind(...uids).run();
  } else if (action === 'addTokens' && tokens !== undefined) {
    await db.prepare(`UPDATE users SET tokens = tokens + ? WHERE uid IN (${placeholders})`).bind(tokens, ...uids).run();
  } else {
    return c.json({ error: 'Invalid bulk action' }, 400);
  }

  return c.json({ success: true });
});

app.get('/admin/users/:uid/logs', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const targetUid = c.req.param('uid');
  try {
    const { results } = await db.prepare('SELECT * FROM token_usage_logs WHERE uid = ? ORDER BY id DESC LIMIT 50').bind(targetUid).all();
    return c.json(results);
  } catch (e: any) {
    return c.json({ error: e.message }, 500);
  }
});

app.post('/admin/users/import', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const body = await c.req.json();
  const { users } = body;
  
  if (!users || !Array.isArray(users) || users.length === 0) {
    return c.json({ error: 'No users provided' }, 400);
  }

  const results = { imported: 0, failed: 0, errors: [] as string[] };
  
  for (const u of users) {
    if (!u.email) {
      results.failed++;
      continue;
    }
    const existing = await db.prepare('SELECT * FROM users WHERE email = ?').bind(u.email).first();
    if (existing) {
      results.failed++;
      results.errors.push(`Duplicate: ${u.email}`);
      continue;
    }

    const role = u.role || 'siswa';
    const tier = u.tier || 'Free';
    
    const tempUid = 'import-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5);
    let initialTokens = 0;
    if (role === 'owner' || role === 'admin') initialTokens = 999999;
    else if (tier === 'Titan') initialTokens = 2500;
    else if (tier === 'Supreme' || tier === 'SUPREME') initialTokens = 1000;
    else if (tier === 'Ultimate') initialTokens = 600;
    else if (tier === 'Premium') initialTokens = 250;
    else if (tier === 'Essential') initialTokens = 85;
    else if (tier === 'Guru Utama') initialTokens = 1000;
    else if (tier === 'Guru Madya') initialTokens = 500;
    else if (tier === 'Guru Muda') initialTokens = 250;
    else if (tier === 'Guru Pertama') initialTokens = 80;
    else if (tier === 'Free') initialTokens = 2;

    await db.prepare(
      `INSERT INTO users (uid, email, displayName, role, tier, tokens, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      tempUid, u.email, u.displayName || null, role, tier, initialTokens, new Date().toISOString()
    ).run();
    results.imported++;
  }

  return c.json({ success: true, ...results });
});

app.delete('/admin/users/:uid', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const targetUid = c.req.param('uid');
  if (targetUid === user.uid) {
    return c.json({ error: 'Cannot delete yourself' }, 400);
  }

  await db.prepare('DELETE FROM users WHERE uid = ?').bind(targetUid).run();
  return c.json({ success: true });
});

// --- Token Routes ---
app.post('/tokens/use', async (c) => {
  const user = c.get('user');
  
  // Local bypass on the backend as well
  const origin = new URL(c.req.url).origin;
  if (origin === 'http://localhost:3000' || origin === 'http://127.0.0.1:8788' || origin === 'http://localhost:8788') {
    return c.json({ success: true, tokens: 999 });
  }

  if (!user) return c.json({ error: 'Unauthorized' }, 401);

  const db = c.env.DB;
  try {
    const profile = await db.prepare('SELECT * FROM users WHERE uid = ?').bind(user.uid).first();
    
    if (!profile) return c.json({ error: 'User not found' }, 404);
    
    // Privileged roles bypass token limits completely
    const role = String(profile.role || 'siswa').toLowerCase();
    const tier = String(profile.tier || 'free').toLowerCase();
    const isFree = tier === 'free';
    
    if (role === 'owner' || role === 'admin') {
      return c.json({ success: true, tokens: profile.tokens, isFree: false });
    }

    if ((profile.tokens as number) <= 0) {
      return c.json({ error: 'Out of tokens' }, 403);
    }
      
    // Note: Token deduction has been moved to the proxy endpoints for security.
    return c.json({ success: true, tokens: profile.tokens, isFree: isFree });
  } catch (error) {
    console.error("D1 Error:", error);
    // Fallback if table doesn't exist
    return c.json({ success: true, tokens: 999 });
  }
});

// --- Stats Routes ---
app.get('/stats', async (c) => {
  const db = c.env.DB;
  const stats = await db.prepare('SELECT favorites FROM stats WHERE id = ?').bind('stats').first();

  let today = 0;
  let month = 0;
  let total = 0;
  const activityClicks: Record<string, number> = {};

  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const thirtyDaysAgo = now.getTime() - (30 * 24 * 60 * 60 * 1000);

    const todayRow = await db.prepare('SELECT COUNT(*) as cnt FROM activity_logs WHERE timestamp >= ?').bind(startOfToday).first();
    const monthRow = await db.prepare('SELECT COUNT(*) as cnt FROM activity_logs WHERE timestamp >= ?').bind(thirtyDaysAgo).first();
    const totalRow = await db.prepare('SELECT COUNT(*) as cnt FROM activity_logs').first();

    today = Number(todayRow?.cnt || 0);
    month = Number(monthRow?.cnt || 0);
    total = Number(totalRow?.cnt || 0);

    const topNav = await db.prepare(
      `SELECT msg, COUNT(*) as cnt FROM activity_logs WHERE msg LIKE 'Navigated to %' GROUP BY msg ORDER BY cnt DESC LIMIT 10`
    ).all();
    for (const row of ((topNav as any)?.results || [])) {
      const tabId = String(row.msg || '').replace(/^Navigated to\s+/i, '').trim();
      if (tabId && tabId !== 'beranda') {
        activityClicks[tabId] = Number(row.cnt || 0);
      }
    }
  } catch (e) {
    console.error('Stats aggregation error:', e);
  }

  return c.json({
    favorites: Number(stats?.favorites || 0),
    visitors: { today, month, total },
    activityClicks
  });
});

app.post('/stats/increment', async (c) => {
  const db = c.env.DB;
  await db.prepare('UPDATE stats SET favorites = favorites + 1 WHERE id = ?').bind('stats').run();
  return c.json({ success: true });
});

// --- Logs Routes ---
app.get('/logs', async (c) => {
  const db = c.env.DB;
  const { results } = await db.prepare('SELECT * FROM activity_logs ORDER BY timestamp DESC LIMIT 5').all();
  return c.json(results);
});

app.post('/logs', async (c) => {
  const body = await c.req.json();
  const db = c.env.DB;
  const now = new Date();
  
  await db.prepare(
    `INSERT INTO activity_logs (msg, status, color, time, timestamp) VALUES (?, ?, ?, ?, ?)`
  ).bind(
    body.msg, 
    body.status, 
    body.color, 
    now.toLocaleTimeString('en-US', { hour12: false }), 
    now.getTime()
  ).run();
  
  return c.json({ success: true });
});

// --- In-flight Image Deduplication (In-Memory per Worker Isolate) ---
const inFlightImageFetches = new Map<string, Promise<{ ok: boolean; status: number; contentType: string; buffer: ArrayBuffer }>>();

// --- Image Generation Proxy ---
app.get('/generate-image', async (c) => {
  const prompt = c.req.query('prompt');
  let model = c.req.query('model');
  const seed = c.req.query('seed') || Math.floor(Math.random() * 1000000);
  
  if (!prompt) {
    return c.json({ error: 'Prompt is required' }, 400);
  }

  const user = c.get('user');
  const db = c.env.DB as D1Database;

  // In-memory per-minute rate limiting
  if (user && user.uid) {
    if (!checkUserRateLimit(user.uid)) {
      return c.json({ error: 'Too many requests. Please try again later.' }, 429);
    }
  }

  let profile: any;
  let isFree = false;
  let isPrivileged = false;
  let tokenReserved = false;

  try {
    profile = await db.prepare('SELECT tier, tokens, role FROM users WHERE uid = ?').bind(user?.uid).first();
    const role = String(profile?.role || 'siswa').toLowerCase();
    isPrivileged = role === 'owner' || role === 'admin';
    isFree = !profile || profile.tier === 'Free';
    
    if (isFree) {
      model = 'flux'; // Default for Free
    } else {
      model = model || 'wan-image'; // Default for Pro
    }

    // 1. Rate Limit per Akun (10 gambar per jam) - pengecualian untuk owner/admin
    if (user && user.uid && !isPrivileged) {
      try {
        const oneHourAgo = new Date(Date.now() - 3600 * 1000).toISOString();
        const hourlyRes = await db.prepare(
          "SELECT COUNT(*) as count FROM token_usage_logs WHERE uid = ? AND action LIKE 'Image Generation%' AND timestamp >= ?"
        ).bind(user.uid, oneHourAgo).first();
        if (hourlyRes && ((hourlyRes.count as number) || 0) >= 10) {
          return c.json({ error: 'Batas pembuatan gambar per jam (10 gambar/jam) telah tercapai. Silakan coba lagi nanti.' }, 429);
        }
      } catch (rateErr) {
        console.error('Rate limit query error:', rateErr);
      }
    }

    // 2. Plafon Global Harian (default 500 gambar/hari, dapat diatur via env IMAGE_DAILY_CAP)
    try {
      const todayStart = new Date();
      todayStart.setUTCHours(0, 0, 0, 0);
      const dailyGlobalRes = await db.prepare(
        "SELECT COUNT(*) as count FROM token_usage_logs WHERE action LIKE 'Image Generation%' AND timestamp >= ?"
      ).bind(todayStart.toISOString()).first();
      const globalCap = parseInt((c.env as any).IMAGE_DAILY_CAP || '500', 10);
      if (dailyGlobalRes && ((dailyGlobalRes.count as number) || 0) >= globalCap && !isPrivileged) {
        return c.json({ error: 'Plafon harian pembuatan gambar sistem telah tercapai. Silakan coba kembali besok.' }, 429);
      }
    } catch (capErr) {
      console.error('Daily cap query error:', capErr);
    }

    // 3. Reservasi Token (Atomic: potong hanya jika tokens > 0)
    if (profile && !isPrivileged) {
      if ((profile.tokens as number) <= 0) {
        return c.json({ error: 'Out of tokens' }, 403);
      }
      const deductRes = await db.prepare('UPDATE users SET tokens = tokens - 1, tokensUsed = tokensUsed + 1 WHERE uid = ? AND tokens > 0').bind(user?.uid).run();
      if (!deductRes.meta.changes || deductRes.meta.changes === 0) {
        return c.json({ error: 'Out of tokens' }, 403);
      }
      tokenReserved = true;
      profile.tokens = (profile.tokens as number) - 1;
    }
  } catch (e) {
    model = 'flux'; // Fallback on error
  }

  const encodedPrompt = encodeURIComponent(prompt);
  const apiKey = (c.env as any).POLLINATIONS_API_KEY || (c.env as any).VITE_POLLINATIONS_API_KEY || "";
  const fetchKey = `${model}:${seed}:${encodedPrompt}`;

  try {
    // 4. In-flight Deduplication (menggabungkan request bersamaan yang identik)
    let fetchPromise = inFlightImageFetches.get(fetchKey);
    if (!fetchPromise) {
      fetchPromise = (async () => {
        let imageResponse = await fetch(`https://gen.pollinations.ai/image/${encodedPrompt}?model=${model}&seed=${seed}&nologo=true`, {
          headers: apiKey ? {
            'Authorization': `Bearer ${apiKey}`
          } : {}
        });

        // 5. Retry terbatas: Hanya retry 1x fallback jika status kegagalan adalah 5xx (server error)
        if (!imageResponse.ok && imageResponse.status >= 500) {
          imageResponse = await fetch(`https://gen.pollinations.ai/image/${encodedPrompt}?seed=${seed}&nologo=true`, {
            headers: apiKey ? {
              'Authorization': `Bearer ${apiKey}`
            } : {}
          });
        }

        if (!imageResponse.ok) {
          return { ok: false, status: imageResponse.status, contentType: '', buffer: new ArrayBuffer(0) };
        }

        const buffer = await imageResponse.arrayBuffer();
        const contentType = imageResponse.headers.get('Content-Type') || 'image/jpeg';
        return { ok: true, status: 200, contentType, buffer };
      })();

      inFlightImageFetches.set(fetchKey, fetchPromise);
      fetchPromise.finally(() => {
        inFlightImageFetches.delete(fetchKey);
      });
    }

    const result = await fetchPromise;

    if (!result.ok) {
      // Refund token jika reservasi telah dilakukan sebelumnya
      if (tokenReserved && user?.uid) {
        try {
          await db.prepare('UPDATE users SET tokens = tokens + 1, tokensUsed = tokensUsed - 1 WHERE uid = ?').bind(user.uid).run();
          if (profile) profile.tokens = (profile.tokens as number) + 1;
        } catch (refundErr) {
          console.error('Failed to refund token on image generation failure:', refundErr);
        }
      }
      return c.json({ error: 'Image generation failed', status: result.status }, result.status as any);
    }

    // 6. Penagihan Berhasil: Catat ke token_usage_logs (owner/admin dicatat 0 token)
    if (user && user.uid) {
      try {
        const actionLabel = isPrivileged ? 'Image Generation (Owner/Admin)' : 'Image Generation';
        const spent = isPrivileged ? 0 : 1;
        await db.prepare('INSERT INTO token_usage_logs (uid, action, tokens_spent, timestamp) VALUES (?, ?, ?, ?)').bind(user.uid, actionLabel, spent, new Date().toISOString()).run();
      } catch (logErr) {
        console.error('Failed to write token_usage_logs:', logErr);
      }
    }

    const headersRecord: Record<string, string> = {
      'Content-Type': result.contentType,
      'Cache-Control': 'public, max-age=31536000'
    };
    if (profile) {
      headersRecord['x-remaining-tokens'] = String(profile.tokens);
    }
    return c.body(result.buffer, 200, headersRecord);
  } catch (err: any) {
    // Refund token jika terjadi error tak terduga
    if (tokenReserved && user?.uid) {
      try {
        await db.prepare('UPDATE users SET tokens = tokens + 1, tokensUsed = tokensUsed - 1 WHERE uid = ?').bind(user.uid).run();
      } catch (refundErr) {}
    }
    return c.json({ error: 'Internal server error', details: err.message }, 500);
  }
});

// --- Text Generation Proxy ---
app.post('/chat/completions', async (c) => {
  const body = await c.req.json();
  const apiKey = (c.env as any).POLLINATIONS_API_KEY || (c.env as any).VITE_POLLINATIONS_API_KEY || "";
  const user = c.get('user');
  const db = c.env.DB as D1Database;
  
  // Enforce tier models and atomic token reservation (with auto-refund on upstream error)
  let profile: any;
  let tokenReserved = false;
  let isPrivileged = false;
  try {
    if (user && user.uid) {
      if (!checkUserRateLimit(user.uid)) {
        return c.json({ error: 'Too many requests. Please try again later.' }, 429);
      }
    }

    profile = await db.prepare('SELECT tier, tokens, role FROM users WHERE uid = ?').bind(user?.uid).first();
    const isFree = !profile || profile.tier === 'Free';
    
    if (isFree) {
      body.model = 'openai'; // Default for Free
    } else {
      body.model = body.model || 'openai-large'; // Default for Pro
    }

    // Reserve token atomically
    if (profile) {
      const role = String(profile.role || 'siswa').toLowerCase();
      isPrivileged = role === 'owner' || role === 'admin';
      if (!isPrivileged) {
        if ((profile.tokens as number) <= 0) {
          return c.json({ error: 'Out of tokens' }, 403);
        }
        const deductRes = await db.prepare('UPDATE users SET tokens = tokens - 1, tokensUsed = tokensUsed + 1 WHERE uid = ? AND tokens > 0').bind(user?.uid).run();
        if (!deductRes.meta.changes || deductRes.meta.changes === 0) {
          return c.json({ error: 'Out of tokens' }, 403);
        }
        tokenReserved = true;
        profile.tokens = (profile.tokens as number) - 1;
      }
    }
  } catch(e) {
    body.model = 'openai';
  }

  const refundReservedToken = async () => {
    if (tokenReserved && user?.uid) {
      tokenReserved = false;
      try {
        await db.prepare('UPDATE users SET tokens = tokens + 1, tokensUsed = MAX(0, tokensUsed - 1) WHERE uid = ?').bind(user.uid).run();
        if (profile) profile.tokens = (profile.tokens as number) + 1;
      } catch (refundErr) {
        console.error('Failed to refund text generation token:', refundErr);
      }
    }
  };
  
  try {
    let response = await fetch('https://gen.pollinations.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { 'Authorization': `Bearer ${apiKey}` } : {})
      },
      body: JSON.stringify(body)
    });
    
    if (!response.ok && body.model && body.model !== 'openai') {
       // Retry backend call with 'openai' fallback model if selected model returns error
       const fallbackBody = { ...body, model: 'openai' };
       response = await fetch('https://gen.pollinations.ai/v1/chat/completions', {
         method: 'POST',
         headers: {
           'Content-Type': 'application/json',
           ...(apiKey ? { 'Authorization': `Bearer ${apiKey}` } : {})
         },
         body: JSON.stringify(fallbackBody)
       });
    }
    
    if (!response.ok) {
      await refundReservedToken();
      return c.json({ error: 'Generation failed', status: response.status, tokenRefunded: true }, response.status as any);
    }

    // Record token usage log only after upstream AI succeeds
    if (user?.uid && !isPrivileged) {
      try {
        await db.prepare('INSERT INTO token_usage_logs (uid, action, tokens_spent, timestamp) VALUES (?, ?, ?, ?)').bind(user.uid, 'Text Generation', 1, new Date().toISOString()).run();
      } catch (e) {}
    }

    const headersRecord: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      headersRecord[key] = value;
    });
    if (profile) {
      headersRecord['x-remaining-tokens'] = String(profile.tokens);
    }
    return c.body(response.body, response.status as any, headersRecord);
  } catch (err: any) {
    await refundReservedToken();
    return c.json({ error: 'Internal server error', details: err.message, tokenRefunded: true }, 500);
  }
});

// --- OpenAI Images Proxy ---
app.post('/images/generations', async (c) => {
  const body = await c.req.json();
  const apiKey = (c.env as any).POLLINATIONS_API_KEY || (c.env as any).VITE_POLLINATIONS_API_KEY || "";
  
  try {
    const response = await fetch('https://gen.pollinations.ai/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { 'Authorization': `Bearer ${apiKey}` } : {})
      },
      body: JSON.stringify(body)
    });
    
    if (!response.ok) {
       return c.json({ error: 'AI image generation failed', status: response.status }, response.status as any);
    }
    
    const data = await response.json();
    return c.json(data);
  } catch (err: any) {
    return c.json({ error: 'Internal server error', details: err.message }, 500);
  }
});

// --- Secret Dev Mode Proxy ---
app.post('/verify-dev-mode', async (c) => {
  const body = await c.req.json();
  const validPassword = (c.env as any).DEV_PASSWORD || 'ruangriungdev'; // Fallback for local if not set
  if (body.password === validPassword) {
    return c.json({ success: true });
  }
  return c.json({ success: false }, 401);
});

// --- Settings Routes ---
app.get('/settings/:key', async (c) => {
  try {
    const db = c.env.DB;
    await db.prepare('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)').run();
    const key = c.req.param('key');
    const result = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first();
    return c.json({ value: result ? result.value : null });
  } catch (e) {
    return c.json({ error: 'Failed to fetch setting' }, 500);
  }
});

app.post('/admin/settings', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  const db = c.env.DB;
  
  const profile = await db.prepare('SELECT * FROM users WHERE uid = ?').bind(user.uid).first();
  if (profile?.role !== 'owner' && profile?.role !== 'admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const { key, value } = await c.req.json();
  if (!key) return c.json({ error: 'Key is required' }, 400);

  try {
    await db.prepare('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)').run();
    await db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = ?')
      .bind(key, value, value)
      .run();
    return c.json({ success: true, key, value });
  } catch (e) {
    return c.json({ error: 'Failed to save setting' }, 500);
  }
});

// --- Blog Routes ---
app.post('/blog/upload', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const body = await c.req.json();
  const { title, content } = body;
  
  if (!title || !content) return c.json({ error: 'Title and content are required' }, 400);

  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
  const id = crypto.randomUUID();
  const now = Date.now();

  try {
    await db.prepare(
      `INSERT INTO blog_posts (id, title, slug, content, status, uploaded_at) VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(id, title, slug, content, 'pending', now).run();
    return c.json({ success: true, id, slug });
  } catch (e: any) {
    if (e.message.includes('UNIQUE')) {
      return c.json({ error: 'A post with a similar title already exists.' }, 400);
    }
    return c.json({ error: 'Failed to create post' }, 500);
  }
});

// Endpoint untuk GitHub Action mengunggah file Markdown secara otomatis
app.post('/blog/github-upload', async (c) => {
  const secret = c.req.query('secret');
  if (secret !== c.env.POLLINATIONS_API_KEY) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const body = await c.req.json();
  const { title, content } = body;
  
  if (!title || !content) return c.json({ error: 'Title and content are required' }, 400);

  const lowerContent = String(content).toLowerCase();
  if (
    String(content).trim().length < 300 ||
    lowerContent.includes("doesn't have enough credits") ||
    lowerContent.includes('please [top up]') ||
    lowerContent.includes('enter.pollinations.ai')
  ) {
    return c.json({ error: 'Rejected invalid or AI error blog content' }, 400);
  }

  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
  const id = crypto.randomUUID();
  const now = Date.now();

  const db = c.env.DB;
  try {
    // Check if slug already exists to prevent duplicates from multiple github action runs
    const existing = await db.prepare('SELECT id FROM blog_posts WHERE slug = ?').bind(slug).first();
    if (existing) {
      // Update existing post content but keep status (don't override if already approved/published)
      // Actually, if they push a fix, we might want to update it. Let's update content.
      await db.prepare('UPDATE blog_posts SET content = ? WHERE slug = ?').bind(content, slug).run();
      return c.json({ success: true, message: 'Post updated', slug });
    }

    await db.prepare(
      `INSERT INTO blog_posts (id, title, slug, content, status, uploaded_at) VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(id, title, slug, content, 'pending', now).run();
    return c.json({ success: true, id, slug });
  } catch (e: any) {
    return c.json({ error: 'Failed to create post via github' }, 500);
  }
});

app.get('/blog/debug-env', (c) => {
  const secret = c.env.POLLINATIONS_API_KEY || '';
  return c.json({
    has_key: !!secret,
    length: secret.length,
    start: secret.substring(0, 3),
    end: secret.substring(secret.length - 3)
  });
});

app.get('/blog/admin/posts', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  try {
    const { results } = await db.prepare('SELECT id, title, slug, status, uploaded_at, published_at FROM blog_posts ORDER BY uploaded_at DESC').all();
    return c.json(results);
  } catch (e) {
    return c.json({ error: 'Failed to fetch posts' }, 500);
  }
});

app.put('/blog/admin/action', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const body = await c.req.json();
  const { id, action } = body; // action: 'approve', 'draft', 'reject'
  
  if (!id || !action) return c.json({ error: 'ID and action are required' }, 400);

  let newStatus = 'pending';
  if (action === 'approve') newStatus = 'published';
  else if (action === 'draft') newStatus = 'draft';
  else if (action === 'reject') newStatus = 'rejected';
  else return c.json({ error: 'Invalid action' }, 400);

  try {
    await db.prepare('UPDATE blog_posts SET status = ? WHERE id = ?').bind(newStatus, id).run();
    return c.json({ success: true, status: newStatus });
  } catch (e) {
    return c.json({ error: 'Failed to update post' }, 500);
  }
});

app.get('/blog/admin/post/:id', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const id = c.req.param('id');
  try {
    const post = await db.prepare('SELECT id, title, content FROM blog_posts WHERE id = ?').bind(id).first();
    if (!post) return c.json({ error: 'Post not found' }, 404);
    return c.json(post);
  } catch (e) {
    return c.json({ error: 'Failed to fetch post' }, 500);
  }
});

app.put('/blog/admin/post/:id', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const id = c.req.param('id');
  const body = await c.req.json();
  const { title, content } = body;
  
  if (!title || !content) return c.json({ error: 'Title and content are required' }, 400);

  try {
    await db.prepare('UPDATE blog_posts SET title = ?, content = ? WHERE id = ?').bind(title, content, id).run();
    return c.json({ success: true });
  } catch (e) {
    return c.json({ error: 'Failed to update post' }, 500);
  }
});

app.delete('/blog/admin/post/:id', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const id = c.req.param('id');
  try {
    await db.prepare('DELETE FROM blog_posts WHERE id = ?').bind(id).run();
    return c.json({ success: true });
  } catch (e) {
    return c.json({ error: 'Failed to delete post' }, 500);
  }
});

app.delete('/blog/admin/posts', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  
  const db = c.env.DB;
  const adminProfile = await db.prepare('SELECT role FROM users WHERE uid = ?').bind(user.uid).first();
  if (!adminProfile || ((adminProfile.role as string)?.toLowerCase() !== 'owner' && (adminProfile.role as string)?.toLowerCase() !== 'admin')) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const body = await c.req.json();
  const { ids } = body;
  
  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return c.json({ error: 'No IDs provided' }, 400);
  }

  try {
    const placeholders = ids.map(() => '?').join(',');
    await db.prepare(`DELETE FROM blog_posts WHERE id IN (${placeholders})`).bind(...ids).run();
    return c.json({ success: true, count: ids.length });
  } catch (e) {
    return c.json({ error: 'Failed to delete posts' }, 500);
  }
});

app.get('/blog/public', async (c) => {
  const db = c.env.DB;
  const page = parseInt(c.req.query('page') || '1', 10);
  const limit = parseInt(c.req.query('limit') || '1000', 10);
  const offset = (page - 1) * limit;

  try {
    const sixHoursAgo = Date.now() - (6 * 60 * 60 * 1000);
    const countRes = await db.prepare(
      `SELECT COUNT(*) as total FROM blog_posts WHERE status = 'published' OR (status = 'pending' AND uploaded_at < ?)`
    ).bind(sixHoursAgo).first();
    const total = countRes ? countRes.total : 0;

    const { results } = await db.prepare(
      `SELECT id, title, slug, content, status, uploaded_at, published_at 
       FROM blog_posts 
       WHERE status = 'published' OR (status = 'pending' AND uploaded_at < ?)
       ORDER BY COALESCE(published_at, uploaded_at) DESC
       LIMIT ? OFFSET ?`
    ).bind(sixHoursAgo, limit, offset).all();
    return c.json({ posts: results, total });
  } catch (e) {
    return c.json({ error: 'Failed to fetch public posts' }, 500);
  }
});

app.get('/blog/public/cover/:slug', async (c) => {
  const slug = c.req.param('slug');
  if (!slug) return c.json({ error: 'Slug is required' }, 400);

  const cache = (caches as any)?.default;
  const cacheKey = new Request(c.req.url, { method: 'GET' });
  if (cache) {
    try {
      const cached = await cache.match(cacheKey);
      if (cached) return cached;
    } catch {
      // Abaikan error cache pada lingkungan lokal
    }
  }

  const db = c.env.DB;
  try {
    const sixHoursAgo = Date.now() - (6 * 60 * 60 * 1000);
    const post = await db.prepare(
      `SELECT id, title, slug
       FROM blog_posts
       WHERE slug = ? AND (status = 'published' OR (status = 'pending' AND uploaded_at < ?))`
    ).bind(slug, sixHoursAgo).first();

    if (!post || !post.title) {
      return c.json({ error: 'Post not found' }, 404);
    }

    const variant = c.req.query('v') || '1';
    const seedInput = `${slug}:${variant}`;
    let hash = 2166136261;
    for (let i = 0; i < seedInput.length; i++) {
      hash ^= seedInput.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const seed = (Math.abs(hash) % 999999) + 1;

    const cleanTitle = String(post.title)
      .replace(/[^\p{L}\p{N}\s,.-]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const coverPrompt = `Editorial illustration representing the education topic: ${cleanTitle}. Modern editorial flat vector illustration for education magazine, clean geometric shapes, warm ivory background with cobalt blue and soft coral accents, Indonesian classroom context, balanced 16:9 composition, crisp edges, strictly no text, no letters, no numbers, no watermark.`;
    const encodedPrompt = encodeURIComponent(coverPrompt);
    const apiKey = (c.env as any).POLLINATIONS_API_KEY || (c.env as any).VITE_POLLINATIONS_API_KEY || '';

    let imgRes = await fetch(
      `https://gen.pollinations.ai/image/${encodedPrompt}?model=flux&width=1200&height=675&seed=${seed}&nologo=true`,
      { headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {} }
    );

    if (!imgRes.ok && imgRes.status >= 500) {
      imgRes = await fetch(
        `https://gen.pollinations.ai/image/${encodedPrompt}?width=1200&height=675&seed=${seed}&nologo=true`,
        { headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {} }
      );
    }

    if (!imgRes.ok) {
      return c.json({ error: 'Failed to generate blog cover' }, 502);
    }

    const buffer = await imgRes.arrayBuffer();
    const contentType = imgRes.headers.get('Content-Type') || 'image/jpeg';
    const response = new Response(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=2592000, s-maxage=2592000',
      },
    });

    if (cache) {
      try {
        c.executionCtx?.waitUntil(cache.put(cacheKey, response.clone()));
      } catch {
        // Abaikan error cache write pada lingkungan lokal
      }
    }

    return response;
  } catch (e) {
    return c.json({ error: 'Failed to fetch blog cover' }, 500);
  }
});

app.get('/blog/public/:slug', async (c) => {
  const db = c.env.DB;
  const slug = c.req.param('slug');
  try {
    const sixHoursAgo = Date.now() - (6 * 60 * 60 * 1000);
    const post = await db.prepare(
      `SELECT id, title, slug, content, status, uploaded_at, published_at 
       FROM blog_posts 
       WHERE slug = ? AND (status = 'published' OR (status = 'pending' AND uploaded_at < ?))`
    ).bind(slug, sixHoursAgo).first();

    if (!post) {
      return c.json({ error: 'Post not found' }, 404);
    }

    const { results: relatedPosts } = await db.prepare(
      `SELECT id, title, slug, published_at, uploaded_at
       FROM blog_posts
       WHERE slug != ? AND (status = 'published' OR (status = 'pending' AND uploaded_at < ?))
       ORDER BY RANDOM() LIMIT 3`
    ).bind(slug, sixHoursAgo).all();

    return c.json({ post, relatedPosts });
  } catch (e) {
    return c.json({ error: 'Failed to fetch post' }, 500);
  }
});

// Endpoint called by GitHub Actions
app.post('/blog/cron', async (c) => {
  const secret = c.req.query('secret');
  if (secret !== c.env.POLLINATIONS_API_KEY) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const db = c.env.DB;
  const now = Date.now();
  const sixHoursAgo = now - (6 * 60 * 60 * 1000);

  try {
    // 1. Publish posts that were 'pending' for more than 6 hours
    await db.prepare(
      `UPDATE blog_posts SET status = 'published', published_at = ? WHERE status = 'pending' AND uploaded_at < ?`
    ).bind(now, sixHoursAgo).run();

    // 2. Publish all 'approved' posts (this implements the weekly schedule publishing them)
    await db.prepare(
      `UPDATE blog_posts SET status = 'published', published_at = ? WHERE status = 'approved'`
    ).bind(now).run();

    return c.json({ success: true, message: 'Cron executed successfully' });
  } catch (e) {
    return c.json({ error: 'Failed to execute cron' }, 500);
  }
});

export const onRequest = handle(app)
