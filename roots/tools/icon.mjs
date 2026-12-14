// Znak z menu gry, rasteryzowany osobno dla każdego rozmiaru ikony Windows.
import { writeFileSync } from 'node:fs';
const sizes = [16, 24, 32, 48, 64, 128, 256];
const shapes = [[0,-24,0,35,3.8]];
for(const d of [-1,1]) {
    for(const [x,y,u,v] of [[0,-24,25,4],[17,-6,25,-13],[25,-13,40,4],
                              [4,12,39,4],[0,6,14,22],[14,22,27,25],[8,16,9,30]])
        shapes.push([x*d,y,u*d,v,3.7]);
}
function sample(x,y) {
    if(Math.hypot(x,y)>49) return [0,0,0,0];
    const gold = [144,207,244,255];
    if(Math.hypot(x-15,y+20)<4.6) return gold;
    for(const [a,b,c,d,w] of shapes) {
        const u=c-a, v=d-b, t=Math.min(1,Math.max(0,((x-a)*u+(y-b)*v)/(u*u+v*v)));
        if(Math.hypot(x-a-t*u,y-b-t*v)<w*.5) return gold;
    }
    return [37,44,21,255];
}
function bitmap(n) {
    const stride = 4*Math.ceil(n/32);
    const b = Buffer.alloc(40+n*n*4+n*stride);
    b.writeUInt32LE(40);
    b.writeUInt32LE(n,4);
    b.writeUInt32LE(2*n,8);
    b.writeUInt16LE(1,12);
    b.writeUInt16LE(32,14);
    for(let i=0;i<n*n;++i) {
        const x=i%n, y=n-1-Math.floor(i/n);
        const sum=[0,0,0,0];
        for(let u=.125;u<1;u+=.25) for(let v=.125;v<1;v+=.25) {
            const color=sample((x+u)*100/n-50,(y+v)*100/n-50);
            for(let c=0;c<4;++c) sum[c]+=color[c];
        }
        for(let c=0;c<4;++c) b[40+i*4+c]=Math.round(sum[c]/16);
        if(!sum[3]) b[40+n*n*4+(n-1-y)*stride+(x>>3)]|=128>>(x%8);
    }
    return b;
}
const index=Buffer.alloc(6+sizes.length*16);
index.writeUInt16LE(1,2);
index.writeUInt16LE(sizes.length,4);
let offset=index.length;
const images=sizes.map((n,i)=>{
    const b=bitmap(n), j=6+16*i;
    index[j]=index[j+1]=n%256;
    index.writeUInt16LE(1,j+4);
    index.writeUInt16LE(32,j+6);
    index.writeUInt32LE(b.length,j+8);
    index.writeUInt32LE(offset,j+12);
    offset+=b.length;
    return b;
});
writeFileSync(new URL('../roots.ico',import.meta.url),Buffer.concat([index,...images]));
