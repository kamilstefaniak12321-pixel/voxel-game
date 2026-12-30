import { createCanvas } from '@napi-rs/canvas';
import { overlays } from './base.mjs';

// Canvas Skia zwraca piksele z przemnożoną alfą. Pozostawiamy je w sRGB
// i rysujemy po korekcji barw świata, niezależnie od skali renderowania 3D.
export class Overlay {
    constructor({THREE,renderer}) {
        this.renderer = renderer;
        this.T = THREE;
        this.scene = new THREE.Scene();
        this.camera = new THREE.Camera();
        this.material = new THREE.ShaderMaterial({
            uniforms:{layer:{value:null}}, transparent:true, premultipliedAlpha:true,
            depthTest:false, depthWrite:false, toneMapped:false,
            vertexShader:`varying vec2 coord;
                void main() { coord=vec2(uv.x,1.-uv.y); gl_Position=vec4(position.xy,0.,1.); }`,
            fragmentShader:`uniform sampler2D layer; varying vec2 coord;
                void main() { gl_FragColor=texture2D(layer,coord); }`
        });
        this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.material);
        this.quad.frustumCulled = false;
        this.scene.add(this.quad);
        this.dirty = true;
    }

    resize(width,height) {
        const scale = Math.min(1, 1920/width, 1200/height);
        this.w = Math.round(width*scale);
        this.h = Math.round(height*scale);
        this.canvas = createCanvas(this.w,this.h);
        this.ctx = this.canvas.getContext('2d');
        this.texture?.dispose();
        this.texture = new this.T.DataTexture(null,this.w,this.h);
        this.material.uniforms.layer.value = this.texture;
        this.dirty = true;
    }

    draw(ui, now) {
        if (this.dirty || this.screen !== ui.screen || now-this.last >= (ui.screen==='game' ? 50 : 34)) {
            const {ctx,w,h} = this;
            this.screen = ui.screen;
            this.last = now;
            this.dirty = false;
            ctx.resetTransform();
            ctx.clearRect(0,0,w,h);
            ctx.save();
            ui.draw(ctx,w,h,now/1000);
            ctx.restore();
            if (ui.screen === 'game') {
                for (const effect of overlays) {
                    const intensity = Number(effect.style.opacity);
                    if (intensity > 0) {
                        ctx.fillStyle = 'rgba(255,215,164,' + intensity + ')';
                        ctx.fillRect(0,0,w,h);
                    }
                }
            }
            this.texture.image.data = this.canvas.data();
            this.texture.needsUpdate = true;
        }
        this.renderer.autoClear = false;
        this.renderer.render(this.scene,this.camera);
    }

    dispose() {
        this.texture.dispose();
        this.material.dispose();
        this.quad.geometry.dispose();
    }
}
