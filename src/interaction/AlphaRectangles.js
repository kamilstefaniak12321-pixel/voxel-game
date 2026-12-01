// Normalized UV rectangles for the visible texels of a decal. A WeakMap
// keyed by the actual alpha bytes also works for replacement texture packs.
const regions = new WeakMap(), lastHole = new WeakMap();
const opaque = [[0, 0, 1, 1]];

export function maskHasHoles(mask, firstPixel = 0) {
    if (!mask) return false;
    if (!lastHole.has(mask.pixels)) lastHole.set(mask.pixels, mask.pixels.lastIndexOf(0));
    return lastHole.get(mask.pixels) >= firstPixel;
}

export function opaqueRectangles(mask) {
    if (!maskHasHoles(mask)) return opaque;
    const { width, height, pixels } = mask;
    if (regions.has(pixels)) return regions.get(pixels);
    const result = [];
    let active = new Map();
    for (let y = 0; y < height; y++) {
        const next = new Map();
        for (let x = 0; x < width;) {
            if (!pixels[y * width + x]) { x++; continue; }
            const start = x++;
            while (x < width && pixels[y * width + x]) x++;
            const key = start * (width + 1) + x;
            const rectangle = active.get(key) ?? [start / width, y / height, x / width, 0];
            if (!active.has(key)) result.push(rectangle);
            rectangle[3] = (y + 1) / height;
            next.set(key, rectangle);
        }
        active = next;
    }
    regions.set(pixels, result);
    return result;
}
