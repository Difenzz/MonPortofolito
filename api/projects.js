// GET  /api/projects -> dernière version de projects.json sur le dépôt (admin uniquement)
// POST /api/projects { projects, images: { "images/x.webp": "<base64>" } } -> publie en un seul commit
const { DATA_PATH, IMG_PATH, env, send, fail, requireAdmin, sameOrigin, readJson, gh, cleanProjects } = require('./_lib');

const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;

module.exports = async (req, res) => {
    try {
        const cfg = env();
        requireAdmin(req, cfg);
        const branch = encodeURIComponent(cfg.branch);

        if (req.method === 'GET') {
            try {
                const file = await gh(cfg, `/contents/${DATA_PATH}?ref=${branch}`);
                const data = JSON.parse(Buffer.from(file.content, 'base64').toString('utf8'));
                return send(res, 200, { projects: Array.isArray(data) ? data : (data.projects || []) });
            } catch (e) {
                if (e.github === 404) return send(res, 200, { projects: null }); // pas encore de fichier
                throw e;
            }
        }

        if (req.method === 'POST') {
            if (!sameOrigin(req)) return send(res, 403, { error: 'Origine refusée.' });
            const body = await readJson(req);
            const projects = cleanProjects(body.projects);
            const used = new Set(projects.map(p => p.image));

            const ref = await gh(cfg, `/git/ref/heads/${branch}`);
            const parentSha = ref.object.sha;
            const parent = await gh(cfg, `/git/commits/${parentSha}`);

            const tree = [];
            for (const [path, b64] of Object.entries(body.images || {})) {
                if (!IMG_PATH.test(path) || !used.has(path)) continue;
                if (typeof b64 !== 'string' || Buffer.byteLength(b64, 'base64') > MAX_IMAGE_BYTES) {
                    return send(res, 400, { error: `Image trop lourde : ${path}` });
                }
                const blob = await gh(cfg, '/git/blobs', { method: 'POST', body: JSON.stringify({ content: b64, encoding: 'base64' }) });
                tree.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
            }

            const json = JSON.stringify({ projects }, null, 2) + '\n';
            const blob = await gh(cfg, '/git/blobs', { method: 'POST', body: JSON.stringify({ content: Buffer.from(json).toString('base64'), encoding: 'base64' }) });
            tree.push({ path: DATA_PATH, mode: '100644', type: 'blob', sha: blob.sha });

            const newTree = await gh(cfg, '/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: parent.tree.sha, tree }) });
            const commit = await gh(cfg, '/git/commits', {
                method: 'POST',
                body: JSON.stringify({ message: `Portfolio : mise à jour des projets (${projects.length})`, tree: newTree.sha, parents: [parentSha] })
            });
            await gh(cfg, `/git/refs/heads/${branch}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha }) });

            return send(res, 200, { ok: true, projects });
        }

        send(res, 405, { error: 'Méthode non autorisée.' });
    } catch (e) { fail(res, e); }
};
