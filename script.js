(() => {
    /* ======================================================
       Données
       ====================================================== */
    // Copie de secours si projects.json n'est pas joignable (ex. ouverture en file://)
    const FALLBACK = [
        { id: "codecore", title: "CodeCore", url: "https://darkroomnsi.vercel.app", image: "images/codecore.webp",
          desc: "Ce site a été conçu comme un espace collaboratif dédié aux élèves de la spécialité NSI, leur permettant d’échanger, de partager leurs projets et de travailler ensemble plus facilement." },
        { id: "st-pixel", title: "St Pixel", url: "https://st-pixel.vercel.app", image: "images/st-pixel.webp",
          desc: "Ce site a été développé dans le but de proposer une expérience ludique et interactive aux élèves du lycée Saint-Remy à Soissons à travers un jeu accessible directement en ligne. Afin d'avoir un aperçu du site, utiliser l'identifiant suivant : Portfolio avec le mot de passe : Portfolio." },
        { id: "gta-heist-calculator", title: "GTA Heist Calculator", url: "https://gta-heist-calculator.vercel.app", image: "images/gta-heist-calculator.webp",
          desc: "Ce site a été créé pour aider les joueurs de GTA Online à calculer facilement et rapidement la répartition des gains lors des différents braquages du jeu." }
    ];

    const DATA_PATH = 'projects.json';

    let projects = [];        // ce qui est affiché
    let published = '[]';     // dernier état publié (JSON) pour détecter les changements
    let pendingImages = {};   // chemin -> { base64, dataUrl } en attente de publication
    let isAdmin = false;
    let previewAsVisitor = false;
    let editingId = null;
    let formImage = null;     // { kind: 'url', value } | { kind: 'file', path, base64, dataUrl } | null

    const $ = (id) => document.getElementById(id);
    const grid = $('grid');

    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const safeUrl = (u) => /^(https?:)?\/\//i.test(u) || /^[\w\-./]+$/.test(u) || /^data:image\//.test(u) ? u : '#';
    const slugify = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'projet';
    const isDirty = () => JSON.stringify(projects) !== published;

    /* ======================================================
       Rendu
       ====================================================== */
    function imageSrc(p) {
        if (pendingImages[p.image]) return pendingImages[p.image].dataUrl;
        return p.image;
    }

    function createCard(p, i, adminMode) {
        const card = document.createElement('article');
        card.className = 'card';
        card.style.animationDelay = `${Math.min(i, 8) * 0.08}s`;
        let host = '';
        try { host = new URL(p.url).host; } catch { host = p.url.replace(/^https?:\/\//, ''); }
        const num = String(i + 1).padStart(2, '0');
        const publishedIds = JSON.parse(published).map(x => x.id);
        if (adminMode && !publishedIds.includes(p.id)) card.classList.add('is-new');

        const img = p.image
            ? `<img class="card-img" src="${esc(safeUrl(imageSrc(p)))}" alt="Aperçu de ${esc(p.title)}" loading="lazy">`
            : `<div class="card-img-fallback">${esc(p.title)}</div>`;

        card.innerHTML = `
            ${adminMode ? `
            <div class="card-admin">
                <button type="button" data-act="up" title="Monter" ${i === 0 ? 'disabled' : ''}>↑</button>
                <button type="button" data-act="down" title="Descendre" ${i === projects.length - 1 ? 'disabled' : ''}>↓</button>
                <span class="spacer"></span>
                <button type="button" data-act="edit">Modifier</button>
                <button type="button" data-act="del" class="del" title="Supprimer">✕</button>
            </div>` : ''}
            <a class="card-img-wrap" href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">
                ${img}
                <span class="card-num">${num}</span>
            </a>
            <div class="card-body">
                <h3 class="card-title">${esc(p.title)}</h3>
                <p class="card-desc">${esc(p.desc)}</p>
                <div class="card-footer">
                    <span class="card-host">${esc(host)}</span>
                    <a href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener" class="visit-link">Visiter →</a>
                </div>
            </div>`;

        const imgEl = card.querySelector('.card-img');
        if (imgEl) imgEl.addEventListener('error', () => {
            imgEl.replaceWith(Object.assign(document.createElement('div'), { className: 'card-img-fallback', textContent: p.title }));
        }, { once: true });

        if (adminMode) {
            card.querySelector('.card-admin').addEventListener('click', (e) => {
                const act = e.target.closest('button')?.dataset.act;
                if (act) onCardAction(act, p.id);
            });
        }
        return card;
    }

    function render() {
        const adminMode = isAdmin && !previewAsVisitor;
        document.body.classList.toggle('is-admin', adminMode);
        $('admin-tools').hidden = !adminMode;
        grid.innerHTML = '';
        if (!projects.length) {
            grid.innerHTML = `<div class="empty">${adminMode ? 'Aucun projet pour l’instant — ajoute le premier !' : 'Projets à venir…'}</div>`;
        }
        projects.forEach((p, i) => grid.appendChild(createCard(p, i, adminMode)));
        updateAdminBar();
    }

    function updateAdminBar() {
        if (!isAdmin) return;
        const dirty = isDirty();
        const changes = countChanges();
        $('btn-publish').disabled = !dirty;
        $('btn-discard').hidden = !dirty;
        $('btn-preview').textContent = previewAsVisitor ? 'Retour à l’édition' : 'Aperçu visiteur';
        $('admin-status').innerHTML = previewAsVisitor
            ? 'Tu vois le site <b>comme un visiteur</b>' + (dirty ? ' (avec tes brouillons)' : '')
            : dirty
                ? `<b>${changes}</b> modification${changes > 1 ? 's' : ''} non publiée${changes > 1 ? 's' : ''}`
                : 'Connecté · <b>tout est publié</b>';
    }

    function countChanges() {
        const before = JSON.parse(published);
        const byId = Object.fromEntries(before.map(p => [p.id, JSON.stringify(p)]));
        let n = 0;
        projects.forEach((p, i) => {
            if (!(p.id in byId)) n++;
            else if (byId[p.id] !== JSON.stringify(p)) n++;
            else if (before[i]?.id !== p.id) n++;
        });
        n += before.filter(b => !projects.some(p => p.id === b.id)).length;
        return Math.max(n, isDirty() ? 1 : 0);
    }

    /* ======================================================
       Chargement public (visiteurs)
       ====================================================== */
    async function loadPublic() {
        try {
            const r = await fetch(DATA_PATH, { cache: 'no-cache' });
            if (!r.ok) throw new Error(r.status);
            const data = await r.json();
            return Array.isArray(data) ? data : (data.projects || []);
        } catch {
            return FALLBACK;
        }
    }

    /* ======================================================
       API serveur (/api/session et /api/projects, sur Vercel)
       ====================================================== */
    async function api(path, opts = {}) {
        let r;
        try {
            r = await fetch(path, {
                ...opts,
                credentials: 'same-origin',
                headers: opts.body ? { 'Content-Type': 'application/json' } : {}
            });
        } catch {
            throw Object.assign(new Error('Serveur injoignable.'), { status: 0 });
        }
        let data = null;
        try { data = await r.json(); } catch {}
        if (!r.ok) {
            const msg = data?.error || (r.status === 404
                ? "L'espace admin n'est disponible que sur le site en ligne (Vercel)."
                : `Erreur ${r.status}`);
            throw Object.assign(new Error(msg), { status: r.status });
        }
        return data;
    }

    // Publie projects.json + images importées en un seul commit (fait côté serveur)
    async function publish() {
        const btn = $('btn-publish');
        btn.disabled = true; btn.textContent = 'Publication…';
        try {
            const used = new Set(projects.map(p => p.image));
            const images = {};
            for (const [path, img] of Object.entries(pendingImages)) if (used.has(path)) images[path] = img.base64;
            await api('/api/projects', { method: 'POST', body: JSON.stringify({ projects, images }) });
            published = JSON.stringify(projects);
            // On garde les aperçus locaux des images le temps que le site soit redéployé
            toast('Publié ! Le site public sera à jour dans une minute environ.');
        } catch (e) {
            if (e.status === 401) { await dropToLogin(e.message); return; }
            toast(e.status === 422 || e.status === 409
                ? 'Le site a changé entre-temps. Recharge la page puis réessaie.'
                : 'Échec de la publication — ' + e.message, true);
        } finally {
            btn.textContent = 'Publier';
            render();
        }
    }

    /* ======================================================
       Session admin
       ====================================================== */
    function openLogin(msg = '') {
        $('admin-pass').value = '';
        $('login-error').textContent = msg;
        if (!$('dlg-login').open) $('dlg-login').showModal();
        $('admin-pass').focus();
    }

    async function enterAdmin() {
        const data = await api('/api/projects');
        const list = data.projects || await loadPublic();
        projects = list.map(normalize);
        published = JSON.stringify(projects);
        pendingImages = {};
        isAdmin = true;
        previewAsVisitor = false;
        $('admin-bar').hidden = false;
        $('admin-door').hidden = true;
        render();
    }

    // Session expirée pendant l'édition : on garde les brouillons et on redemande le mot de passe
    async function dropToLogin(msg) {
        openLogin(msg || 'Session expirée, reconnecte-toi.');
        reloginKeepsDraft = true;
    }
    let reloginKeepsDraft = false;

    async function leaveAdmin() {
        if (isDirty() && !confirm('Tu as des modifications non publiées. Les abandonner ?')) return false;
        try { await api('/api/session', { method: 'DELETE' }); } catch {}
        isAdmin = false; pendingImages = {};
        $('admin-bar').hidden = true;
        $('admin-door').hidden = false;
        if (location.hash === '#admin') history.replaceState(null, '', location.pathname + location.search);
        projects = (await loadPublic()).map(normalize);
        published = JSON.stringify(projects);
        render();
        toast('Déconnecté.');
        return true;
    }

    function normalize(p) {
        return {
            id: p.id || slugify(p.title || 'projet') + '-' + Math.random().toString(36).slice(2, 6),
            title: p.title || '',
            url: p.url || '',
            image: p.image || '',
            desc: p.desc || ''
        };
    }

    async function route() {
        const wantsAdmin = location.hash === '#admin' || new URLSearchParams(location.search).has('admin');
        if (!wantsAdmin || isAdmin) return;
        try {
            const { admin } = await api('/api/session');
            if (admin) { await enterAdmin(); return; }
            openLogin();
        } catch (e) {
            openLogin(e.message);
        }
    }

    /* ======================================================
       Édition des projets
       ====================================================== */
    function onCardAction(act, id) {
        const i = projects.findIndex(p => p.id === id);
        if (i < 0) return;
        if (act === 'up' && i > 0) [projects[i - 1], projects[i]] = [projects[i], projects[i - 1]];
        if (act === 'down' && i < projects.length - 1) [projects[i + 1], projects[i]] = [projects[i], projects[i + 1]];
        if (act === 'del') {
            if (!confirm(`Supprimer « ${projects[i].title} » ?`)) return;
            projects.splice(i, 1);
        }
        if (act === 'edit') return openProjectForm(id);
        render();
    }

    function setPreview(src) {
        const box = $('f-preview');
        box.innerHTML = src ? `<img src="${esc(safeUrl(src))}" alt="">` : 'Aucune image';
        const img = box.querySelector('img');
        if (img) img.onerror = () => { box.textContent = 'Image introuvable'; };
    }

    function openProjectForm(id = null) {
        editingId = id;
        const p = id ? projects.find(x => x.id === id) : null;
        $('proj-heading').innerHTML = p ? 'Modifier <em>le projet</em>' : 'Nouveau <em>projet</em>';
        $('proj-submit').textContent = p ? 'Enregistrer' : 'Ajouter';
        $('f-title').value = p?.title || '';
        $('f-url').value = p?.url || '';
        $('f-desc').value = p?.desc || '';
        $('f-img-url').value = p && !pendingImages[p.image] && /^https?:/.test(p.image) ? p.image : '';
        $('f-file').value = '';
        $('proj-error').textContent = '';
        formImage = p?.image ? { kind: 'keep', value: p.image } : null;
        setPreview(p ? imageSrc(p) : '');
        $('dlg-project').showModal();
        $('f-title').focus();
    }

    // Redimensionne et convertit l'image en WebP (max 1280 px de large)
    function processImage(file) {
        return new Promise((resolve, reject) => {
            if (!file.type.startsWith('image/')) return reject(new Error('Ce fichier n’est pas une image.'));
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('Lecture du fichier impossible.'));
            reader.onload = () => {
                const img = new Image();
                img.onerror = () => reject(new Error('Image illisible.'));
                img.onload = () => {
                    const scale = Math.min(1, 1280 / img.naturalWidth);
                    const c = document.createElement('canvas');
                    c.width = Math.round(img.naturalWidth * scale);
                    c.height = Math.round(img.naturalHeight * scale);
                    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                    let dataUrl = c.toDataURL('image/webp', 0.86);
                    let ext = 'webp';
                    if (!dataUrl.startsWith('data:image/webp')) { dataUrl = c.toDataURL('image/jpeg', 0.88); ext = 'jpg'; }
                    resolve({ dataUrl, base64: dataUrl.split(',')[1], ext });
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    }

    async function handleFile(file) {
        if (!file) return;
        try {
            const out = await processImage(file);
            const base = slugify($('f-title').value || file.name.replace(/\.[^.]+$/, ''));
            const path = `images/${base}-${Date.now().toString(36)}.${out.ext}`;
            formImage = { kind: 'file', path, ...out };
            $('f-img-url').value = '';
            setPreview(out.dataUrl);
        } catch (e) {
            $('proj-error').textContent = e.message;
        }
    }

    function submitProject(e) {
        e.preventDefault();
        const title = $('f-title').value.trim();
        const url = $('f-url').value.trim();
        const desc = $('f-desc').value.trim();
        const imgUrl = $('f-img-url').value.trim();
        if (!title || !url) { $('proj-error').textContent = 'Le nom et l’URL sont requis.'; return; }
        if (!/^https?:\/\//i.test(url)) { $('proj-error').textContent = 'L’URL doit commencer par https://'; return; }

        let image = '';
        if (imgUrl) image = imgUrl;
        else if (formImage?.kind === 'file') {
            image = formImage.path;
            pendingImages[formImage.path] = { base64: formImage.base64, dataUrl: formImage.dataUrl };
        } else if (formImage?.kind === 'keep') image = formImage.value;

        if (editingId) {
            const p = projects.find(x => x.id === editingId);
            Object.assign(p, { title, url, desc, image });
        } else {
            let id = slugify(title);
            while (projects.some(p => p.id === id)) id += '-' + Math.random().toString(36).slice(2, 5);
            projects.unshift({ id, title, url, image, desc });
        }
        $('dlg-project').close();
        render();
        toast(editingId ? 'Projet modifié — pense à publier.' : 'Projet ajouté — pense à publier.');
    }

    /* ======================================================
       Toast
       ====================================================== */
    let toastTimer;
    function toast(msg, isError = false) {
        const t = $('toast');
        t.textContent = msg;
        t.classList.toggle('error', isError);
        t.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => t.classList.remove('show'), isError ? 6000 : 3500);
    }

    /* ======================================================
       Événements
       ====================================================== */
    $('form-login').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = $('login-submit');
        btn.disabled = true; btn.textContent = 'Connexion…';
        $('login-error').textContent = '';
        try {
            await api('/api/session', { method: 'POST', body: JSON.stringify({ password: $('admin-pass').value }) });
            $('dlg-login').close();
            if (reloginKeepsDraft && isAdmin) {
                reloginKeepsDraft = false;
                toast('Reconnecté — tes brouillons sont intacts.');
            } else {
                await enterAdmin();
                toast('Bienvenue dans l’espace admin.');
            }
        } catch (err) {
            $('login-error').textContent = err.message;
            $('admin-pass').select();
        } finally {
            btn.disabled = false; btn.textContent = 'Se connecter';
        }
    });

    $('login-cancel').addEventListener('click', () => {
        $('dlg-login').close();
        if (location.hash === '#admin') history.replaceState(null, '', location.pathname + location.search);
    });

    $('btn-new').addEventListener('click', () => openProjectForm());
    $('proj-cancel').addEventListener('click', () => $('dlg-project').close());
    $('form-project').addEventListener('submit', submitProject);

    $('f-upload-btn').addEventListener('click', () => $('f-file').click());
    $('f-preview').addEventListener('click', () => $('f-file').click());
    $('f-preview').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('f-file').click(); } });
    $('f-file').addEventListener('change', (e) => handleFile(e.target.files[0]));
    $('f-img-url').addEventListener('input', (e) => {
        const v = e.target.value.trim();
        if (v) { formImage = { kind: 'url', value: v }; setPreview(v); }
        else { formImage = null; setPreview(''); }
    });
    ['dragenter', 'dragover'].forEach(ev => $('f-preview').addEventListener(ev, (e) => { e.preventDefault(); $('f-preview').classList.add('drag'); }));
    ['dragleave', 'drop'].forEach(ev => $('f-preview').addEventListener(ev, (e) => { e.preventDefault(); $('f-preview').classList.remove('drag'); }));
    $('f-preview').addEventListener('drop', (e) => handleFile(e.dataTransfer.files[0]));

    $('btn-publish').addEventListener('click', publish);
    $('btn-discard').addEventListener('click', () => {
        if (!confirm('Annuler toutes les modifications non publiées ?')) return;
        projects = JSON.parse(published);
        render();
    });
    $('btn-preview').addEventListener('click', () => { previewAsVisitor = !previewAsVisitor; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    $('btn-logout').addEventListener('click', () => leaveAdmin());

    window.addEventListener('hashchange', route);
    window.addEventListener('beforeunload', (e) => { if (isAdmin && isDirty()) { e.preventDefault(); e.returnValue = ''; } });

    /* ======================================================
       Démarrage
       ====================================================== */
    (async () => {
        projects = (await loadPublic()).map(normalize);
        published = JSON.stringify(projects);
        render();
        route();
    })();
})();
