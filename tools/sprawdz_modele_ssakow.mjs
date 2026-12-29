import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({
    resolve(s,c,next){return next(s==='three' ? new URL('../lib/three/three.module.js',import.meta.url).href : s,c);},
    load(url,c,next){return next(url,url.endsWith('.js') ? {...c,format:'module'} : c);}
});

const {Matrix4,Vector3,Box3} = await import('three');
const {buildRiverMammal,poseRiverMammal,JOINT_COUNT} = await import('../src/rendering/RiverMammalModels.js');
const matrices = Array.from({length:JOINT_COUNT},()=>new Matrix4());
const neutral = {phase:0,time:0,seed:0,swim:0,activity:0,turn:0,dive:0,carry:0,work:0,play:0};

// Wykrywamy także zetknięcia ciał po obrocie stawów. Sam obrys osiowy
// nie wykrywałby oderwanych łap, uszu i gałęzi podczas ruchu.
function touches(a,b) {
    if (!a.bounds.intersectsBox(b.bounds)) return false;
    const v=a.center.clone().sub(b.center);
    function aligned(axis) {
        let reach=0;
        for(let i=0;i<3;i++) {
            reach+=Math.abs(a.axes[i].dot(axis))*a.size[i]+Math.abs(b.axes[i].dot(axis))*b.size[i];
        }
        return Math.abs(v.dot(axis))<=reach+1e-8;
    }
    return a.axes.every(aligned) && b.axes.every(aligned) &&
        a.axes.every(x=>b.axes.every(y=>aligned(new Vector3().crossVectors(x,y))));
}

const counts={};
const size={beaver:1.34,otter:1.48};
for(const [kind,length] of Object.entries(size)) {
    const boxes=[];
    buildRiverMammal(kind,(joint,x,y,z,w,h,d,color)=>{
        assert.ok(Number.isInteger(joint) && joint>=0 && joint<JOINT_COUNT);
        assert.ok([x,y,z,w,h,d].every(Number.isFinite) && w>0 && h>0 && d>0);
        assert.ok(Number.isInteger(color) && color>=0 && color<=0xffffff);
        const center=new Vector3(x,y,z), size=[w/2,h/2,d/2];
        const bounds=new Box3().setFromCenterAndSize(center,new Vector3(w,h,d));
        for(const b of boxes) {
            if(b.joint!==joint || !b.bounds.intersectsBox(bounds)) continue;
            for (const axis of ['x','y','z']) for(const side of ['min','max']) {
                assert.ok(Math.abs(b.bounds[side][axis]-bounds[side][axis])>1e-7,
                    'nakładanie ścian '+[kind,joint,axis,side,x,y,z]);
            }
        }
        boxes.push({joint,center,size,color,bounds});
    });
    counts[kind]=boxes.length;
    assert.ok(boxes.length<=130 && new Set(boxes.map(b=>b.color)).size>=14);

    function pose(params) {
        poseRiverMammal(kind,{...neutral,...params},matrices);
        for (const [j,m] of matrices.entries()) {
            assert.ok(m.elements.every(Number.isFinite));
            const scale = j===18 && kind==='beaver' ? Math.max(.001,params.carry || 0) : 1;
            assert.ok(Math.abs(m.determinant()-scale**3)<1e-9,'obrót i skala części modelu');
        }
        const all=new Box3(),head=new Box3(),branch=new Box3();
        const body=boxes.map(b=>{
            const m=matrices[b.joint];
            const bounds=b.bounds.clone().applyMatrix4(m);
            all.union(bounds);
            if (b.joint===3) head.union(bounds);
            if (b.joint===18) branch.union(bounds);
            const axes=[0,1,2].map(n=>new Vector3().setFromMatrixColumn(m,n));
            const size=b.size.map((v,i)=>v*axes[i].length());
            axes.forEach(a=>a.normalize());
            return {center:b.center.clone().applyMatrix4(m),size,bounds,axes};
        });
        const seen=new Set([0]);
        for(const i of seen) for(let j=0;j<body.length;j++) {
            if(!seen.has(j) && touches(body[i],body[j])) seen.add(j);
        }
        if(seen.size!==boxes.length) {
            const missing=boxes.filter((b,i)=>!seen.has(i)).map(b=>b.joint);
            assert.fail(kind+' — oderwane części stawów '+missing+' '+JSON.stringify(params));
        }
        return {all,head,branch};
    }
    const rest=pose({}).all;
    assert.ok(Math.abs(rest.min.y+.22)<1e-6,'oparcie stóp o ziemię');
    assert.ok(Math.abs(rest.max.z-rest.min.z-length)<.035,'długość '+kind);
    const afloat=pose({swim:1});
    assert.ok(afloat.head.max.y>.14 && afloat.all.min.y<-.12);
    if(kind==='beaver') {
        assert.ok(afloat.branch.getSize(new Vector3()).x<.001);
        const hidden=new Box3();
        const inHead=matrices[3].clone().invert().multiply(matrices[18]);
        for(const b of boxes) if(b.joint===18) hidden.union(b.bounds.clone().applyMatrix4(inHead));
        assert.ok(boxes.some(b=>b.joint===3 && b.bounds.containsBox(hidden)),'ukrycie gałęzi w pysku');
        assert.ok(pose({swim:1,carry:1}).branch.getSize(new Vector3()).x>.73);
        assert.ok(pose({work:1}).head.min.y<-.1);
    } else {
        const back=pose({swim:1,play:1});
        assert.ok(back.head.min.y<-.14,'uniesienie pyszczka na grzbiecie');
    }
    function stroke(phase) {
        pose({phase,swim:1,dive:1,activity:1});
        return [9,15,17].map(j=>boxes.find(b=>b.joint===j).center.clone().applyMatrix4(matrices[j]));
    }
    const [tail,left,right]=stroke(Math.PI*.5);
    const [tip,a,b]=stroke(Math.PI*1.5);
    assert.ok(tail.distanceTo(tip)>(kind==='otter' ? .19 : .05),'praca ogona');
    assert.ok(left.distanceTo(a)>.13 && right.distanceTo(b)>.13 &&
        (left.y-a.y)*(right.y-b.y)<0,'naprzemienne odepchnięcia tylnych łap');
    for(let i=0;i<=36;i++) {
        const t=i/36,phase=t*2*Math.PI;
        const motion={phase,activity:1,turn:Math.cos(phase),seed:t,time:3*t};
        const land=pose(motion);
        assert.ok(Math.abs(land.all.min.y+.22)<1e-6,'chód po gruncie');
        pose({...motion,swim:t});
        pose({...motion,swim:1,dive:t});
        pose({...motion,swim:1,carry:t,play:t});
        pose({...motion,swim:1,carry:1,play:1});
        pose({...motion,swim:1,work:t,carry:1-t});
        pose({...motion,work:1});
    }
}
assert.throws(()=>buildRiverMammal('?',()=>{}),RangeError);
console.log('OK — sylwetki i stawy bobra oraz wydry, gałąź, nurkowanie, chód i obrót na grzbiet.',counts);
