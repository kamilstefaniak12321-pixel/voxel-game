import * as THREE from 'three';
import { blockMaterial } from './BlockRenderData.js';
import { atmosphericLightToBrightness } from './LightPolicy.js';
import { snowRelief, drawSnowTile } from './SnowRelief.js';

// Ten sam materiał co podłoże zapewnia identyczne cienie słońca,
// zachmurzenie, barwę śniegu, światło latarni i mgłę. Każda instancja
// to prostokąt, od całego wierzchu bloku do jednej krawędzi podeszwy.
const INSTANCE = `
    attribute vec4 snowOrigin;
    attribute vec3 snowSize;
    varying float vPressure;
    vec3 snowNormal() {
        float face = snowOrigin.w;
        if (face < 0.5) return vec3(0.,1.,0.);
        vec3 wall = face < 2.5 ? vec3(face < 1.5 ? -1. : 1.,0.,0.)
            : vec3(0.,0.,face < 3.5 ? -1. : 1.);
        // Mała różnica grubości śniegu na dwóch polach to łagodna
        // fałda. Wyraźne cienie zachowujemy na stopniach i w odciskach.
        if (snowSize.z < .001) {
            float steep = smoothstep(.025,.17,snowSize.y);
            return normalize(mix(vec3(0.,1.,0.),wall,.04+.96*steep));
        }
        return wall;
    }
    vec3 snowVertex(vec2 corner) {
        float face = snowOrigin.w;
        vec2 uv = (face < 0.5 || face == 2. || face == 3. ? corner.yx : corner.xy) * snowSize.xy;
        if (face < 0.5) return vec3(uv.x,0.,uv.y);
        return face < 2.5 ? vec3(0.,uv.y,uv.x) : vec3(uv.x,uv.y,0.);
    }`;

const ALBEDO = `
    vec3 grainCell = floor(mod(vWorldPosition*16., 509.));
    float speck = fract(sin(dot(grainCell,vec3(41.3,17.1,289.1)))*9631.7);
    vec3 powder = uSnowColor*(.93+.07*speck);
    // W zagłębieniach światło rozprasza się na błękitnych ściankach.
    float hollow = pow(max(vPressure,0.),.65);
    diffuseColor.rgb = powder*mix(vec3(1.),vec3(.46,.59,.72),hollow);
    if (vWorldNormal.y < .5) diffuseColor.rgb *= vec3(.79,.86,.93);`;

function snowMaterial() {
    const m=blockMaterial.clone();
    m.name='GroundSnow';
    m.defaultAttributeValues={...blockMaterial.defaultAttributeValues, tint:[1,1,1,1],
        surfaceOcclusion:[1],surfaceEmission:[0],atmosphereLight:[0,0,0,1],uv:[0,0]};
    m.onBeforeCompile=(shader,renderer)=>{
        blockMaterial.onBeforeCompile(shader,renderer,true);
        shader.vertexShader=shader.vertexShader
            .replace('#include <common>', '#include <common>\n'+INSTANCE)
            .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = snowNormal();')
            .replace('#include <begin_vertex>', 'vec3 transformed = snowOrigin.xyz + snowVertex(position.xy); vPressure = snowSize.z;')
            .replace('vColor = mix(vColor, atmosphereLight, uAtmosphericLight);','');
        shader.fragmentShader=shader.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying float vPressure;')
            .replace('#include <map_fragment>', ALBEDO);
    };
    return m;
}

const STRIDE=11;
const RADIUS=32;
const SIDE=RADIUS*2+3;
const BRIGHT=Array.from({length:16},(_,i)=>atmosphericLightToBrightness(i));

function geometry(data) {
    const g=new THREE.InstancedBufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,1,1,0,0,1,0],3));
    g.setIndex([0,1,2,0,2,3]);
    const buffer=new THREE.InstancedInterleavedBuffer(data,STRIDE);
    buffer.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('snowOrigin',new THREE.InterleavedBufferAttribute(buffer,4,0));
    g.setAttribute('snowSize',new THREE.InterleavedBufferAttribute(buffer,3,4));
    g.setAttribute('color',new THREE.InterleavedBufferAttribute(buffer,4,7));
    g.instanceCount=0;
    return g;
}

