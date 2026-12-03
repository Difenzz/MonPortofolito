// Fonctions partagées par les routes /api (les fichiers commençant par "_" ne sont pas des routes sur Vercel)
const crypto = require('crypto');

const COOKIE = 'pf_admin';
const SESSION_DAYS = 7;
const DATA_PATH = 'projects.json';

function env() {
    const { ADMIN_PASSWORD, GITHUB_TOKEN, GITHUB_REPO } = process.env;
    if (!ADMIN_PASSWORD || !GITHUB_TOKEN || !GITHUB_REPO) {
        const err = new Error('Configuration manquante : ADMIN_PASSWORD, GITHUB_TOKEN et GITHUB_REPO doivent être définis sur Vercel.');
        err.status = 500;
        throw err;
    }
    return {
        password: ADMIN_PASSWORD,
        token: GITHUB_TOKEN,
        repo: GITHUB_REPO.replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, ''),
        branch: process.env.GITHUB_BRANCH || 'main',
        api: process.env.GITHUB_API_URL || 'https://api.github.com',
        // Changer le mot de passe invalide automatiquement les sessions existantes
        secret: process.env.SESSION_SECRET || crypto.createHash('sha256').update(ADMIN_PASSWORD + '|' + GITHUB_TOKEN).digest('hex')
    };
}

/* ---------- Réponses ---------- */
function send(res, status, data, headers = {}) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
    res.end(JSON.stringify(data));
}

function fail(res, err) {
    const status = err.status && err.status < 600 ? err.status : 500;
    send(res, status, { error: err.message || 'Erreur serveur' });
}

/* ---------- Session (cookie signé HMAC, HttpOnly) ---------- */
function sign(payload, secret) {
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const mac = crypto.createHmac('sha256', secret).update(body).digest('base64url');
    return `${body}.${mac}`;
}

function verify(token, secret) {
    if (!token || !token.includes('.')) return null;
    const [body, mac] = token.split('.');
    const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
    const a = Buffer.from(mac), b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    try {
        const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
        return payload.exp > Date.now() ? payload : null;
    } catch { return null; }
}

function readCookie(req, name) {
    const raw = req.headers.cookie || '';
    for (const part of raw.split(';')) {
        const [k, ...v] = part.trim().split('=');
        if (k === name) return decodeURIComponent(v.join('='));
    }
    return null;
}

function isSecure(req) {
    return (req.headers['x-forwarded-proto'] || '').includes('https') || !/^(localhost|127\.)/.test(req.headers.host || '');
}

function sessionCookie(req, value, maxAge) {
    return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${isSecure(req) ? '; Secure' : ''}`;
}

function createSession(req, cfg) {
    const token = sign({ exp: Date.now() + SESSION_DAYS * 864e5 }, cfg.secret);
    return sessionCookie(req, token, SESSION_DAYS * 86400);
}

function clearSession(req) {
    return sessionCookie(req, '', 0);
}

function isAdmin(req, cfg) {
    return !!verify(readCookie(req, COOKIE), cfg.secret);
}

function requireAdmin(req, cfg) {
    if (!isAdmin(req, cfg)) {
        const err = new Error('Session expirée, reconnecte-toi.');
        err.status = 401;
        throw err;
    }
}

// Protection CSRF simple : les requêtes qui modifient doivent venir du site lui-même
function sameOrigin(req) {
    const origin = req.headers.origin;
    if (!origin) return true;
    try { return new URL(origin).host === req.headers.host; } catch { return false; }
}

function passwordMatches(input, expected) {
    const a = crypto.createHash('sha256').update(String(input || '')).digest();
    const b = crypto.createHash('sha256').update(String(expected)).digest();
    return crypto.timingSafeEqual(a, b);
}

/* ---------- Corps de requête ---------- */
async function readJson(req) {
    if (req.body && typeof req.body === 'object') return req.body; // déjà parsé par Vercel
    if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString();
    return raw ? JSON.parse(raw) : {};
}

/* ---------- GitHub ---------- */
async function gh(cfg, path, opts = {}) {
    const r = await fetch(`${cfg.api}/repos/${cfg.repo}${path}`, {
        ...opts,
        headers: {
            'Accept': 'application/vnd.github+json',
            'Authorization': `Bearer ${cfg.token}`,
            'X-GitHub-Api-Version': '2022-11-28',
            'User-Agent': 'portfolio-admin',
            ...(opts.body ? { 'Content-Type': 'application/json' } : {})
        }
    });
    if (!r.ok) {
        let msg = `GitHub ${r.status}`;
        try { msg += ' : ' + (await r.json()).message; } catch {}
        const err = new Error(msg);
        err.status = r.status === 401 || r.status === 403 ? 502 : r.status;
        err.github = r.status;
        throw err;
    }
    return r.status === 204 ? null : r.json();
}

/* ---------- Validation des projets ---------- */
const IMG_PATH = /^images\/[a-z0-9][a-z0-9-]{0,80}\.(webp|jpg|jpeg|png)$/;

function cleanProjects(list) {
    if (!Array.isArray(list)) throw Object.assign(new Error('Liste de projets invalide.'), { status: 400 });
    if (list.length > 200) throw Object.assign(new Error('Trop de projets.'), { status: 400 });
    const str = (v, max) => String(v ?? '').slice(0, max);
    return list.map((p) => {
        const out = {
            id: str(p.id, 100).replace(/[^a-z0-9-]/gi, '') || crypto.randomBytes(4).toString('hex'),
            title: str(p.title, 120).trim(),
            url: str(p.url, 500).trim(),
            image: str(p.image, 500).trim(),
            desc: str(p.desc, 2000).trim()
        };
        if (!out.title) throw Object.assign(new Error('Chaque projet doit avoir un nom.'), { status: 400 });
        if (!/^https?:\/\//i.test(out.url)) throw Object.assign(new Error(`URL invalide pour « ${out.title} ».`), { status: 400 });
        if (out.image && !/^https?:\/\//i.test(out.image) && !IMG_PATH.test(out.image)) {
            throw Object.assign(new Error(`Image invalide pour « ${out.title} ».`), { status: 400 });
        }
        return out;
    });
}

module.exports = {
    DATA_PATH, IMG_PATH, env, send, fail, createSession, clearSession, isAdmin, requireAdmin,
    sameOrigin, passwordMatches, readJson, gh, cleanProjects
};
