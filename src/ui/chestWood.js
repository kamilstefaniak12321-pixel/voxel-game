import { CHEST_BLOCKS } from '../blocks/chest.js';
import { ATLAS_TILES, atlasReady, getAtlasAverage } from '../rendering/TextureAtlas.js';

// CSS needs a repeatable image of one tile. Use the active world atlas so
// imported texture packs and wood types with namespaced tiles work as well.
const materials = new Map();

async function readMaterial(key) {
    const { iconImage, iconTileSize: size } = await atlasReady;
    const { x, y } = ATLAS_TILES[key];
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.getContext('2d').drawImage(iconImage, x * size, y * size, size, size, 0, 0, size, size);
    return {
        image: `url("${canvas.toDataURL('image/png')}")`,
        color: getAtlasAverage(key)?.getStyle()
    };
}

export async function applyChestWood(frame, type) {
    const block = CHEST_BLOCKS[type] ?? CHEST_BLOCKS.chest;
    const key = block.textures.all;
    frame.dataset.planks = block.chest.planks;
    if (!materials.has(key)) {
        const material = readMaterial(key).catch(error => {
            materials.delete(key);
            console.warn('Nie udało się wczytać desek skrzyni', key, error);
            return null;
        });
        materials.set(key, material);
    }
    const material = await materials.get(key);
    if (material && frame.dataset.planks === block.chest.planks) {
        frame.style.setProperty('--chest-planks-image', material.image);
        if (material.color) frame.style.setProperty('--chest-timber', material.color);
    }
}
