import * as THREE from 'three';
import { SHADOW_INDOOR_DARKNESS } from '../config.js';
import { COLOR_LEVEL, lightToBrightness } from '../world/Light.js';
import { SWIM_TICK } from '../world/animals/MarinePopulation.js';
import { atmosphericLightToBrightness } from './LightPolicy.js';
import { createModelMaterial } from './ModelMaterial.js';
import { warmupObject, COLORED_MODEL_ATTRIBUTES } from './ShaderWarmup.js';
import { buildWaterbird, poseWaterbird, JOINT_COUNT } from './WaterbirdModels.js';
import { buildRiverMammal, poseRiverMammal } from './RiverMammalModels.js';
import { animalSnowLift } from '../game/AnimalSnow.js';

// Barwy puchu przechodzą w upierzenie dorosłego bez wymiany siatki.
// Zachowaj źrenice, błyski w oczach i oddzielny rysunek dzioba.
function juvenileColor(kind,joint,y,z,color) {
    if (kind==='duck' || kind==='hen') {
        if (joint>=14 || color===0x13181b || color===0xfffaeb) return color;
        if (joint===7) {
            if (z>.23) return 0x695247;
            if (y>.314 || color===0x503225 || color===0x165542) return 0x5c4331;
            return y>.25 ? 0xf0cd69 : 0xfce29a;
        }
        if (joint>=8) return color===0x4053a9 || color===0x365ac5 ? 0xe7c27a : 0x89613b;
        if (joint>0 || z>.08 || y<.018) return 0xf8d987;
        return y>.13 ? 0x64482e : 0xc49854;
    }
    if (kind==='swan') {
        if (joint>=14 || color===0xfaf8f1 || color<0x302d28) return color;
        if (joint===7 && z>.44) return 0x6a6561;
        return joint>=8 ? 0x8e847a : y<0 ? 0xdad7cf : 0xafa79e;
    }
    if (kind==='heron' && joint<7) return joint ? 0xc5c5b8 : 0x949696;
    return color;
}

// Jeden rysunek na całego ptaka, wspólne bufory dla osobników o tym
// samym upierzeniu. Przy ruchu wysyłamy tylko macierze kości.
function geometryFor(kind,build) {
    const cube=new THREE.BoxGeometry(), rgb=new THREE.Color();
    const points=[], normals=[], colors=[], down=[], bones=[], indices=[];
    const baby=new THREE.Color();
    build(kind,(joint,x,y,z,w,h,d,color)=>{
        const start=points.length/3, p=cube.attributes.position;
        rgb.setHex(color);
        baby.setHex(juvenileColor(kind,joint,y,z,color));
        if ((kind==='otter' || kind==='beaver') && joint<3) baby.multiplyScalar(.69);
        for (let i=0;i<p.count;i++) {
            points.push(x+w*p.getX(i),y+h*p.getY(i),z+d*p.getZ(i));
            colors.push(rgb.r,rgb.g,rgb.b);
            down.push(baby.r,baby.g,baby.b);
            bones.push(joint);
        }
        normals.push(...cube.attributes.normal.array);
        for(const v of cube.index.array) indices.push(start+v);
    });
    cube.dispose();
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setAttribute('juvenileColor',new THREE.Float32BufferAttribute(down,3));
    g.setAttribute('birdJoint',new THREE.Float32BufferAttribute(bones,1));
    g.setIndex(indices);
    // Pełna rozpiętość w locie i szyja wyciągnięta podczas żerowania.
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),kind==='swan'||kind==='heron' ? 2 : 1);
    return g;
}

function birdMaterial() {
    const lighting={
        uModelSky:{value:1},uModelBlock:{value:new THREE.Vector3()},uModelSun:{value:1},
        uModelAmbient:{value:1},uModelDistantShadows:{value:1},uModelBounce:{value:new THREE.Vector3()},
        uBirdJoints:{value:Array.from({length:JOINT_COUNT},()=>new THREE.Matrix4())},
        uBirdPresence:{value:1},uYouth:{value:0}
    };
    const material=createModelMaterial({vertexColors:true,lighting});
    const install=material.onBeforeCompile;
    material.onBeforeCompile=(shader,renderer)=>{
        install(shader,renderer);
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>',`#include <common>
                attribute float birdJoint;
                attribute vec3 juvenileColor;
                uniform float uYouth;
                uniform mat4 uBirdJoints[${JOINT_COUNT}];`)
            .replace('#include <color_vertex>',`#include <color_vertex>
                vColor.rgb=mix(vColor.rgb,juvenileColor,uYouth);`)
            .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
                mat4 bonePose = uBirdJoints[int(birdJoint)];
                objectNormal = mat3(bonePose)*objectNormal;`)
            .replace('#include <begin_vertex>',`#include <begin_vertex>
                transformed = (bonePose*vec4(transformed,1.0)).xyz;`);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>',`#include <common>
                uniform float uBirdPresence;`)
            .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
                if (uBirdPresence < 1.0 && uBirdPresence <=
                    fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(0.06711,0.00584))))) discard;`);
    };
    material.customProgramCacheKey=()=> 'waterbird-v2';
    return {material,lighting};
}

