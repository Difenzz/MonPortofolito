// Recoloration du thème Nuit (orange → magenta → violet) vers une autre couleur.
// Sert pour l'icône d'onglet et pour le CV des thèmes « Noir ».
(() => {
    // Les trois couleurs du dégradé Nuit
    const NUIT = [[255, 138, 61], [194, 90, 214], [139, 92, 246]];
    // Position de chaque couleur sur le cercle des teintes (orange = 384° pour éviter le passage par 0°)
    const H_ORANGE = 384, H_MAGENTA = 290, H_VIOLET = 258;
    const T_MAGENTA = (H_ORANGE - H_MAGENTA) / (H_ORANGE - H_VIOLET);

    const hexToRgb = (hex) => { const n = parseInt(String(hex).replace('#', ''), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
    const mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

    // Palette cible : orange → acc-1, magenta → acc-2, violet → entre acc-2 et acc-3
    function target(p) {
        const a1 = hexToRgb(p.acc1), a2 = hexToRgb(p.acc2), a3 = hexToRgb(p.acc3);
        return [a1, a2, mix(a2, a3, 0.4)];
    }

    // Renvoie une fonction (r, g, b en 0..255) → [r, g, b]
    function mapper(palette) {
        const T = target(palette);
        return (r, g, b) => {
            const max = Math.max(r, g, b), min = Math.min(r, g, b);
            if (max < 18) return null;
            const s = (max - min) / max;
            if (s < 0.12) return null;
            const d = max - min;
            let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
            h *= 60;
            const hp = h < 180 ? h + 360 : h;
            if (hp < 232 || hp > 418) return null;
            const t = Math.min(1, Math.max(0, (H_ORANGE - hp) / (H_ORANGE - H_VIOLET)));
            let ref, tgt;
            if (t < T_MAGENTA) { const u = t / T_MAGENTA; ref = mix(NUIT[0], NUIT[1], u); tgt = mix(T[0], T[1], u); }
            else { const u = (t - T_MAGENTA) / (1 - T_MAGENTA); ref = mix(NUIT[1], NUIT[2], u); tgt = mix(T[1], T[2], u); }
            const k = max / Math.max(ref[0], ref[1], ref[2]);
            const w = smooth(0.12, 0.32, s) * smooth(232, 250, hp) * (1 - smooth(400, 418, hp));
            return [
                Math.round(Math.min(255, r + (tgt[0] * k - r) * w)),
                Math.round(Math.min(255, g + (tgt[1] * k - g) * w)),
                Math.round(Math.min(255, b + (tgt[2] * k - b) * w))
            ];
        };
    }

    // Recolore des pixels (RGB ou RGBA) sur place
    function recolorPixels(data, channels, palette) {
        const map = mapper(palette);
        let lastKey = -1, last = null;
        for (let i = 0; i < data.length; i += channels) {
            const r = data[i], g = data[i + 1], b = data[i + 2];
            const key = (r << 16) | (g << 8) | b;
            if (key !== lastKey) { lastKey = key; last = map(r, g, b); }
            if (last) { data[i] = last[0]; data[i + 1] = last[1]; data[i + 2] = last[2]; }
        }
        return data;
    }

    // Charge une image (même origine) et renvoie un PNG recoloré en data: URL
    function recolorImageUrl(src, palette) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                try {
                    const c = document.createElement('canvas');
                    c.width = img.naturalWidth; c.height = img.naturalHeight;
                    const ctx = c.getContext('2d');
                    ctx.drawImage(img, 0, 0);
                    const px = ctx.getImageData(0, 0, c.width, c.height);
                    recolorPixels(px.data, 4, palette);
                    ctx.putImageData(px, 0, 0);
                    resolve(c.toDataURL('image/png'));
                } catch (e) { reject(e); }
            };
            img.onerror = () => reject(new Error('Image introuvable : ' + src));
            img.src = src;
        });
    }

    async function pipe(bytes, stream) {
        const out = new Blob([bytes]).stream().pipeThrough(stream);
        return new Uint8Array(await new Response(out).arrayBuffer());
    }
    const inflate = (b) => pipe(b, new DecompressionStream('deflate'));
    const deflate = (b) => pipe(b, new CompressionStream('deflate'));

    // Recolore un PDF du thème Nuit (textes, traits, dégradés et image de fond). Nécessite pdf-lib.
    async function recolorPdf(bytes, palette, PDFLib) {
        const { PDFDocument, PDFName, PDFRawStream, PDFDict, PDFArray, PDFNumber } = PDFLib;
        const map = mapper(palette);
        const doc = await PDFDocument.load(bytes, { updateMetadata: false });
        const ctx = doc.context;
        const N = (s) => PDFName.of(s);
        const fmt = (v) => { const s = (v / 255).toFixed(4).replace(/0+$/, '').replace(/\.$/, ''); return s === '' ? '0' : s; };

        const recolorArray = (arr) => {
            if (!(arr instanceof PDFArray) || arr.size() !== 3) return;
            const v = [0, 1, 2].map(i => arr.get(i));
            if (!v.every(x => x instanceof PDFNumber)) return;
            const m = map(...v.map(x => x.asNumber() * 255));
            if (m) m.forEach((c, i) => arr.set(i, PDFNumber.of(+fmt(c))));
        };
        const seen = new Set();
        const walk = (obj) => {
            if (!obj || seen.has(obj)) return;
            seen.add(obj);
            if (obj instanceof PDFDict) {
                for (const [k, v] of obj.entries()) {
                    const key = k.asString();
                    if (key === '/C0' || key === '/C1' || key === '/Background') recolorArray(v);
                    else walk(v);
                }
            } else if (obj instanceof PDFArray) {
                for (let i = 0; i < obj.size(); i++) walk(obj.get(i));
            }
        };

        const tasks = [];
        for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
            if (!(obj instanceof PDFRawStream)) { walk(obj); continue; }
            walk(obj.dict);
            const type = obj.dict.get(N('Type')), sub = obj.dict.get(N('Subtype'));
            const filter = obj.dict.get(N('Filter'));
            const flate = filter === N('FlateDecode');
            if (filter && !flate) continue;
            if (obj.dict.get(N('DecodeParms'))) continue;
            const isImage = sub === N('Image');
            const isRgbImage = isImage && obj.dict.get(N('ColorSpace')) === N('DeviceRGB') && (obj.dict.get(N('BitsPerComponent'))?.asNumber?.() ?? 8) === 8;
            const isContent = !isImage && (sub === N('Form') || (!type && !sub && !obj.dict.get(N('Length1')) && !obj.dict.get(N('N'))));
            if (!isRgbImage && !isContent) continue;
            tasks.push((async () => {
                const raw = flate ? await inflate(obj.contents) : obj.contents;
                let out;
                if (isRgbImage) {
                    out = recolorPixels(raw, 3, palette);
                } else {
                    const text = new TextDecoder('latin1').decode(raw);
                    if (!/ (rg|RG|sc|scn|SC|SCN)\b/.test(text)) return;
                    const changed = text.replace(/(^|[\s\]])(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(rg|RG|sc|SC|scn|SCN)(?=[\s/]|$)/g, (all, pre, r, g, b, op) => {
                        const m = map(+r * 255, +g * 255, +b * 255);
                        return m ? `${pre}${fmt(m[0])} ${fmt(m[1])} ${fmt(m[2])} ${op}` : all;
                    });
                    if (changed === text) return;
                    out = Uint8Array.from(changed, ch => ch.charCodeAt(0));
                }
                const dict = obj.dict.clone(ctx);
                dict.set(N('Filter'), N('FlateDecode'));
                dict.delete(N('DecodeParms'));
                const packed = await deflate(out);
                dict.set(N('Length'), PDFNumber.of(packed.length));
                ctx.assign(ref, PDFRawStream.of(dict, packed));
            })());
        }
        await Promise.all(tasks);
        return doc.save({ useObjectStreams: false });
    }

    window.Recolor = { mapper, recolorPixels, recolorImageUrl, recolorPdf };
})();
