// Targeting also runs in headless worlds. The renderer publishes its current
// draw table and atlas when available, without requiring WebGL to cast a ray.
export let plantDrawData = [];
export let maskRevision = 0;
let readMask = null;
export function setPlantDrawData(data) { plantDrawData = data; }
export function setPlantMaskReader(reader) {
    readMask = reader;
    maskRevision++;
}
export function atlasAlphaMask(texture) { return readMask?.(texture) ?? null; }

export const REGIONAL_SALT = 57;
export function pickRegionalPlant(base, habitat, random) {
    const set = base.regional[habitat];
    if (!set) return base;
    let index = 0;
    while (index < set.limits.length - 1 && random >= set.limits[index]) index++;
    return set.options[index];
}
