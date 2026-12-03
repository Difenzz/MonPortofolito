const SUPABASE_URL = "https://boblqhzeyfubbblijysg.supabase.co";
const SUPABASE_KEY = "sb_publishable_Ro4UbMuIoOLIBzzyeDTv2A_15Yk51Sk";
const ADMIN_EMAIL = "enzo.perdu@outlook.fr";

(() => {
    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

    function drawCracks() {
        const svg = $('#cracks');
        if (!svg) return;
        const w = window.innerWidth, h = window.innerHeight;
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

        let seed = 7;
        const rand = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;

        const paths = [];
        function crack(x, y, angle, steps, len, width, depth) {
            let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
            for (let i = 0; i < steps; i++) {
                angle += (rand() - 0.5) * 0.9;
                const l = len * (0.6 + rand() * 0.8);
                x += Math.cos(angle) * l;
                y += Math.sin(angle) * l;
                d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
                if (depth < 2 && rand() < 0.22) {
                    crack(x, y, angle + (rand() < 0.5 ? -1 : 1) * (0.6 + rand() * 0.7), Math.max(2, steps / 2 | 0), len * 0.7, width * 0.55, depth + 1);
                }
            }
            paths.push({ d, width });
        }

        const s = Math.max(w, h) / 1400;
        crack(-10, h * 0.18, 0.25, 9, 70 * s, 1.6, 0);
        crack(w + 10, h * 0.55, Math.PI + 0.3, 10, 75 * s, 1.5, 0);
        crack(w * 0.35, h + 10, -1.35, 8, 70 * s, 1.3, 0);
        crack(w * 0.8, -10, 1.9, 7, 65 * s, 1.2, 0);

        svg.innerHTML = `
            <defs>
                <linearGradient id="crack-gold" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stop-color="#e6c97a"/>
                    <stop offset=".5" stop-color="#c9a84c"/>
                    <stop offset="1" stop-color="#e6c97a"/>
                </linearGradient>
            </defs>
            <g fill="none" stroke="url(#crack-gold)" stroke-linecap="round" stroke-linejoin="round" opacity=".38">
                ${paths.map((p, i) => `<path d="${p.d}" stroke-width="${p.width.toFixed(2)}" style="animation-delay:${(i * 0.05).toFixed(2)}s"/>`).join('')}
            </g>`;

        $$('path', svg).forEach(p => p.style.setProperty('--len', Math.ceil(p.getTotalLength())));
    }

    function initNav() {
        const toggle = $('#nav-toggle');
        const links = $('#nav-links');
        if (!toggle || !links) return;

        const close = () => { links.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); };
        toggle.addEventListener('click', () => {
            const open = links.classList.toggle('open');
            toggle.setAttribute('aria-expanded', String(open));
        });
        $$('a', links).forEach(a => a.addEventListener('click', close));
        document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

        const header = $('.site-header');
        const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 10);
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();

        const sections = $$('main section[id]');
        const spy = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                $$('a', links).forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + entry.target.id));
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        sections.forEach(s => spy.observe(s));
    }

    function initReveal() {
        const items = $$('.reveal');
        if (!('IntersectionObserver' in window)) { items.forEach(el => el.classList.add('visible')); return; }
        const io = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    io.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12 });
        items.forEach((el, i) => {
            el.style.transitionDelay = `${(i % 3) * 0.08}s`;
            io.observe(el);
        });
    }

    let toastTimer;
    function toast(message, isError = false) {
        const t = $('#toast');
        if (!t) return;
        t.textContent = message;
        t.classList.toggle('error', isError);
        t.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => t.classList.remove('show'), isError ? 9000 : 3500);
    }
    window.toast = toast;

    const CONTENT_ID = 'main';
    const keyOk = /^sb_publishable_/.test(SUPABASE_KEY) || /^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(SUPABASE_KEY);
    const sb = (window.supabase && keyOk) ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

    const BUCKET = 'site-images';
    let pendingImages = {};
    let published = '';
    let isAdmin = false;
    let preview = false;
    let reloginKeepsDraft = false;

    const safeHref = (h) => /^(https?:\/\/|mailto:|tel:|#|\/)/i.test(String(h || '').trim());

    function cleanNodes(nodes, multiline, doc) {
        const out = [];
        for (const n of nodes) {
            if (n.nodeType === 3) { out.push(doc.createTextNode(n.textContent)); continue; }
            if (n.nodeType !== 1) continue;
            let tag = n.tagName;
            if (tag === 'I') tag = 'EM';
            if (tag === 'B') tag = 'STRONG';
            const kids = cleanNodes(n.childNodes, multiline, doc);
            if (tag === 'EM' || tag === 'STRONG' || tag === 'BR') {
                const el = doc.createElement(tag); el.append(...kids); out.push(el);
            } else if (tag === 'A') {
                const href = n.getAttribute('href') || '';
                if (safeHref(href)) { const a = doc.createElement('a'); a.setAttribute('href', href.trim()); a.append(...kids); out.push(a); }
                else out.push(...kids);
            } else if (tag === 'P' || tag === 'DIV') {
                if (multiline) { const p = doc.createElement('p'); p.append(...kids); out.push(p); }
                else { if (out.length) out.push(doc.createElement('br')); out.push(...kids); }
            } else {
                out.push(...kids);
            }
        }
        return out;
    }

    function sanitize(html, multiline = false) {
        const doc = document.implementation.createHTMLDocument('');
        const box = doc.createElement('div');
        box.innerHTML = String(html ?? '');
        const wrap = doc.createElement('div');
        wrap.append(...cleanNodes(box.childNodes, multiline, doc));
        return wrap.innerHTML.replace(/\s+/g, ' ').replace(/<br>\s*$/, '').trim();
    }

    const isMulti = (el) => el.hasAttribute('data-multiline');

    const safeImg = (u) => /^https:\/\/[^\s"'<>]+$/i.test(u) || /^[\w\-./]+\.(webp|jpe?g|png|gif|avif|svg)$/i.test(u) || /^pending:[\w-]+$/.test(u);
    const imgSrc = (u) => u.startsWith('pending:') ? (pendingImages[u]?.dataUrl || '') : u;

    function collect() {
        const texts = {}, links = {};
        $$('[data-edit]').forEach(el => { texts[el.dataset.edit] = sanitize(el.innerHTML, isMulti(el)); });
        $$('[data-edit-href]').forEach(el => { links[el.dataset.editHref] = el.getAttribute('href') || ''; });
        const cards = $$('#cards .card').map(c => ({
            title: sanitize($('[data-field="title"]', c).innerHTML),
            text: sanitize($('[data-field="text"]', c).innerHTML),
            link: sanitize($('[data-field="link"]', c).innerHTML),
            href: $('[data-field="link"]', c).getAttribute('href') || '#',
            image: c.dataset.image || ''
        }));
        const contacts = $$('#contacts .contact-item').map(li => ({
            label: sanitize($('[data-field="label"]', li).innerHTML),
            value: sanitize($('[data-field="value"]', li).innerHTML),
            href: $('[data-field="value"]', li).getAttribute('href') || ''
        }));
        return { texts, links, cards, contacts };
    }

    function apply(content) {
        if (!content || typeof content !== 'object') return;
        $$('[data-edit]').forEach(el => {
            const v = content.texts?.[el.dataset.edit];
            if (typeof v === 'string') el.innerHTML = sanitize(v, isMulti(el));
        });
        $$('[data-edit-href]').forEach(el => {
            const v = content.links?.[el.dataset.editHref];
            if (typeof v === 'string' && safeHref(v)) el.setAttribute('href', v);
        });
        if (Array.isArray(content.cards)) renderCards(content.cards);
        if (Array.isArray(content.contacts)) renderContacts(content.contacts);
    }

    function renderContacts(list) {
        const ul = $('#contacts');
        ul.innerHTML = '';
        list.forEach(c => {
            const li = document.createElement('li');
            li.className = 'contact-item';
            li.innerHTML = `<span class="contact-label" data-field="label"></span><a class="contact-value" data-field="value"></a>`;
            $('[data-field="label"]', li).innerHTML = sanitize(c.label);
            const a = $('[data-field="value"]', li);
            a.innerHTML = sanitize(c.value);
            if (c.href && safeHref(c.href)) a.setAttribute('href', c.href);
            if (/^https?:/i.test(c.href || '')) { a.target = '_blank'; a.rel = 'noopener'; }
            ul.appendChild(li);
        });
    }

    function renderCards(cards) {
        const grid = $('#cards');
        grid.innerHTML = '';
        cards.forEach(c => {
            const card = document.createElement('article');
            card.className = 'card reveal visible';
            const image = typeof c.image === 'string' && safeImg(c.image) ? c.image : '';
            card.dataset.image = image;
            card.innerHTML = `
                ${image ? '<figure class="card-media"><img alt="" loading="lazy"></figure>' : ''}
                <h3 data-field="title"></h3>
                <p data-field="text"></p>
                <a class="link" data-field="link"></a>`;
            $('[data-field="title"]', card).innerHTML = sanitize(c.title);
            $('[data-field="text"]', card).innerHTML = sanitize(c.text);
            const link = $('[data-field="link"]', card);
            link.innerHTML = sanitize(c.link);
            link.setAttribute('href', safeHref(c.href) ? c.href : '#');
            if (image) {
                const img = $('.card-media img', card);
                img.src = imgSrc(image);
                img.alt = $('[data-field="title"]', card).textContent;
                img.addEventListener('error', () => { if (!document.body.classList.contains('editing')) img.closest('figure')?.remove(); }, { once: true });
            }
            grid.appendChild(card);
        });
    }

    async function loadContent() {
        if (!sb) return null;
        const { data, error } = await sb.from('site_content').select('content').eq('id', CONTENT_ID).maybeSingle();
        if (error) throw error;
        return data?.content || null;
    }

    function setEditing(on) {
        document.body.classList.toggle('editing', on);
        $$('.href-chip, .card-tools, .media-tools, .card-media.placeholder').forEach(x => x.remove());
        $$('.contact-tools').forEach(x => x.remove());
        $$('[data-edit], #cards [data-field], #contacts [data-field]').forEach(el => {
            if (on) { el.contentEditable = 'true'; el.spellcheck = true; }
            else el.removeAttribute('contenteditable');
        });
        $('#btn-add-card').hidden = !on;
        $('#btn-add-contact').hidden = !on;
        if (!on) { hideFormatBar(); return; }

        $$('[data-edit-href], #cards [data-field="link"], #contacts [data-field="value"]').forEach(addHrefChip);
        $$('#contacts .contact-item').forEach((li, i, all) => {
            const tools = document.createElement('div');
            tools.className = 'card-tools contact-tools';
            tools.innerHTML = `
                <button type="button" data-act="up" title="Monter" ${i === 0 ? 'disabled' : ''}>↑</button>
                <button type="button" data-act="down" title="Descendre" ${i === all.length - 1 ? 'disabled' : ''}>↓</button>
                <button type="button" data-act="del" class="del" title="Supprimer">✕</button>`;
            tools.addEventListener('click', (e) => {
                const act = e.target.closest('button')?.dataset.act;
                if (act) contactAction(act, i);
            });
            li.appendChild(tools);
        });
        $$('#cards .card').forEach((card, i, all) => {
            const tools = document.createElement('div');
            tools.className = 'card-tools';
            tools.innerHTML = `
                <button type="button" data-act="left" title="Déplacer avant" ${i === 0 ? 'disabled' : ''}>←</button>
                <button type="button" data-act="right" title="Déplacer après" ${i === all.length - 1 ? 'disabled' : ''}>→</button>
                <button type="button" data-act="del" class="del" title="Supprimer la carte">✕</button>`;
            tools.addEventListener('click', (e) => {
                const act = e.target.closest('button')?.dataset.act;
                if (act) cardAction(act, i);
            });
            card.prepend(tools);

            const media = $('.card-media', card);
            if (media) {
                const mt = document.createElement('div');
                mt.className = 'media-tools';
                mt.innerHTML = `<button type="button" data-img="pick">Changer l’image</button><button type="button" data-img="remove" class="del">Retirer</button>`;
                media.appendChild(mt);
            } else {
                const ph = document.createElement('button');
                ph.type = 'button';
                ph.className = 'card-media placeholder';
                ph.dataset.img = 'pick';
                ph.innerHTML = '<span>+ Ajouter une image</span>';
                tools.after(ph);
            }
            card.addEventListener('click', (e) => {
                const act = e.target.closest('[data-img]')?.dataset.img;
                if (act === 'pick') pickImage(i);
                if (act === 'remove') setCardImage(i, '');
            });
        });
    }

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.hidden = true;
    document.body.appendChild(fileInput);
    let pickingFor = -1;

    function pickImage(i) {
        pickingFor = i;
        fileInput.value = '';
        fileInput.click();
    }

    fileInput.addEventListener('change', async () => {
        const file = fileInput.files[0];
        if (!file || pickingFor < 0) return;
        try {
            const out = await processImage(file);
            const id = 'pending:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
            pendingImages[id] = out;
            setCardImage(pickingFor, id);
        } catch (e) {
            toast(e.message, true);
        }
    });

    function setCardImage(i, value) {
        const cards = collect().cards;
        if (!cards[i]) return;
        cards[i].image = value;
        renderCards(cards);
        setEditing(true);
        changed();
    }

    function processImage(file) {
        return new Promise((resolve, reject) => {
            if (!file.type.startsWith('image/')) return reject(new Error('Ce fichier n’est pas une image.'));
            const url = URL.createObjectURL(file);
            const img = new Image();
            img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image illisible.')); };
            img.onload = () => {
                URL.revokeObjectURL(url);
                const scale = Math.min(1, 1280 / img.naturalWidth);
                const c = document.createElement('canvas');
                c.width = Math.round(img.naturalWidth * scale);
                c.height = Math.round(img.naturalHeight * scale);
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                let dataUrl = c.toDataURL('image/webp', 0.86), ext = 'webp';
                if (!dataUrl.startsWith('data:image/webp')) { dataUrl = c.toDataURL('image/jpeg', 0.88); ext = 'jpg'; }
                c.toBlob((blob) => blob ? resolve({ blob, dataUrl, ext }) : reject(new Error('Conversion impossible.')),
                    ext === 'webp' ? 'image/webp' : 'image/jpeg', ext === 'webp' ? 0.86 : 0.88);
            };
            img.src = url;
        });
    }

    async function uploadPendingImages(content) {
        for (const card of content.cards) {
            if (!card.image.startsWith('pending:')) continue;
            const img = pendingImages[card.image];
            if (!img) { card.image = ''; continue; }
            const slug = (card.title.replace(/<[^>]+>/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'carte').slice(0, 40);
            const path = `cards/${slug}-${Date.now().toString(36)}.${img.ext}`;
            const { error } = await sb.storage.from(BUCKET).upload(path, img.blob, {
                contentType: img.blob.type, cacheControl: '31536000', upsert: false
            });
            if (error) throw error;
            card.image = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
        }
        return content;
    }

    async function cleanupImages(content) {
        const { data: files, error } = await sb.storage.from(BUCKET).list('cards', { limit: 1000 });
        if (error || !files) return;
        const used = new Set(content.cards.map(c => c.image));
        const unused = files
            .filter(f => f.name && !f.name.startsWith('.'))
            .map(f => `cards/${f.name}`)
            .filter(path => !used.has(sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl));
        if (unused.length) await sb.storage.from(BUCKET).remove(unused);
    }

    function addHrefChip(el) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'href-chip';
        const show = () => { chip.textContent = '🔗 ' + (el.getAttribute('href') || '#'); chip.title = 'Modifier le lien : ' + (el.getAttribute('href') || '#'); };
        show();
        chip.addEventListener('click', () => {
            const v = prompt('Adresse du lien (https://…, mailto:…, tel:…, #section)', el.getAttribute('href') || '');
            if (v === null) return;
            if (!safeHref(v)) { toast('Adresse invalide : elle doit commencer par https://, #, / ou mailto:', true); return; }
            el.setAttribute('href', v.trim());
            show();
            changed();
        });
        el.after(chip);
    }

    function cardAction(act, i) {
        const content = collect();
        const cards = content.cards;
        if (act === 'left' && i > 0) [cards[i - 1], cards[i]] = [cards[i], cards[i - 1]];
        if (act === 'right' && i < cards.length - 1) [cards[i + 1], cards[i]] = [cards[i], cards[i + 1]];
        if (act === 'del') {
            if (!confirm('Supprimer cette carte ?')) return;
            cards.splice(i, 1);
        }
        renderCards(cards);
        setEditing(true);
        changed();
    }

    function contactAction(act, i) {
        const list = collect().contacts;
        if (act === 'up' && i > 0) [list[i - 1], list[i]] = [list[i], list[i - 1]];
        if (act === 'down' && i < list.length - 1) [list[i + 1], list[i]] = [list[i], list[i + 1]];
        if (act === 'del') {
            if (!confirm('Supprimer ce contact ?')) return;
            list.splice(i, 1);
        }
        renderContacts(list);
        setEditing(true);
        changed();
    }

    function addContact() {
        const list = collect().contacts;
        list.push({ label: 'Réseau', value: '@ton-pseudo', href: 'https://' });
        renderContacts(list);
        setEditing(true);
        changed();
        const label = $('[data-field="label"]', $$('#contacts .contact-item').pop());
        label.focus();
        document.getSelection().selectAllChildren(label);
    }

    function addCard() {
        const cards = collect().cards;
        cards.push({ title: 'Nouvelle carte', text: 'Ton texte ici.', link: 'En savoir plus →', href: '#', image: '' });
        renderCards(cards);
        setEditing(true);
        changed();
        const last = $$('#cards .card').pop();
        last.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const title = $('[data-field="title"]', last);
        title.focus();
        document.getSelection().selectAllChildren(title);
    }

    const isDirty = () => isAdmin && JSON.stringify(collect()) !== published;

    let changeTimer;
    function changed() {
        clearTimeout(changeTimer);
        changeTimer = setTimeout(updateAdminBar, 120);
    }

    function updateAdminBar() {
        if (!isAdmin) return;
        const dirty = isDirty();
        $('#btn-publish').disabled = !dirty;
        $('#btn-discard').hidden = !dirty;
        $('#btn-preview').textContent = preview ? 'Retour à l’édition' : 'Aperçu visiteur';
        $('#admin-status').innerHTML = preview
            ? 'Tu vois le site <b>comme un visiteur</b>' + (dirty ? ' (avec tes modifications)' : '')
            : dirty ? '<b>Modifications non publiées</b> · clique sur un texte pour le modifier'
                    : 'Connecté · <b>tout est publié</b> · clique sur un texte pour le modifier';
    }

    async function publish() {
        const btn = $('#btn-publish');
        btn.disabled = true; btn.textContent = 'Publication…';
        try {
            const content = await uploadPendingImages(collect());
            const { error } = await sb.from('site_content')
                .upsert({ id: CONTENT_ID, content, updated_at: new Date().toISOString() });
            if (error) throw error;
            pendingImages = {};
            renderCards(content.cards);
            setEditing(!preview);
            published = JSON.stringify(collect());
            toast('Publié ! Le site est à jour.');
            cleanupImages(content).catch(() => {});
        } catch (e) {
            console.error('Publication refusée par Supabase :', e);
            const { data: { session } } = await sb.auth.getSession().catch(() => ({ data: {} }));
            if (!session) {
                reloginKeepsDraft = true;
                openLogin('Session expirée, reconnecte-toi.');
            } else if (isAuthError(e)) {
                toast('Supabase a refusé l’enregistrement (' + (e.message || e.code) + '). '
                    + 'Relance le fichier supabase/setup.sql à jour dans le SQL Editor, puis réessaie.', true);
            } else {
                toast('Échec de la publication — ' + friendly(e), true);
            }
        } finally {
            btn.textContent = 'Publier';
            updateAdminBar();
        }
    }

    function friendly(err) {
        const m = err?.message || String(err);
        if (/invalid login credentials/i.test(m)) return 'Mot de passe incorrect.';
        if (/rate limit|too many/i.test(m)) return 'Trop d’essais, patiente quelques minutes.';
        if (/failed to fetch|network/i.test(m)) return 'Supabase est injoignable.';
        if (isAuthError(err)) return 'Accès refusé, reconnecte-toi.';
        return m;
    }
    const isAuthError = (e) => e?.code === '42501' || /row-level|permission|not authorized|jwt/i.test(e?.message || '');

    function openLogin(msg = '') {
        $('#admin-user').value = ADMIN_EMAIL;
        $('#admin-pass').value = '';
        $('#login-error').textContent = msg;
        $('#login-submit').disabled = !sb;
        if (!$('#dlg-login').open) $('#dlg-login').showModal();
        $('#admin-pass').focus();
    }

    async function checkIsAdmin() {
        const { data, error } = await sb.rpc('is_admin');
        if (error) throw error;
        return data === true;
    }

    async function enterAdmin() {
        try { apply(await loadContent()); } catch {}
        published = JSON.stringify(collect());
        isAdmin = true;
        preview = false;
        $('#admin-bar').hidden = false;
        $('#admin-door').hidden = true;
        setEditing(true);
        updateAdminBar();
    }

    async function leaveAdmin() {
        if (isDirty() && !confirm('Tu as des modifications non publiées. Les abandonner ?')) return;
        try { await sb.auth.signOut(); } catch {}
        apply(JSON.parse(published));
        isAdmin = false;
        setEditing(false);
        $('#admin-bar').hidden = true;
        $('#admin-door').hidden = false;
        if (location.hash === '#admin') history.replaceState(null, '', location.pathname + location.search);
        toast('Déconnecté.');
    }

    async function route() {
        const wantsAdmin = location.hash === '#admin' || new URLSearchParams(location.search).has('admin');
        if (!wantsAdmin || isAdmin) return;
        if (!sb) {
            openLogin('Supabase n’est pas configuré : colle ta clé publique dans SUPABASE_KEY (en haut de script.js).');
            return;
        }
        try {
            const { data: { session } } = await sb.auth.getSession();
            if (session && await checkIsAdmin()) { await enterAdmin(); return; }
        } catch (e) { openLogin(friendly(e)); return; }
        openLogin();
    }

    const formatBar = $('#format-bar');
    function hideFormatBar() { formatBar.hidden = true; }

    function editableOf(node) {
        const el = node?.nodeType === 1 ? node : node?.parentElement;
        return el?.closest('[contenteditable="true"]') || null;
    }

    document.addEventListener('selectionchange', () => {
        if (!document.body.classList.contains('editing')) return hideFormatBar();
        const sel = document.getSelection();
        if (!sel.rangeCount || sel.isCollapsed || !editableOf(sel.anchorNode)) return hideFormatBar();
        const rect = sel.getRangeAt(0).getBoundingClientRect();
        if (!rect.width) return hideFormatBar();
        formatBar.style.left = `${rect.left + rect.width / 2 + window.scrollX}px`;
        formatBar.style.top = `${rect.top + window.scrollY}px`;
        formatBar.hidden = false;
    });

    formatBar.addEventListener('mousedown', (e) => e.preventDefault());
    formatBar.addEventListener('click', (e) => {
        const cmd = e.target.closest('button')?.dataset.cmd;
        if (!cmd) return;
        if (cmd === 'italic') document.execCommand('italic');
        if (cmd === 'bold') document.execCommand('bold');
        if (cmd === 'clear') { document.execCommand('removeFormat'); document.execCommand('unlink'); }
        if (cmd === 'link') {
            const url = prompt('Adresse du lien (https://…, #section, mailto:…)', 'https://');
            if (url && safeHref(url)) document.execCommand('createLink', false, url.trim());
            else if (url) toast('Adresse invalide.', true);
        }
        changed();
    });

    document.addEventListener('input', (e) => { if (editableOf(e.target)) changed(); });

    document.addEventListener('paste', (e) => {
        if (!editableOf(e.target)) return;
        e.preventDefault();
        const text = (e.clipboardData || window.clipboardData).getData('text/plain');
        document.execCommand('insertText', false, text);
    });

    document.addEventListener('keydown', (e) => {
        const el = editableOf(e.target);
        if (!el || e.key !== 'Enter') return;
        if (isMulti(el)) return;
        e.preventDefault();
        if (e.shiftKey) document.execCommand('insertLineBreak');
        else el.blur();
    });

    document.addEventListener('click', (e) => {
        if (!document.body.classList.contains('editing')) return;
        if (e.target.closest('main a, .site-header a, .site-footer a:not(.admin-door)')) e.preventDefault();
    }, true);

    $('#btn-add-card').addEventListener('click', addCard);
    $('#btn-add-contact').addEventListener('click', addContact);
    $('#btn-publish').addEventListener('click', publish);
    $('#btn-discard').addEventListener('click', () => {
        if (!confirm('Annuler toutes les modifications non publiées ?')) return;
        apply(JSON.parse(published));
        pendingImages = {};
        setEditing(!preview);
        updateAdminBar();
    });
    $('#btn-preview').addEventListener('click', () => {
        preview = !preview;
        setEditing(!preview);
        updateAdminBar();
    });
    $('#btn-logout').addEventListener('click', leaveAdmin);

    $('#form-login').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!sb) return;
        const btn = $('#login-submit');
        btn.disabled = true; btn.textContent = 'Connexion…';
        $('#login-error').textContent = '';
        try {
            const { error } = await sb.auth.signInWithPassword({ email: ADMIN_EMAIL, password: $('#admin-pass').value });
            if (error) throw error;
            if (!await checkIsAdmin()) {
                await sb.auth.signOut();
                throw new Error('Ce compte n’est pas administrateur.');
            }
            $('#dlg-login').close();
            if (reloginKeepsDraft && isAdmin) {
                reloginKeepsDraft = false;
                toast('Reconnecté — tes modifications sont intactes.');
            } else {
                await enterAdmin();
                toast('Bienvenue ! Clique sur n’importe quel texte pour le modifier.');
            }
        } catch (err) {
            $('#login-error').textContent = friendly(err);
            $('#admin-pass').select();
        } finally {
            btn.disabled = !sb; btn.textContent = 'Se connecter';
        }
    });

    $('#login-cancel').addEventListener('click', () => {
        $('#dlg-login').close();
        if (!isAdmin && location.hash === '#admin') history.replaceState(null, '', location.pathname + location.search);
    });

    window.addEventListener('hashchange', route);
    window.addEventListener('beforeunload', (e) => { if (isDirty()) { e.preventDefault(); e.returnValue = ''; } });

    document.documentElement.classList.remove('no-js');
    const year = $('#year');
    if (year) year.textContent = new Date().getFullYear();
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch {}

    drawCracks();
    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(drawCracks, 200);
    });

    initNav();

    (async () => {
        try {
            const content = await Promise.race([loadContent(), new Promise((_, no) => setTimeout(() => no(new Error('délai')), 3000))]);
            apply(content);
            if (!Array.isArray(content?.cards)) renderCards(collect().cards);
            if (!Array.isArray(content?.contacts)) renderContacts(collect().contacts);
        } catch (e) {
            renderCards(collect().cards);
            renderContacts(collect().contacts);
            if (sb) console.warn('Contenu Supabase indisponible :', e.message);
        }
        published = JSON.stringify(collect());
        document.documentElement.classList.remove('is-loading');
        initReveal();
        route();
    })();
})();