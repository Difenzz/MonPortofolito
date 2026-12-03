// GET  /api/session  -> { admin: true|false }
// POST /api/session  { password }  -> connexion
// DELETE /api/session -> déconnexion
const { env, send, fail, createSession, clearSession, isAdmin, sameOrigin, passwordMatches, readJson } = require('./_lib');

module.exports = async (req, res) => {
    try {
        const cfg = env();

        if (req.method === 'GET') {
            return send(res, 200, { admin: isAdmin(req, cfg) });
        }

        if (!sameOrigin(req)) return send(res, 403, { error: 'Origine refusée.' });

        if (req.method === 'POST') {
            const { password } = await readJson(req);
            if (!passwordMatches(password, cfg.password)) {
                await new Promise(r => setTimeout(r, 900)); // freine les essais en boucle
                return send(res, 401, { error: 'Mot de passe incorrect.' });
            }
            return send(res, 200, { admin: true }, { 'Set-Cookie': createSession(req, cfg) });
        }

        if (req.method === 'DELETE') {
            return send(res, 200, { admin: false }, { 'Set-Cookie': clearSession(req) });
        }

        send(res, 405, { error: 'Méthode non autorisée.' });
    } catch (e) { fail(res, e); }
};