export class SnowLayer {
    constructor(scene,snow) {
        this.snow=snow;
        this.tiles=new Array(SIDE*SIDE);
        this.data=new Float32Array(STRIDE*16384);
        this.material=snowMaterial();
        this.mesh=new THREE.Mesh(geometry(this.data),this.material);
        this.mesh.name='Pokrywa śnieżna';
        this.mesh.frustumCulled=false;
        this.mesh.visible=false;
        this.definitions=-1;
        this.syncMaterial();
        this.clock=0;
        this.count=0;
        scene.add(this.mesh);
    }

    light(tile) {
        const channels=tile.chunk.lightChannels, i=tile.index;
        this.r=(channels?.[1][i] ?? 0)/255;
        this.g=(channels?.[2][i] ?? 0)/255;
        this.b=(channels?.[3][i] ?? 0)/255;
        this.sky=BRIGHT[tile.sky] ?? 1;
    }

    face(x,y,z,side,width,height,pressure) {
        const k=this.count++*STRIDE;
        let p=this.data;
        if (k>=p.length) {
            this.data=new Float32Array(p.length*2);
            this.data.set(p);
            p=this.data;
        }
        p[k]=x; p[k+1]=y; p[k+2]=z; p[k+3]=side;
        p[k+4]=width; p[k+5]=height; p[k+6]=pressure;
        p[k+7]=this.r; p[k+8]=this.g; p[k+9]=this.b; p[k+10]=this.sky;
    }

    syncMaterial() {
        if (this.definitions===blockMaterial.version) return;
        this.definitions=blockMaterial.version;
        this.material.defines={...blockMaterial.defines,NO_WET_GROUND:1};
        this.material.needsUpdate=true;
    }

    update(dt,position) {
        const {snow,mesh,tiles}=this;
        const w=snow.weather;
        const cover=w.coverOverride ?? w.map.maxFresh;
        if (!w.snowSurfaces || cover<.17) {
            mesh.visible=false;
            this.cx=null;
            return;
        }
        this.syncMaterial();
        this.clock+=dt;
        const cx=Math.floor(position.x), cz=Math.floor(position.z);
        const low='POTATO' in this.material.defines;
        if (this.cx!==null && this.clock<(low ? .25 : .16) && this.cover===w.coverOverride &&
            Math.abs(cx-this.cx)+Math.abs(cz-this.cz)<3 &&
            (this.version===snow.version || this.clock<.055)) return;
        this.cx=cx;
        this.cz=cz;
        this.version=snow.version;
        this.cover=w.coverOverride;
        this.clock=0;
        const radius=low ? 20 : RADIUS;
        snow.view={cx,cz,radius};
        const detail=low ? 9 : 15;
        this.count=0;
        const center=(SIDE*SIDE-1)/2;
        for (let k=0;k<tiles.length;k++) {
            const tile=tiles[k];
            if (tile?.relief && !snow.marksAt(tile.x,tile.z)) tile.relief=tile.imprint=null;
            tiles[k]=null;
        }
        for (let j=-radius;j<=radius;j++) for (let i=-radius;i<=radius;i++) {
            const d=i*i+j*j;
            if (d>=radius*radius) continue;
            const tile=snow.surface(cx+i,cz+j);
            if (!tile) continue;
            // Płynne przejście w materiał dalekiego terenu.
            const fade=Math.min(1,(radius-Math.sqrt(d))/9);
            tile.drawDepth=tile.depth*fade;
            if (tile.drawDepth<.008) continue;
            tile.sink=Math.min(.078,tile.depth*.60)*Math.min(1,Math.max(0,(detail-Math.sqrt(d))/3))/255;
            tile.imprint=tile.sink>0 ? snowRelief(tile,snow.marksAt(tile.x,tile.z)) : null;
            tiles[center+j*SIDE+i]=tile;
        }
        for (let k=0;k<tiles.length;k++) if (tiles[k]) drawSnowTile(this,tiles,k,SIDE);
        mesh.visible=this.count>0;
        if (!mesh.visible) return;
        if (mesh.geometry.attributes.color.data.array!==this.data) {
            mesh.geometry.dispose();
            mesh.geometry=geometry(this.data);
        }
        mesh.geometry.instanceCount=this.count;
        const buffer=mesh.geometry.attributes.color.data;
        buffer.clearUpdateRanges();
        buffer.addUpdateRange(0,this.count*STRIDE);
        buffer.needsUpdate=true;
    }

    dispose() {
        this.mesh.removeFromParent();
        this.mesh.geometry.dispose();
        this.material.dispose();
    }
}