function lightAt(game,a,u) {
    const light=game.world.getLight(Math.floor(a.x),Math.floor(a.y+(a.kind==='heron' ? 1 : .35)),Math.floor(a.z));
    const brightness=game.sky?.atmosphere ? atmosphericLightToBrightness : lightToBrightness;
    const sky=brightness(light.sky), peak=Math.max(light.red,light.green,light.blue);
    const lamp=peak>0 ? brightness(COLOR_LEVEL[peak])/peak : 0;
    u.uModelSky.value=sky;
    u.uModelBlock.value.set(light.red*lamp,light.green*lamp,light.blue*lamp);
    u.uModelSun.value=sky**2.2;
    u.uModelAmbient.value=sky**(2.2+SHADOW_INDOOR_DARKNESS*(game.shadows?.ambientStrength ?? 0));
    // Chłodne światło od tafli dopełnia cień na bokach i pod skrzydłami.
    // Wygasa wraz z wysokością i światłem nieba.
    const reflected = u.uModelSun.value*game.sky.state.daylight/(1+.08*Math.max(0,a.y-a.surface));
    const bounce=u.uModelBounce.value.set(.123,.167,.179).multiplyScalar(reflected);
    if(game.bounce?.enabled) {
        const rgb=game.bounce.sample(a.x,a.y+.4,a.z);
        bounce.x+=rgb[0]; bounce.y+=rgb[1]; bounce.z+=rgb[2];
    }
}

const mix = (a,b,t)=>a+(b-a)*t;

// Obie grupy korzystają z tego samego programu GPU i palety 20 kości.
class ShoreAnimalRenderer {
    constructor(game,build,animate,fields,prefix) {
        this.build=build;
        this.animate=animate;
        this.fields=fields.map(key=>[key,'last'+key[0].toUpperCase()+key.slice(1)]);
        this.prefix=prefix;
        this.game=game;
        this.slots=[];
        this.geometries=new Map();
        this.pose={};
    }

    shaderPrototypes() {
        if (!this.prototypeMesh) {
            const {material}=birdMaterial();
            this.prototypeMesh=warmupObject(material,{...COLORED_MODEL_ATTRIBUTES,birdJoint:1,juvenileColor:3});
        }
        return [this.prototypeMesh];
    }

    update(population,camera,low=false) {
        const alpha=population.accumulator/SWIM_TICK, pose=this.pose;
        const range=low ? 42 : 60;
        let n=0;
        const count=population.list.length;
        for (let i=0;i<count+(population.kin?.length ?? 0);i++) {
            const a=i<count ? population.list[i] : population.kin[i-count];
            if (a.visible===false) continue;
            // Młode i dobrani partnerzy poruszają się raz na klatkę.
            const t=i<count ? alpha : 1;
            const d=camera.position.distanceTo(a);
            if (d>=range) continue;
            const kind=a.kind;
            if(!this.geometries.has(kind)) this.geometries.set(kind,geometryFor(kind,this.build));
            const geometry=this.geometries.get(kind);
            if(n===this.slots.length) {
                const {material,lighting}=birdMaterial();
                const mesh=new THREE.Mesh(geometry,material);
                this.game.scene.add(mesh);
                this.slots.push({mesh,lighting});
            }
            const slot=this.slots[n++], {mesh,lighting}=slot;
            mesh.visible=true;
            mesh.geometry=geometry;
            mesh.name=this.prefix+kind;
            const lift=animalSnowLift(this.game.world.snow,a);
            mesh.position.set(mix(a.lastX,a.x,t),mix(a.lastY,a.y,t)+lift,mix(a.lastZ,a.z,t));
            mesh.rotation.set(-mix(a.lastPitch,a.pitch,t),mix(a.lastYaw,a.yaw,t),mix(a.lastRoll,a.roll,t),'YXZ');
            mesh.scale.setScalar(a.scale);
            pose.phase=mix(a.lastPhase,a.phase,t);
            pose.onIce=a.onIce;
            for(const [key,last] of this.fields) pose[key]=i<count ? mix(a[last],a[key],t) : a[key];
            pose.time=population.time+population.accumulator;
            pose.seed=a.seed;
            pose.youth=a.youth ?? 0;
            lighting.uYouth.value=THREE.MathUtils.smoothstep(pose.youth,.06,.65);
            this.animate(kind,pose,lighting.uBirdJoints.value);
            const end=a.state==='fly'||a.state==='takeoff' ? range : range-10;
            lighting.uBirdPresence.value=THREE.MathUtils.smoothstep(a.age,0,.62)*
                (1-THREE.MathUtils.smoothstep(d,end-9,end));
            if (slot.bird!==a || population.time>=slot.lightAt) {
                slot.bird=a;
                slot.lightAt=population.time+.15;
                lightAt(this.game,a,lighting);
            }
        }
        for(;n<this.slots.length;n++) {
            this.slots[n].mesh.visible=false;
            this.slots[n].bird=null;
        }
    }

    dispose() {
        for(const {mesh} of this.slots) {
            this.game.scene.remove(mesh);
            mesh.material.dispose();
        }
        this.slots.length=0;
        for(const g of this.geometries.values()) g.dispose();
        this.geometries.clear();
        this.prototypeMesh?.geometry.dispose();
        this.prototypeMesh?.material.dispose();
        this.prototypeMesh=null;
    }
}

export class WaterbirdRenderer extends ShoreAnimalRenderer {
    constructor(game) {
        super(game,buildWaterbird,poseWaterbird,['flight','glide','look','walk','feed'],'Waterbird/');
    }
}

export class RiverMammalRenderer extends ShoreAnimalRenderer {
    constructor(game) {
        super(game,buildRiverMammal,poseRiverMammal,
            ['activity','turn','dive','play','carry','work'],'RiverMammal/');
        this.pose.swim=1;
    }
}
