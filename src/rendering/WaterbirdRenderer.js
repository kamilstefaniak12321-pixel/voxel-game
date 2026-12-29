import * as THREE from 'three';
import { SHADOW_INDOOR_DARKNESS } from '../config.js';
import { COLOR_LEVEL, lightToBrightness } from '../world/Light.js';
import { SWIM_TICK } from '../world/animals/MarinePopulation.js';
import { atmosphericLightToBrightness } from './LightPolicy.js';
import { createModelMaterial } from './ModelMaterial.js';
import { warmupObject, COLORED_MODEL_ATTRIBUTES } from './ShaderWarmup.js';
import { buildWaterbird, poseWaterbird, JOINT_COUNT } from './WaterbirdModels.js';
import { buildRiverMammal, poseRiverMammal } from './RiverMammalModels.js';

// Jeden rysunek na całego ptaka, wspólne bufory dla osobników o tym
// samym upierzeniu. Przy ruchu wysyłamy tylko macierze kości.
function geometryFor(kind,build) {
    const cube=new THREE.BoxGeometry(), rgb=new THREE.Color();
    const points=[], normals=[], colors=[], bones=[], indices=[];
    build(kind,(joint,x,y,z,w,h,d,color)=>{
        const start=points.length/3, p=cube.attributes.position;
        rgb.setHex(color);
        for (let i=0;i<p.count;i++) {
            points.push(x+w*p.getX(i),y+h*p.getY(i),z+d*p.getZ(i));
            colors.push(rgb.r,rgb.g,rgb.b);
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
        uBirdPresence:{value:1}
    };
    const material=createModelMaterial({vertexColors:true,lighting});
    const install=material.onBeforeCompile;
    material.onBeforeCompile=(shader,renderer)=>{
        install(shader,renderer);
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>',`#include <common>
                attribute float birdJoint;
                uniform mat4 uBirdJoints[${JOINT_COUNT}];`)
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
    material.customProgramCacheKey=()=> 'waterbird-v1';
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
            this.prototypeMesh=warmupObject(material,{...COLORED_MODEL_ATTRIBUTES,birdJoint:1});
        }
        return [this.prototypeMesh];
    }

    update(population,camera,low=false) {
        const t=population.accumulator/SWIM_TICK, pose=this.pose;
        const range=low ? 42 : 60;
        let n=0;
        for (const a of population.list) {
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
            mesh.position.set(mix(a.lastX,a.x,t),mix(a.lastY,a.y,t),mix(a.lastZ,a.z,t));
            mesh.rotation.set(-mix(a.lastPitch,a.pitch,t),mix(a.lastYaw,a.yaw,t),mix(a.lastRoll,a.roll,t),'YXZ');
            mesh.scale.setScalar(a.scale);
            pose.phase=mix(a.lastPhase,a.phase,t);
            for(const [key,last] of this.fields) pose[key]=mix(a[last],a[key],t);
            pose.time=population.time+population.accumulator;
            pose.seed=a.seed;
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
