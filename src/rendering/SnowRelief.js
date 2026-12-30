import { SNOW_PRINT_RESOLUTION as R } from '../world/SnowPrints.js';

// Stałe współrzędne pikseli po obu stronach granicy bloku. Prostokąt
// maski obracamy zgodnie z ruchem, a kolejne odciski pogłębiają ślad
// tylko tam, gdzie poprzedni był płytszy.
function raster(grid,tile,t,pressure) {
    const x=(t.x-tile.x)*R, z=(t.z-tile.z)*R;
    const r=t.radius*R, { width,height,data }=t.mask;
    const x0=Math.max(0,Math.floor(x-r)), x1=Math.min(R,Math.ceil(x+r));
    const z0=Math.max(0,Math.floor(z-r)), z1=Math.min(R,Math.ceil(z+r));
    const dx=t.dx/t.scale, dz=t.dz/t.scale;
    for (let j=z0;j<z1;j++) for (let i=x0;i<x1;i++) {
        const a=i+.5-x, b=j+.5-z;
        const u=Math.floor(width*.5-a*dz+b*dx);
        const v=Math.floor(height*.5-a*dx-b*dz);
        if (u<0 || v<0 || u>=width || v>=height) continue;
        const k=j*R+i;
        grid[k]=Math.max(grid[k],Math.round(data[v*width+u]*pressure));
    }
}

// Łączymy sąsiednie piksele w pasy. Sama nienaruszona powierzchnia to
// jeden prostokąt. Na granicach rowków są prawdziwe pionowe ścianki.
function carve(relief) {
    const { grid:g, faces:f }=relief;
    f.length=0;
    for (let j=0;j<R;j++) {
        const row=j*R;
        for (let i=0;i<R;) {
            const a=g[row+i], start=i++;
            while (i<R && g[row+i]===a) i++;
            f.push(start/R,j/R,(i-start)/R,1/R,0,a,0);
            if (i<R) {
                const b=g[row+i];
                f.push(i/R,j/R,1/R,0,a>b ? 1 : 2,Math.max(a,b),Math.min(a,b));
            }
        }
        if (!j) continue;
        for (let i=0;i<R;) {
            const a=g[row+i-R], b=g[row+i], start=i++;
            if (a===b) continue;
            while (i<R && g[row+i-R]===a && g[row+i]===b) i++;
            f.push(start/R,j/R,(i-start)/R,0,a>b ? 3 : 4,Math.max(a,b),Math.min(a,b));
        }
    }
}

// Najczęściej nie trzeba ponownie tworzyć wyżłobień. Nowa pokrywa
// podnosi i opuszcza całość, a zasypywanie stopniowo spłyca bieżnik.
export function snowRelief(tile,marks) {
    if (!marks) return null;
    let signature=0;
    for (const t of marks) {
        if (t.y!==tile.y || t.x+t.radius<=tile.x || t.x-t.radius>=tile.x+1 ||
            t.z+t.radius<=tile.z || t.z-t.radius>=tile.z+1) continue;
        signature=(Math.imul(signature,65599) + t.serial*32 + Math.ceil(t.pressure*16))|0;
    }
    if (!signature) return null;
    let relief=tile.relief;
    if (relief?.signature===signature) return relief;
    relief ??= {grid:new Uint8Array(R*R),faces:[]};
    relief.signature=signature;
    relief.grid.fill(0);
    for (const t of marks) if (t.y===tile.y) {
        const weight=t.kind==='boot' ? 1 : Math.min(.86,.64*t.scale+.08);
        raster(relief.grid,tile,t,Math.ceil(t.pressure*16)/16*weight);
    }
    carve(relief);
    tile.relief=relief;
    return relief;
}

function border(out,tile,other,side,i,j,a,b) {
    const step=side<=2 ? R : 1;
    const start=side===1 ? 0 : side===2 ? R-1 : side===3 ? 0 : R*(R-1);
    const end=side===1 ? R-1 : side===2 ? 0 : side===3 ? R*(R-1) : 0;
    const across=side>2;
    const depth=other?.y===tile.y ? other.drawDepth : 0;
    const n=a || b ? R : 1;
    for (let k=0;k<n;) {
        const p=a ? a[start+k*step] : 0, q=b ? b[end+k*step] : 0;
        const from=k++;
        const top=tile.drawDepth-p*tile.sink;
        const bottom=depth-(b ? q*other.sink : 0);
        if (top<=bottom+.00001) continue;
        while (k<n && (!a || a[start+k*step]===p) && (!b || b[end+k*step]===q)) k++;
        out.face(i+(across ? from/n : 0),tile.y+bottom,j+(across ? 0 : from/n),
            side,(k-from)/n,top-bottom,p/255);
    }
}

export function drawSnowTile(out,tiles,k,stride) {
    const tile=tiles[k], {x,y,z,drawDepth,sink,imprint}=tile;
    const top=y+drawDepth;
    out.light(tile);
    if (!imprint) out.face(x,top,z,0,1,1,0);
    else {
        const f=imprint.faces;
        for (let n=0;n<f.length;n+=7) {
            const side=f[n+4], p=f[n+5];
            out.face(x+f[n],top-p*sink,z+f[n+1],side,f[n+2],
                side ? (p-f[n+6])*sink : f[n+3],p/255);
        }
    }
    for (let side=1;side<=4;side++) {
        const neighbor=tiles[k+(side===1 ? -1 : side===2 ? 1 : side===3 ? -stride : stride)];
        const other=neighbor?.y===y ? neighbor : null;
        if (!imprint && !other?.imprint && other && drawDepth<=other.drawDepth) continue;
        border(out,tile,other,side,x+(side===2 ? 1 : 0),z+(side===4 ? 1 : 0),
            imprint?.grid,other?.imprint?.grid);
    }
}
