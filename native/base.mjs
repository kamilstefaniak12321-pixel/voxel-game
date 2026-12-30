import { createRequire, registerHooks } from 'node:module';
import { readFile } from 'node:fs/promises';
import { resolveObjectURL } from 'node:buffer';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const root = fileURLToPath(new URL('../', import.meta.url));
const base = new URL('../', import.meta.url);
const require = createRequire(import.meta.url);
const builtinFetch = globalThis.fetch;
export const overlays = new Set();

function localPath(value) {
    const url = new URL(String(value).replace(/^\/(assets|src)\//, '$1/'), base);
    const file = fileURLToPath(url);
    const rel = path.relative(root, file);
    if (path.isAbsolute(rel) || rel.split(path.sep)[0] === '..') throw Error('Ścieżka poza katalogiem gry');
    return file;
}

async function assetFetch(resource, options) {
    const value = String(resource?.url ?? resource);
    if (/^(blob|data):/.test(value)) return builtinFetch(resource, options);
    const file = localPath(value);
    try {
        return new Response(await readFile(file, { signal: options?.signal }));
    } catch (error) {
        if (error.code === 'ENOENT') return new Response(null, {status:404});
        throw error;
    }
}

export function installBase({worker = false} = {}) {
    registerHooks({
        resolve(specifier, context, next) {
            if (specifier === 'three') return {shortCircuit:true, url:new URL('lib/three/three.module.js',base).href};
            return next(specifier, context);
        },
        load(url, context, next) {
            if (url.startsWith(base.href) && url.endsWith('.js') && !url.includes('/node_modules/')) {
                return next(url, {...context,format:'module'});
            }
            return next(url, context);
        }
    });
    globalThis.self = globalThis;
    globalThis.fetch = assetFetch;
    if (worker) return;
    const { CanvasElement, Image, ImageData, Path2D, createCanvas, loadImage } = require('@napi-rs/canvas');
    class AssetImage extends Image {
        get src() { return super.src; }
        set src(value) {
            if (typeof value !== 'string' || value.startsWith('data:')) super.src = value;
            else if (value.startsWith('blob:')) {
                resolveObjectURL(value).arrayBuffer().then(data => { super.src = Buffer.from(data); })
                    .catch(e => this.onerror?.(e));
            } else super.src = localPath(value);
        }
        addEventListener(name, fn) { this['on'+name] = fn; }
        removeEventListener(name, fn) { if (this['on'+name] === fn) this['on'+name] = null; }
    }
    function createElement(tag) {
        if (tag === 'img') return new AssetImage();
        if (tag === 'canvas') {
            const canvas = createCanvas(1,1);
            canvas.style = {};
            // Atlas już jest dostępny w pamięci CPU. Zbędna jest dodatkowa konwersja na PNG.
            canvas.toBlob = callback => callback(null);
            return canvas;
        }
        if (tag === 'div') return {style:{}, remove() {overlays.delete(this);}};
        throw Error('Nieobsługiwany element interfejsu: ' + tag);
    }
    async function createImageBitmap(source, ...args) {
        if (source instanceof Blob) source = await loadImage(Buffer.from(await source.arrayBuffer()));
        const [x,y,w,h,opts] = args.length >= 4 ? args : [0,0,source.width,source.height,args[0]];
        const bitmap = createCanvas(w,h);
        const ctx = bitmap.getContext('2d');
        if (opts?.imageOrientation === 'flipY') { ctx.translate(0,h); ctx.scale(1,-1); }
        ctx.drawImage(source,x,y,w,h,0,0,w,h);
        bitmap.isNativeBitmap = true;
        bitmap.close = () => {};
        return bitmap;
    }
    const events = new EventTarget();
    const document = Object.assign(new EventTarget(), {
        createElement, createElementNS: (_, tag) => createElement(tag),
        body: {dataset:{},appendChild(element){overlays.add(element);}},
        documentElement: {style:{setProperty(){}}}, hidden:false, pointerLockElement:null
    });
    Object.assign(globalThis, {
        document, window:globalThis, Image:AssetImage, ImageData, Path2D, HTMLImageElement:Image,
        HTMLCanvasElement: CanvasElement, OffscreenCanvas:CanvasElement, createImageBitmap, devicePixelRatio:1,
        addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events),
        matchMedia: () => Object.assign(new EventTarget(),{matches:false}),
        requestAnimationFrame: fn => setTimeout(()=>fn(performance.now()),16), cancelAnimationFrame:clearTimeout
    });
}
