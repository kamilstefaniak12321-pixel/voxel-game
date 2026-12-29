import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({
    resolve(s,c,next){return next(s==='three' ? new URL('../lib/three/three.module.js',import.meta.url).href : s,c);},
    load(url,c,next){return next(url,url.endsWith('.js') ? {...c,format:'module'} : c);}
});

const {Matrix4,Vector3,Box3} = await import('three');
const {buildWaterbird,poseWaterbird,JOINT_COUNT} = await import('../src/rendering/WaterbirdModels.js');
const matrices = Array.from({length:JOINT_COUNT},()=>new Matrix4());
const neutral = {phase:0,feed:0,flight:0,glide:0,walk:0,seed:0,time:0,look:0};

// Wykrywamy także zetknięcia ciał po obrocie stawów. Sam obrys osiowy
// nie wykrywałby oderwanych końców skrzydeł i dzioba podczas skłonu.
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
const size={duck:0.87,hen:0.87,swan:1.55,heron:1.6};
for(const [kind,length] of Object.entries(size)) {
    const boxes=[];
    buildWaterbird(kind,(joint,x,y,z,w,h,d,color)=>{
        assert.ok(Number.isInteger(joint) && joint>=0 && joint<JOINT_COUNT);
        assert.ok([x,y,z,w,h,d].every(Number.isFinite) && w>0 && h>0 && d>0);
        assert.ok(Number.isInteger(color) && color>=0 && color<=0xffffff);
        const center=new Vector3(x,y,z), size=[w/2,h/2,d/2];
        const bounds=new Box3().setFromCenterAndSize(center,new Vector3(w,h,d));
        for(const b of boxes) {
            if(b.joint!==joint || !b.bounds.intersectsBox(bounds)) continue;
            for (const axis of ['x','y','z']) for(const side of ['min','max']) {
                assert.ok(Math.abs(b.bounds[side][axis]-bounds[side][axis])>1e-7,'nakładanie ścian '+kind);
            }
        }
        boxes.push({joint,center,size,color,bounds});
    });
    counts[kind]=boxes.length;
    assert.ok(boxes.length<=110 && new Set(boxes.map(b=>b.color)).size>=14);

    function pose(params) {
        poseWaterbird(kind,{...neutral,...params},matrices);
        for (const m of matrices) {
            assert.ok(m.elements.every(Number.isFinite));
            assert.ok(Math.abs(m.determinant()-1)<1e-7,'sztywny obrót części modelu');
        }
        const all=new Box3(),head=new Box3();
        const body=boxes.map(b=>{
            const m=matrices[b.joint];
            const bounds=b.bounds.clone().applyMatrix4(m);
            all.union(bounds);
            if (b.joint===7) head.union(bounds);
            return {center:b.center.clone().applyMatrix4(m),size:b.size,bounds,
                axes:[0,1,2].map(n=>new Vector3().setFromMatrixColumn(m,n))};
        });
        const seen=new Set([0]);
        for(const i of seen) for(let j=0;j<body.length;j++) {
            if(!seen.has(j) && touches(body[i],body[j])) seen.add(j);
        }
        assert.equal(seen.size,boxes.length,kind+' — odłączony element '+JSON.stringify(params));
        return {all,head};
    }
    const calm=pose({});
    const rest=calm.all.getSize(new Vector3());
    assert.ok(Math.abs((kind==='heron'?rest.y:rest.z)-length)<0.04);
    assert.ok(kind==='heron' ? Math.abs(calm.all.min.y)<1e-6 : calm.all.min.y<0);
    const feeding=pose({feed:1});
    assert.ok(feeding.head.min.y< -0.13,'dziób w wodzie');
    if(kind==='heron') {
        assert.ok(feeding.head.max.z>0.75 && feeding.head.max.z<0.92);
        assert.ok(feeding.head.min.y> -0.29);
    }
    const flying=pose({flight:1,glide:1});
    assert.ok(flying.all.max.x>rest.x*1.5,'rozłożone lotki');
    assert.ok(flying.head.max.z>calm.head.max.z);
    const wingY=(params)=>{
        poseWaterbird(kind,{...neutral,...params},matrices);
        return boxes.findLast(b=>b.joint===13).center.clone().applyMatrix4(matrices[13]).y;
    };
    const delta=glide=>wingY({flight:1,glide,phase:2.2})-wingY({flight:1,glide,phase:5.34});
    assert.ok(delta(0)>0.42 && Math.abs(delta(1))<1e-6,'uderzenie i szybowanie');
    for(let i=0; i<=24; i++) {
        const t=i/24, phase=t*6.28, look=0.56*Math.cos(phase);
        pose({feed:t,phase,look,time:t,walk:0.2});
        pose({flight:t,phase,look,walk:1-t});
        pose({flight:1,phase,glide:t});
        pose({walk:1,phase,look});
    }
}
assert.throws(()=>buildWaterbird('?',()=>{}),RangeError);
console.log('OK — sylwetki ptaków, żerowanie, lot i spójność szkieletu w 103 pozach.', counts);
