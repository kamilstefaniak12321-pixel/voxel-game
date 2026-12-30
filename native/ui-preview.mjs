import * as THREE from 'three';
import { createCanvas } from '@napi-rs/canvas';
import { PlayerModel } from '../src/player/PlayerModel.js';

const width = 160, height = 224;
const srgb = Uint8ClampedArray.from({ length: 256 }, (_, value) => {
    const v = value / 255;
    return 255 * (v <= .0031308 ? 12.92*v : 1.055*Math.pow(v, 1/2.4)-.055);
});

// Ten sam renderer co w grze, lecz oddzielny szkielet. Poza podglądem
// postaci nie ruszamy kości, oświetlenia ani cieni użytych przez świat.
export class PlayerPreview {
    constructor(source) {
        this.scene = new THREE.Scene();
        this.model = new PlayerModel({ texture:source.materials[0].map });
        this.scene.add(this.model.object);
        this.model.object.rotation.y = .35;
        // Własne lampy zamiast światła w miejscu gracza i mgły świata.
        for (const material of [...this.model.materials,this.model.heldMaterial,this.model.heldPlantMaterial]) {
            material.onBeforeCompile = THREE.Material.prototype.onBeforeCompile;
            material.customProgramCacheKey = THREE.Material.prototype.customProgramCacheKey;
        }
        const sun = new THREE.DirectionalLight(0xfff4db,2.1);
        sun.position.set(-2,4,-5);
        this.scene.add(sun,new THREE.AmbientLight(0xf1fbff,1.8));
        this.camera = new THREE.PerspectiveCamera(30,width/height,.1,20);
        this.camera.position.set(0,1.05,-4.4);
        this.camera.lookAt(0,.92,0);
        this.target = new THREE.WebGLRenderTarget(width,height);
        this.pixels = new Uint8Array(width*height*4);
        this.canvas = createCanvas(width,height);
        this.ctx = this.canvas.getContext('2d');
        this.image = this.ctx.createImageData(width,height);
        this.color = new THREE.Color();
        this.nextFrame = 0;
    }
    update(renderer,source,dx,dy) {
        const now = performance.now();
        if (now < this.nextFrame) return;
        this.nextFrame = now + 1000/15;
        const model = this.model;
        model.setStyle(source.style);
        model.setOverlay(source.overlay);
        model.setHeldBlock(source.heldType);
        model.held.quaternion.copy(source.held.quaternion);
        model.restorePose(source.bones);
        model.bones.neck.rotation.set(THREE.MathUtils.clamp(-dy,-.7,.7),
            THREE.MathUtils.clamp(dx,-1,1)-.35,0,'YXZ');
        const target = renderer.getRenderTarget();
        const alpha = renderer.getClearAlpha();
        renderer.getClearColor(this.color);
        try {
            renderer.setRenderTarget(this.target);
            renderer.setClearColor(0,0);
            renderer.clear();
            renderer.render(this.scene,this.camera);
            renderer.readRenderTargetPixels(this.target,0,0,width,height,this.pixels);
        } finally {
            renderer.setRenderTarget(target);
            renderer.setClearColor(this.color,alpha);
        }
        // OpenGL zwraca liniowy kolor od dołu obrazu. Skia używa sRGB
        // i lewego górnego rogu. Bufory wykorzystujemy ponownie.
        const dest = this.image.data;
        for (let y=0;y<height;y++) {
            let from=(height-1-y)*width*4, to=y*width*4;
            for (let x=0;x<width;x++) {
                dest[to++]=srgb[this.pixels[from++]];
                dest[to++]=srgb[this.pixels[from++]];
                dest[to++]=srgb[this.pixels[from++]];
                dest[to++]=this.pixels[from++];
            }
        }
        this.ctx.putImageData(this.image,0,0);
    }
    dispose() {
        this.model.dispose();
        this.target.dispose();
    }
}
