const SUPABASE_URL = "https://boblqhzeyfubbblijysg.supabase.co";
const SUPABASE_KEY = "sb_publishable_Ro4UbMuIoOLIBzzyeDTv2A_15Yk51Sk";
const ADMIN_EMAIL = "enzo.perdu@outlook.fr";

(() => {
    const showPage = () => document.documentElement.classList.remove('is-loading');
    window.addEventListener('error', showPage);
    window.addEventListener('unhandledrejection', showPage);
    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

    const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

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
                    <stop offset="0" stop-color="${cssVar('--crack-1')}"/>
                    <stop offset=".5" stop-color="${cssVar('--crack-2')}"/>
                    <stop offset="1" stop-color="${cssVar('--crack-3')}"/>
                </linearGradient>
                <filter id="crack-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>
            </defs>
            ${cssVar('--crack-glow') === '1' ? `<g class="glow" fill="none" stroke="url(#crack-gold)" stroke-linecap="round" stroke-linejoin="round" filter="url(#crack-glow)">
                ${paths.map(p => `<path d="${p.d}" stroke-width="${(p.width * 4).toFixed(2)}"/>`).join('')}
            </g>` : ''}
            <g fill="none" stroke="url(#crack-gold)" stroke-linecap="round" stroke-linejoin="round" opacity="${cssVar('--crack-opacity') || 0.38}">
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
        document.documentElement.classList.add('anim');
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


    const CONTENT_ID = 'portfolio';
    const BUCKET = 'site-images';
    const keyOk = /^sb_publishable_/.test(SUPABASE_KEY) || /^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(SUPABASE_KEY);
    const sb = (window.supabase && keyOk) ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

    let pending = {};
    let published = '';
    let isAdmin = false;
    let preview = false;
    let reloginKeepsDraft = false;
    const templates = {};
    const previewTheme = new URLSearchParams(location.search).get('theme');
    const previewAccent = (() => { const c = '#' + (new URLSearchParams(location.search).get('couleur') || '').replace(/^#/, ''); return /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : null; })();

    const editing = () => document.body.classList.contains('editing');
    const isPending = (u) => /^pending:[\w-]+$/.test(u || '');
    const safeHref = (h) => /^(https?:\/\/|mailto:|tel:|#|\/)/i.test(String(h || '').trim()) || isPending(h) || /^[\w\-./{}]+\.(pdf|webp|jpe?g|png)$/i.test(h || '');
    const safeImg = (u) => /^https:\/\/[^\s"'<>]+$/i.test(u) || /^[\w\-./]+\.(webp|jpe?g|png|gif|avif|svg)$/i.test(u) || isPending(u);
    const fileUrl = (u) => isPending(u) ? (pending[u]?.url || '#') : u;
    const isMulti = (el) => el.hasAttribute('data-multiline');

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
                if (safeHref(href) && !isPending(href)) { const a = doc.createElement('a'); a.setAttribute('href', href.trim()); a.append(...kids); out.push(a); }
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

    const lists = () => $$('[data-list]');
    const itemsOf = (list) => [...list.children].filter(c => c.hasAttribute('data-item'));
    const fieldsOf = (item) => [...(item.matches('[data-field]') ? [item] : []), ...$$('[data-field]', item)];

    const CV_PATH = 'cv-enzo-perdu-{theme}.pdf';
    // CV présents sur le site, thème par thème (un CV manquant ne bloque que son thème)
    const cvFound = { kintsugi: true, nuit: true, rouge: true };
    const isCv = (el) => cvFound[assetTheme()] !== false && (el.hasAttribute('data-cv') || (el.classList.contains('doc') && /curriculum|(^|[^a-z])cv([^a-z]|$)/i.test(el.textContent)));

    // Renvoie la liste des CV manquants (vide si tout va bien)
    async function checkCvFiles() {
        // Page ouverte depuis un dossier (file://) : le navigateur interdit la vérification, on suppose les CV présents
        if (location.protocol === 'file:') return [];
        const names = Object.keys(cvFound);
        const ok = await Promise.all(names.map(t =>
            fetch(CV_PATH.replace('{theme}', t), { method: 'HEAD', cache: 'no-store' }).then(r => r.ok).catch(() => null)));
        // null = vérification impossible (réseau) : on garde le CV du thème
        names.forEach((t, i) => { cvFound[t] = ok[i] !== false; });
        $$('[data-edit-href], [data-list] [data-href]').forEach(el => setHref(el, getHref(el)));
        return names.filter(t => !cvFound[t]);
    }
    let cvCheck = null;

    function setHref(el, href) {
        el.dataset.hrefValue = href;
        const target = isCv(el) ? cvHref() : href;
        el.setAttribute('href', fileUrl(target).replace(/\{theme\}/g, assetTheme()));
        if (/^https?:/i.test(target) || isPending(target) || /\.(pdf|webp|jpe?g|png)$/i.test(target)) { el.target = '_blank'; el.rel = 'noopener'; }
        else { el.removeAttribute('target'); el.removeAttribute('rel'); }
    }
    const getHref = (el) => el.dataset.hrefValue ?? el.getAttribute('href') ?? '';

    function coverSVG(title, tag) {
        const text = String(title || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim() || 'Projet';
        const label = String(tag || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim().toUpperCase();
        let seed = [...text].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) || 7;
        const R = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
        const uid = 'kc' + seed.toString(36) + Math.floor(R() * 1e6).toString(36);
        const xml = (t) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
        const cracks = [];
        const crack = (x, y, a, steps, len, w, depth) => {
            const pts = [[x, y]];
            for (let i = 0; i < steps; i++) {
                a += (R() - 0.5) * 0.9;
                const l = len * (0.6 + R() * 0.8);
                x += Math.cos(a) * l; y += Math.sin(a) * l;
                pts.push([x, y]);
                if (depth < 2 && R() < 0.25) crack(x, y, a + (R() < 0.5 ? -1 : 1) * (0.6 + R() * 0.7), Math.max(2, steps / 2 | 0), len * 0.7, w * 0.55, depth + 1);
            }
            cracks.push({ d: 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L'), w });
        };
        crack(640 + R() * 300, -10, 1.3 + R() * 0.5, 11, 60, 5, 0);
        crack(1290, 250 + R() * 400, Math.PI + (R() - 0.5) * 0.6, 9, 58, 4.2, 0);
        crack(-10, 620 + R() * 150, -0.15 - R() * 0.3, 9, 60, 3.8, 0);
        let hair = '';
        for (let i = 0; i < 50; i++) {
            let x = R() * 1280, y = R() * 800, a = R() * Math.PI * 2, d = `M${x.toFixed(0)} ${y.toFixed(0)}`;
            for (let k = 0; k < 4; k++) { a += (R() - 0.5) * 1.4; x += Math.cos(a) * (14 + R() * 30); y += Math.sin(a) * (14 + R() * 30); d += ` L${x.toFixed(0)} ${y.toFixed(0)}`; }
            hair += `<path d="${d}"/>`;
        }
        const px = 1020 + R() * 150, py = 110 + R() * 520, pr = 24;
        const patch = Array.from({ length: 7 }, (_, i) => { const a = i / 7 * Math.PI * 2 + R() * 0.5, r = pr * (0.55 + R() * 0.6); return `${(px + Math.cos(a) * r).toFixed(1)},${(py + Math.sin(a) * r * 0.8).toFixed(1)}`; }).join(' ');
        const words = text.split(/\s+/);
        let l1 = text, l2 = '';
        if (text.length > 13 && words.length > 1) {
            let best = 1, diff = Infinity;
            for (let i = 1; i < words.length; i++) { const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length); if (d < diff) { diff = d; best = i; } }
            l1 = words.slice(0, best).join(' '); l2 = words.slice(best).join(' ');
        }
        const longest = Math.max(l1.length, l2.length);
        const size = Math.round(Math.max(56, Math.min(128, 1500 / Math.max(longest, 6))));
        const ty = l2 ? 400 - size * 0.2 : 440;
        const layer = (stroke, extra, wf) => cracks.map(c => `<path d="${c.d}" stroke-width="${wf(c.w).toFixed(2)}"${extra}/>`).join('');
        const v = (n) => cssVar(n);
        return `<svg viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${xml(text)}">
            <defs>
                <radialGradient id="${uid}g" cx=".4" cy=".3" r="1"><stop offset="0" stop-color="${v('--cover-bg-1')}"/><stop offset=".55" stop-color="${v('--cover-bg-2')}"/><stop offset="1" stop-color="${v('--cover-bg-3')}"/></radialGradient>
                <linearGradient id="${uid}o" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1280" y2="800"><stop offset="0" stop-color="${v('--metal-1')}"/><stop offset=".2" stop-color="${v('--metal-2')}"/><stop offset=".38" stop-color="${v('--metal-3')}"/><stop offset=".55" stop-color="${v('--metal-4')}"/><stop offset=".75" stop-color="${v('--metal-5')}"/><stop offset="1" stop-color="${v('--metal-6')}"/></linearGradient>
                <filter id="${uid}n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".01" numOctaves="4" seed="${seed % 97}"/><feColorMatrix values="0 0 0 0 .6 0 0 0 0 .5 0 0 0 0 .3 0 0 0 ${v('--cover-noise') || 0.14} 0"/></filter>
                <filter id="${uid}b"><feGaussianBlur stdDeviation="3"/></filter>
            </defs>
            <rect width="1280" height="800" fill="url(#${uid}g)"/>
            <rect width="1280" height="800" filter="url(#${uid}n)"/>
            <g fill="none" stroke="${v('--cover-hair')}" stroke-width=".8">${hair}</g>
            <g fill="none" stroke-linecap="round" stroke-linejoin="round">
                <g stroke="${v('--cover-shadow')}" transform="translate(1.2 2)">${layer(0, '', w => w + 3)}</g>
                <g stroke="${v('--metal-glow')}" opacity="${v('--cover-glow') || 0.3}" filter="url(#${uid}b)">${layer(0, '', w => w + 5)}</g>
                <g stroke="url(#${uid}o)">${layer(0, '', w => w)}</g>
                <g stroke="${v('--metal-shine')}" opacity=".75" transform="translate(-.5 -.7)">${layer(0, '', w => Math.max(0.5, w * 0.28))}</g>
            </g>
            <polygon points="${patch}" fill="${v('--cover-shadow')}" transform="translate(1.5 2.5)"/>
            <polygon points="${patch}" fill="url(#${uid}o)" stroke="${v('--patch-stroke')}"/>
            ${label ? `<line x1="96" y1="${ty - size - 34}" x2="136" y2="${ty - size - 34}" stroke="${v('--cover-accent')}" stroke-width="1.5"/><text x="152" y="${ty - size - 28}" font-family="Jost, sans-serif" font-size="18" letter-spacing="5" fill="${v('--cover-accent')}">${xml(label)}</text>` : ''}
            <text x="90" y="${ty}" font-family="'Cormorant Garamond', Georgia, serif" font-size="${size}" font-weight="300" fill="${v('--cover-ink')}" stroke="${v('--cover-halo')}" stroke-width="10" paint-order="stroke">${l2 ? xml(l1) : `<tspan font-style="italic" font-weight="400" fill="${v('--cover-accent')}">${xml(l1)}</tspan>`}</text>
            ${l2 ? `<text x="90" y="${ty + size * 0.95}" font-family="'Cormorant Garamond', Georgia, serif" font-size="${size}" font-style="italic" font-weight="400" fill="${v('--cover-accent')}" stroke="${v('--cover-halo')}" stroke-width="10" paint-order="stroke">${xml(l2)}</text>` : ''}
        </svg>`;
    }

    function generatedCover(entry) {
        const fig = document.createElement('figure');
        fig.className = 'card-media generated';
        fig.innerHTML = coverSVG(entry.title, entry.tag || entry.label);
        return fig;
    }

    const THEMES = ['kintsugi', 'nuit', 'rouge', 'perso'];
    const ACCENT_THEMES = ['rouge', 'perso'];
    const THEME_COLORS = { kintsugi: '#faf7f0', nuit: '#0b0a0d', rouge: '#0a0909', perso: '#0a0909' };
    const DEFAULT_ACCENT = '#00c2ff';
    const isHex = (c) => /^#[0-9a-f]{6}$/i.test(c || '');
    let theme = 'kintsugi';
    let accent = DEFAULT_ACCENT;
    // Les thèmes « Noir » réutilisent le CV et l'icône iOS du thème Nuit
    // Fichiers propres à chaque thème (CV, icônes). « perso » part du thème Nuit recoloré.
    const assetTheme = () => theme === 'perso' ? 'nuit' : theme;
    // CV recoloré pour la couleur au choix : { color, url } (créé à la publication, stocké dans Supabase)
    let cvPerso = null;
    const cvHref = () => theme === 'perso' && cvPerso && cvPerso.color === accent ? cvPerso.url : CV_PATH;

    // Une couleur choisie → 4 nuances (claire, normale, sombre, très claire) pour les dégradés
    function accentPalette(hex) {
        const n = parseInt(hex.slice(1), 16);
        let r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        let h = 0, s = 0, l = (max + min) / 2;
        if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
            h *= 60;
        }
        s *= 100; l *= 100;
        const L = Math.min(68, Math.max(48, l));          // assez lumineux pour rester lisible sur le noir
        const toRgb = (hh, ss, ll) => {
            ss /= 100; ll /= 100;
            const k = (m) => (m + hh / 30) % 12, a = ss * Math.min(ll, 1 - ll);
            const f = (m) => Math.round(255 * (ll - a * Math.max(-1, Math.min(k(m) - 3, 9 - k(m), 1))));
            return [f(0), f(8), f(4)];
        };
        const shade = (dl, ds = 0) => '#' + toRgb(h, Math.min(100, s + ds), Math.min(94, Math.max(14, L + dl)))
            .map(c => c.toString(16).padStart(2, '0')).join('');
        const rgb = toRgb(h, s, L);
        const lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
        return {
            '--acc-1': shade(12, 5), '--acc-2': shade(0), '--acc-3': shade(-24, 5), '--acc-hi': shade(32),
            '--acc-rgb': rgb.join(', '), '--acc-text': lum > 0.6 ? '#0a0909' : '#ffffff'
        };
    }
    const ROUGE = { acc1: '#ff5a5a', acc2: '#e11d2e', acc3: '#8b0a16' };
    const recolorPalette = () => theme === 'rouge' ? ROUGE
        : (p => ({ acc1: p['--acc-1'], acc2: p['--acc-2'], acc3: p['--acc-3'] }))(accentPalette(accent));

    // Icônes de la couleur au choix : les icônes Nuit recolorées dans le navigateur
    let iconToken = 0;
    async function persoIcons() {
        const token = ++iconToken;
        if (!window.Recolor) return;
        try {
            const pal = recolorPalette();
            const [small, big] = await Promise.all([
                Recolor.recolorImageUrl('favicon-32-nuit.png', pal),
                Recolor.recolorImageUrl('apple-touch-icon-nuit.png', pal)
            ]);
            if (token !== iconToken || theme !== 'perso') return;
            $$('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach(l => {
                l.setAttribute('href', l.rel === 'apple-touch-icon' ? big : small);
                if (l.rel !== 'apple-touch-icon') l.setAttribute('type', 'image/png');
            });
        } catch (e) { console.warn('Icône personnalisée impossible :', e.message); }
    }

    function applyTheme(name, rerender = true) {
        const root = document.documentElement;
        theme = THEMES.includes(name) ? name : 'kintsugi';
        if (theme === 'kintsugi') delete root.dataset.theme;
        else root.dataset.theme = theme;
        root.toggleAttribute('data-accent', ACCENT_THEMES.includes(theme));
        const palette = accentPalette(accent);
        Object.keys(palette).forEach(k => theme === 'perso' ? root.style.setProperty(k, palette[k]) : root.style.removeProperty(k));
        $('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
        $$('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach(l => {
            if (!l.dataset.base) { l.dataset.base = l.getAttribute('href'); l.dataset.type = l.getAttribute('type') || ''; }
            l.setAttribute('href', theme === 'kintsugi' ? l.dataset.base : l.dataset.base.replace(/(\.\w+)$/, `-${assetTheme()}$1`));
            if (l.dataset.type) l.setAttribute('type', l.dataset.type); else l.removeAttribute('type');
        });
        if (theme === 'perso') persoIcons(); else iconToken++;
        const sel = $('#theme-select');
        if (sel) sel.value = theme;
        const pick = $('#accent-pick');
        if (pick) pick.hidden = theme !== 'perso';
        const input = $('#accent-input');
        if (input && input.value.toLowerCase() !== accent) input.value = accent;
        drawCracks();
        $$('[data-edit-href], [data-list] [data-href]').forEach(el => setHref(el, getHref(el)));
        if (rerender) $$('[data-cover]').forEach(list => renderList(list, collect().lists[list.dataset.list]));
    }

    function collect() {
        const texts = {}, links = {}, data = {};
        $$('[data-edit]').forEach(el => { texts[el.dataset.edit] = sanitize(el.innerHTML, isMulti(el)); });
        $$('[data-edit-href]').forEach(el => { links[el.dataset.editHref] = getHref(el); });
        lists().forEach(list => {
            data[list.dataset.list] = itemsOf(list).map(item => {
                const o = {};
                fieldsOf(item).forEach(f => {
                    o[f.dataset.field] = sanitize(f.innerHTML, isMulti(f));
                    if (f.hasAttribute('data-href')) o[f.dataset.field + 'Href'] = getHref(f);
                });
                if (list.hasAttribute('data-images')) o.image = item.dataset.image || '';
                return o;
            });
        });
        const hidden = $$('main > section[id][data-hidden]').map(sec => sec.id);
        return { texts, links, lists: data, hidden, theme, accent, cvPerso };
    }

    function renderList(list, entries) {
        const name = list.dataset.list;
        itemsOf(list).forEach(i => i.remove());
        entries.forEach(entry => {
            const item = templates[name].cloneNode(true);
            item.setAttribute('data-item', '');
            item.classList.add('reveal', 'visible');
            fieldsOf(item).forEach(f => {
                const key = f.dataset.field;
                if (typeof entry[key] === 'string') f.innerHTML = sanitize(entry[key], isMulti(f));
                if (f.hasAttribute('data-href')) {
                    const h = entry[key + 'Href'];
                    setHref(f, typeof h === 'string' && safeHref(h) ? h : '#');
                }
            });
            if (list.hasAttribute('data-images')) {
                const image = typeof entry.image === 'string' && safeImg(entry.image) ? entry.image : '';
                item.dataset.image = image;
                const cover = list.hasAttribute('data-cover');
                const builtIn = !/^https?:/i.test(image) && !isPending(image) && theme !== 'kintsugi';
                if (builtIn && cover) {
                    const g = generatedCover(entry);
                    g.dataset.broken = '';
                    item.prepend(g);
                } else if (image) {
                    const fig = document.createElement('figure');
                    fig.className = 'card-media';
                    const img = document.createElement('img');
                    img.loading = 'lazy';
                    img.alt = entry.title ? sanitize(entry.title).replace(/<[^>]+>/g, '') : '';
                    img.src = fileUrl(image).replace(/^images\//, '');
                    img.addEventListener('error', () => {
                        if (cover) { const g = generatedCover(entry); g.dataset.broken = ''; fig.replaceWith(g); if (editing()) addMediaTools(list, item); }
                        else if (!editing()) fig.remove();
                    }, { once: true });
                    fig.appendChild(img);
                    item.prepend(fig);
                } else if (cover) {
                    item.prepend(generatedCover(entry));
                }
            }
            list.appendChild(item);
        });
        if (name === 'sections') updateCustomNav();
    }

    function updateCustomNav() {
        const nav = $('#nav-links');
        $$('.nav-custom', nav).forEach(a => a.remove());
        itemsOf($('[data-list="sections"]')).forEach((sec, i) => {
            const title = ($('[data-field="title"]', sec)?.textContent || $('[data-field="label"]', sec)?.textContent || 'Section').trim().slice(0, 40);
            sec.id = 'section-' + (i + 1);
            const a = document.createElement('a');
            a.className = 'nav-custom';
            a.href = '#' + sec.id;
            a.textContent = title;
            nav.insertBefore(a, $('a[href="#contact"]', nav));
        });
    }

    function applyHidden(ids) {
        const set = new Set(Array.isArray(ids) ? ids : []);
        $$('main > section[id]:not([data-item])').forEach(sec => {
            sec.toggleAttribute('data-hidden', set.has(sec.id));
            $$(`#nav-links a[href="#${sec.id}"]`).forEach(a => a.toggleAttribute('data-hidden', set.has(sec.id)));
        });
    }

    function apply(content) {
        if (!content || typeof content !== 'object') return;
        $$('[data-edit]').forEach(el => {
            const v = content.texts?.[el.dataset.edit];
            if (typeof v === 'string') el.innerHTML = sanitize(v, isMulti(el));
        });
        $$('[data-edit-href]').forEach(el => {
            const v = content.links?.[el.dataset.editHref];
            if (typeof v === 'string' && safeHref(v)) setHref(el, v);
        });
        lists().forEach(list => {
            const entries = content.lists?.[list.dataset.list];
            if (Array.isArray(entries)) renderList(list, entries);
        });
        applyHidden(content.hidden);
        accent = previewAccent || (isHex(content.accent) ? content.accent.toLowerCase() : DEFAULT_ACCENT);
        const cp = content.cvPerso;
        cvPerso = cp && isHex(cp.color) && /^https:\/\/[^\s"'<>]+\.pdf$/i.test(cp.url || '') ? { color: cp.color.toLowerCase(), url: cp.url } : null;
        if (typeof content.theme === 'string') applyTheme(previewTheme || content.theme);
    }

    async function loadContent() {
        if (!sb) return null;
        const { data, error } = await sb.from('site_content').select('content').eq('id', CONTENT_ID).maybeSingle();
        if (error) throw error;
        return data?.content || null;
    }

    function setEditing(on) {
        document.body.classList.toggle('editing', on);
        $$('.href-chip, .item-tools, .media-tools, .card-media.placeholder, .add-item, .section-toggle').forEach(x => x.remove());
        $$('[data-edit], [data-list] [data-field]').forEach(el => {
            if (on) { el.contentEditable = 'true'; el.spellcheck = true; }
            else el.removeAttribute('contenteditable');
        });
        if (!on) { hideFormatBar(); return; }

        $$('[data-edit-href], [data-list] [data-href]').forEach(addHrefChip);

        $$('main > section[id]:not([data-item]):not(#accueil)').forEach(sec => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'section-toggle';
            b.textContent = sec.hasAttribute('data-hidden') ? '👁 Afficher la section' : 'Masquer la section';
            b.addEventListener('click', () => {
                const hidden = collect().hidden;
                const i = hidden.indexOf(sec.id);
                if (i >= 0) hidden.splice(i, 1); else hidden.push(sec.id);
                applyHidden(hidden);
                setEditing(true);
                changed();
            });
            sec.prepend(b);
        });

        lists().forEach(list => {
            const items = itemsOf(list);
            const row = getComputedStyle(list).display.includes('grid') || list.classList.contains('chips') || list.classList.contains('docs');
            const onlyDel = list.dataset.tools === 'del';
            items.forEach((item, i) => {
                const tools = document.createElement('div');
                tools.className = 'item-tools';
                tools.innerHTML = (onlyDel ? '' : `
                    <button type="button" data-act="prev" title="Déplacer avant" ${i === 0 ? 'disabled' : ''}>${row ? '←' : '↑'}</button>
                    <button type="button" data-act="next" title="Déplacer après" ${i === items.length - 1 ? 'disabled' : ''}>${row ? '→' : '↓'}</button>`)
                    + `<button type="button" data-act="del" class="del" title="Supprimer">✕</button>`;
                tools.addEventListener('click', (e) => {
                    e.preventDefault(); e.stopPropagation();
                    const act = e.target.closest('button')?.dataset.act;
                    if (act) itemAction(list, act, i);
                });
                if (item.matches('[data-field]')) item.after(tools); else item.appendChild(tools);

                if (list.hasAttribute('data-images')) {
                    addMediaTools(list, item);
                    item.onclick = (e) => {
                        const act = e.target.closest('[data-img]')?.dataset.img;
                        if (act === 'pick') pickFile('image', (id) => setItemImage(list, i, id));
                        if (act === 'remove') setItemImage(list, i, '');
                    };
                }
            });

            const add = document.createElement('button');
            add.type = 'button';
            add.className = 'btn add-item';
            add.textContent = list.dataset.add || '+ Ajouter';
            add.addEventListener('click', () => addItem(list));
            list.after(add);
        });
    }

    function addMediaTools(list, item) {
        $$('.media-tools, .card-media.placeholder', item).forEach(x => x.remove());
        const media = $('.card-media', item);
        if (media) {
            const mt = document.createElement('div');
            mt.className = 'media-tools';
            mt.innerHTML = media.classList.contains('generated') && !media.hasAttribute('data-broken')
                ? `<button type="button" data-img="pick">+ Ajouter ta propre image</button>`
                : `<button type="button" data-img="pick">Changer l’image</button><button type="button" data-img="remove" class="del">Retirer</button>`;
            media.appendChild(mt);
        } else {
            const ph = document.createElement('button');
            ph.type = 'button';
            ph.className = 'card-media placeholder';
            ph.dataset.img = 'pick';
            ph.innerHTML = '<span>+ Ajouter une image</span>';
            item.prepend(ph);
        }
    }

    function addHrefChip(el) {
        const wrap = document.createElement('span');
        wrap.className = 'href-chip';
        const linkBtn = document.createElement('button');
        linkBtn.type = 'button';
        const show = () => {
            const h = getHref(el) || '#';
            linkBtn.textContent = isCv(el) ? '🔗 CV selon le thème (automatique)' : '🔗 ' + (isPending(h) ? (pending[h]?.name || 'fichier') : h);
            linkBtn.title = isCv(el) ? 'Ce lien ouvre toujours le CV du thème actif (cv-enzo-perdu-kintsugi.pdf, -nuit.pdf ou -rouge.pdf ; pour la couleur au choix, un CV recoloré est créé à la publication)' : 'Modifier le lien';
        };
        show();
        linkBtn.addEventListener('click', (e) => {
            e.preventDefault(); e.stopPropagation();
            const v = prompt('Adresse du lien (https://…, mailto:…, tel:…, #section)\nAstuce : {theme} est remplacé par le thème actif, ex. cv-enzo-perdu-{theme}.pdf', isPending(getHref(el)) ? '' : getHref(el));
            if (v === null) return;
            if (!safeHref(v) || isPending(v)) { toast('Adresse invalide : elle doit commencer par https://, mailto:, tel:, # ou /', true); return; }
            setHref(el, v.trim());
            show();
            changed();
        });
        wrap.appendChild(linkBtn);
        if (el.hasAttribute('data-file')) {
            const fileBtn = document.createElement('button');
            fileBtn.type = 'button';
            fileBtn.textContent = '📄 Fichier';
            fileBtn.title = 'Importer un fichier (PDF ou image)';
            fileBtn.addEventListener('click', (e) => {
                e.preventDefault(); e.stopPropagation();
                pickFile('file', (id) => { setHref(el, id); show(); changed(); });
            });
            wrap.appendChild(fileBtn);
        }
        el.after(wrap);
    }

    function itemAction(list, act, i) {
        const name = list.dataset.list;
        const entries = collect().lists[name];
        if (act === 'prev' && i > 0) [entries[i - 1], entries[i]] = [entries[i], entries[i - 1]];
        if (act === 'next' && i < entries.length - 1) [entries[i + 1], entries[i]] = [entries[i], entries[i + 1]];
        if (act === 'del') {
            if (!confirm('Supprimer cet élément ?')) return;
            entries.splice(i, 1);
        }
        renderList(list, entries);
        setEditing(true);
        changed();
    }

    function addItem(list) {
        const name = list.dataset.list;
        const entries = collect().lists[name];
        const fresh = {};
        fieldsOf(templates[name]).forEach(f => {
            fresh[f.dataset.field] = sanitize(f.innerHTML, isMulti(f));
            if (f.hasAttribute('data-href')) fresh[f.dataset.field + 'Href'] = f.getAttribute('href') || '#';
        });
        if (list.hasAttribute('data-images')) fresh.image = '';
        entries.push(fresh);
        renderList(list, entries);
        setEditing(true);
        changed();
        const last = itemsOf(list).pop();
        last.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const first = $('[data-field="title"]', last) || fieldsOf(last)[0];
        if (first) { first.focus(); document.getSelection().selectAllChildren(first); }
    }

    function setItemImage(list, i, value) {
        const entries = collect().lists[list.dataset.list];
        if (!entries[i]) return;
        entries[i].image = value;
        renderList(list, entries);
        setEditing(true);
        changed();
    }

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.hidden = true;
    document.body.appendChild(fileInput);
    let onPicked = null, pickKind = 'image';

    function pickFile(kind, cb) {
        pickKind = kind;
        onPicked = cb;
        fileInput.accept = kind === 'image' ? 'image/*' : '.pdf,application/pdf,image/*';
        fileInput.value = '';
        fileInput.click();
    }

    fileInput.addEventListener('change', async () => {
        const file = fileInput.files[0];
        if (!file || !onPicked) return;
        try {
            let entry;
            const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
            const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name) || String.fromCharCode(...head) === '%PDF-';
            if (isPdf) {
                if (pickKind === 'image') throw new Error('Choisis une image (JPG, PNG, WebP…), pas un PDF.');
                if (file.size > 10 * 1024 * 1024) throw new Error('Fichier trop lourd (10 Mo maximum).');
                entry = { blob: new Blob([file], { type: 'application/pdf' }), ext: 'pdf', name: file.name, folder: 'docs' };
            } else if (file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(file.name)) {
                entry = { ...(await processImage(file)), name: file.name, folder: pickKind === 'image' ? 'images' : 'docs' };
            } else throw new Error('Formats acceptés : PDF ou image.');
            entry.url = URL.createObjectURL(entry.blob);
            const id = 'pending:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
            pending[id] = entry;
            onPicked(id);
        } catch (e) {
            toast(e.message, true);
        }
    });

    function processImage(file) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            const img = new Image();
            img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image illisible.')); };
            img.onload = () => {
                URL.revokeObjectURL(url);
                const scale = Math.min(1, 1600 / img.naturalWidth);
                const c = document.createElement('canvas');
                c.width = Math.round(img.naturalWidth * scale);
                c.height = Math.round(img.naturalHeight * scale);
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                const webp = c.toDataURL('image/webp', 0.86).startsWith('data:image/webp');
                c.toBlob((blob) => blob ? resolve({ blob, ext: webp ? 'webp' : 'jpg' }) : reject(new Error('Conversion impossible.')),
                    webp ? 'image/webp' : 'image/jpeg', webp ? 0.86 : 0.88);
            };
            img.src = url;
        });
    }

    const slugify = (s) => (String(s || '').replace(/<[^>]+>/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'fichier').slice(0, 40);

    async function uploadPending(content) {
        const urls = {};
        const upload = async (id, hint) => {
            if (urls[id]) return urls[id];
            const f = pending[id];
            if (!f) return '';
            const path = `${f.folder}/${slugify(hint || f.name.replace(/\.[^.]+$/, ''))}-${Date.now().toString(36)}.${f.ext}`;
            const { error } = await sb.storage.from(BUCKET).upload(path, f.blob, {
                contentType: f.ext === 'pdf' ? 'application/pdf' : (f.blob.type || 'image/webp'), cacheControl: '31536000', upsert: false
            });
            if (error) {
                const msg = error.message || String(error);
                const hint = /mime|type|not supported|not allowed|too large|exceed|size/i.test(msg)
                    ? ' — relance le fichier supabase/setup.sql à jour dans le SQL Editor (il autorise les PDF), puis réessaie.'
                    : /row-level|security|unauthor|permission/i.test(msg) ? ' — accès au stockage refusé : relance supabase/setup.sql à jour.' : '';
                throw Object.assign(new Error(`Envoi de « ${f.name} » refusé par Supabase : ${msg}${hint}`), { upload: true });
            }
            return (urls[id] = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
        };
        for (const [k, v] of Object.entries(content.links)) if (isPending(v)) content.links[k] = await upload(v, content.texts[k] || k);
        for (const entries of Object.values(content.lists)) {
            for (const e of entries) {
                for (const [k, v] of Object.entries(e)) if (isPending(v)) e[k] = await upload(v, e.title || e.name || e.label);
            }
        }
        return content;
    }

    async function cleanupFiles(content) {
        const used = new Set();
        const walk = (v) => { if (typeof v === 'string') used.add(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
        walk(content);
        for (const folder of ['images', 'docs', 'cards']) {
            const { data: files, error } = await sb.storage.from(BUCKET).list(folder, { limit: 1000 });
            if (error || !files) continue;
            const unused = files.filter(f => f.name && !f.name.startsWith('.')).map(f => `${folder}/${f.name}`)
                .filter(p => !used.has(sb.storage.from(BUCKET).getPublicUrl(p).data.publicUrl));
            if (unused.length) await sb.storage.from(BUCKET).remove(unused);
        }
    }

    const isLocal = location.protocol === 'file:';
    // Couleur au choix publiée mais CV pas encore créé dans cette couleur
    const cvNeedsUpdate = () => theme === 'perso' && !isLocal && !(cvPerso && cvPerso.color === accent);
    const isDirty = () => isAdmin && JSON.stringify(collect()) !== published;

    let changeTimer;
    function changed() {
        clearTimeout(changeTimer);
        changeTimer = setTimeout(updateAdminBar, 120);
    }

    function updateAdminBar() {
        if (!isAdmin) return;
        const dirty = isDirty();
        $('#btn-publish').disabled = !dirty && !cvNeedsUpdate();
        $('#btn-discard').hidden = !dirty;
        $('#btn-preview').textContent = preview ? 'Retour à l’édition' : 'Aperçu visiteur';
        $('#admin-status').innerHTML = preview
            ? 'Tu vois le site <b>comme un visiteur</b>' + (dirty ? ' (avec tes modifications)' : '')
            : cvNeedsUpdate() && !dirty ? '<b>CV à créer dans ta couleur</b> : clique sur Publier'
            : dirty ? '<b>Modifications non publiées</b>'
                    : 'Connecté · <b>tout est publié</b>';
        $('#admin-status').title = 'Clique sur n’importe quel texte de la page pour le modifier';
    }

    function loadPdfLib() {
        if (window.PDFLib) return Promise.resolve(window.PDFLib);
        return new Promise((resolve, reject) => {
            const sc = document.createElement('script');
            sc.src = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
            sc.onload = () => window.PDFLib ? resolve(window.PDFLib) : reject(new Error('pdf-lib indisponible'));
            sc.onerror = () => reject(new Error('pdf-lib injoignable'));
            document.head.appendChild(sc);
        });
    }

    // Crée (si besoin) le CV dans la couleur choisie et l'envoie dans le stockage Supabase
    async function ensurePersoCv(btn) {
        if (cvPerso && cvPerso.color === accent) return cvPerso;
        if (isLocal) {
            setTimeout(() => toast('Site ouvert depuis ton dossier : Chrome interdit de lire le CV, il n’a donc pas été recoloré. Publie depuis ton site en ligne (ton-site/#admin) pour créer le CV dans ta couleur.', true), 3800);
            return null;
        }
        if (!window.Recolor) {
            setTimeout(() => toast('recolor.js est introuvable sur ton site : mets-le en ligne à côté de index.html, puis republie pour créer le CV dans ta couleur.', true), 3800);
            return null;
        }
        try {
            btn.textContent = 'Création du CV…';
            const [PDFLib, res] = await Promise.all([loadPdfLib(), fetch(CV_PATH.replace('{theme}', 'nuit'), { cache: 'no-store' })]);
            if (!res.ok) throw new Error('cv-enzo-perdu-nuit.pdf introuvable');
            const bytes = await Recolor.recolorPdf(new Uint8Array(await res.arrayBuffer()), recolorPalette(), PDFLib);
            const path = `docs/cv-enzo-perdu-${accent.slice(1)}-${Date.now().toString(36)}.pdf`;
            const { error } = await sb.storage.from(BUCKET).upload(path, new Blob([bytes], { type: 'application/pdf' }), {
                contentType: 'application/pdf', cacheControl: '31536000', upsert: false
            });
            if (error) throw error;
            cvPerso = { color: accent, url: sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
            return cvPerso;
        } catch (e) {
            console.error('CV personnalisé :', e);
            setTimeout(() => toast('Le CV dans ta couleur n’a pas pu être créé (' + (e.message || e) + ') : « Mon CV » ouvre le CV Nuit en attendant.', true), 3800);
            return null;
        }
    }

    async function publish() {
        const btn = $('#btn-publish');
        btn.disabled = true; btn.textContent = 'Publication…';
        try {
            const content = await uploadPending(collect());
            content.cvPerso = theme === 'perso' ? await ensurePersoCv(btn) : null;
            btn.textContent = 'Publication…';
            const { error } = await sb.from('site_content')
                .upsert({ id: CONTENT_ID, content, updated_at: new Date().toISOString() });
            if (error) throw error;
            apply(content);
            pending = {};
            setEditing(!preview);
            published = JSON.stringify(collect());
            toast('Publié ! Le site est à jour.');
            cleanupFiles(content).catch(() => {});
        } catch (e) {
            console.error('Publication refusée par Supabase :', e);
            const { data: { session } } = await sb.auth.getSession().catch(() => ({ data: {} }));
            if (!session) {
                reloginKeepsDraft = true;
                openLogin('Session expirée, reconnecte-toi.');
            } else if (e.upload) {
                toast(e.message, true);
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
        if (/mime|not supported|payload too large|exceeded/i.test(m)) return 'Fichier refusé par le stockage : relance supabase/setup.sql à jour (PDF autorisés, 10 Mo max).';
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
        const missing = cvCheck ? await cvCheck : [];
        if (missing.length) {
            const files = missing.map(t => `cv-enzo-perdu-${t}.pdf`).join(', ');
            setTimeout(() => toast(`CV introuvable sur ton site : ${files}. Mets-le en ligne à côté de index.html. En attendant, « Mon CV » ouvre ton ancien lien dans ce thème.`, true), 1500);
        }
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
        pending = {};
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
        if (!editing()) return hideFormatBar();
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
            const url = prompt('Adresse du lien (https://…, mailto:…, #section)', 'https://');
            if (url && safeHref(url) && !isPending(url)) document.execCommand('createLink', false, url.trim());
            else if (url) toast('Adresse invalide.', true);
        }
        changed();
    });

    document.addEventListener('input', (e) => {
        if (!editableOf(e.target)) return;
        changed();
        if (e.target.closest('[data-list="sections"]')) updateCustomNav();
    });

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
        if (!editing()) return;
        if (e.target.closest('main a, .site-header a, .site-footer a:not(.admin-door)')) e.preventDefault();
    }, true);

    $('#theme-select').addEventListener('change', (e) => {
        applyTheme(e.target.value);
        setEditing(!preview);
        changed();
    });

    let accentFrame;
    $('#accent-input').addEventListener('input', (e) => {
        if (!isHex(e.target.value)) return;
        accent = e.target.value.toLowerCase();
        cancelAnimationFrame(accentFrame);
        accentFrame = requestAnimationFrame(() => {
            applyTheme('perso');
            setEditing(!preview);
            changed();
        });
    });

    $('#btn-publish').addEventListener('click', publish);
    $('#btn-discard').addEventListener('click', () => {
        if (!confirm('Annuler toutes les modifications non publiées ?')) return;
        apply(JSON.parse(published));
        pending = {};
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

    const year = $('#year');
    if (year) year.textContent = new Date().getFullYear();
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch {}

    lists().forEach(list => {
        const tpl = $('template', list);
        templates[list.dataset.list] = tpl.content.firstElementChild.cloneNode(true);
        tpl.remove();
    });

    drawCracks();
    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(drawCracks, 200);
    });

    initNav();

    (async () => {
        try {
            const defaults = collect();
            lists().forEach(list => renderList(list, defaults.lists[list.dataset.list]));
            applyHidden([]);
            if (previewAccent) accent = previewAccent;
            applyTheme(previewTheme || 'kintsugi');
            try {
                const content = await Promise.race([loadContent(), new Promise((_, no) => setTimeout(() => no(new Error('délai')), 3000))]);
                apply(content);
            } catch (e) {
                if (sb) console.warn('Contenu Supabase indisponible :', e.message);
            }
            published = JSON.stringify(collect());
        } finally {
            showPage();
        }
        cvCheck = checkCvFiles();
        initReveal();
        route();
    })();
})();
