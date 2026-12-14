#pragma once
#include "grove.hpp"

namespace roots {
namespace distance {

// Odległości względem środka chunka. Siatki 1, 2, 4, 8 i 16 są
// wyrównane do świata, bo środek przesuwa się co 32 bloki.
struct Cell {
    int top=0, id=0;
    float forest=0, light=1;
};

struct Band {
    int inner, outer, step, half;
    std::vector<Cell> cells;

    Band(int from,int to,int size):inner(from),outer(to),step(size),
        half((outer+step-1)/step),cells(4*half*half) {}

    bool contains(int x,int z) const {
        return x>=-outer && x<outer && z>=-outer && z<outer &&
               (x< -inner || x>=inner || z< -inner || z>=inner);
    }
    int index(int x,int z) const {
        return (floorDiv(z,step)+half)*2*half+floorDiv(x,step)+half;
    }
    const Cell& at(int x,int z) const { return cells[index(x,z)]; }
    int edge(int i) const { return std::clamp(i*step,-outer,outer); }

    void sample(const Terrain& terrain,int cx,int cz,const std::array<float,3>& sun) {
        for(int j=-half;j<half;++j) for(int i=-half;i<half;++i) {
            const int x=edge(i),z=edge(j);
            if(!contains(x,z)) continue;
            const auto soil=terrain.sample(cx+x+(edge(i+1)-x)/2,cz+z+(edge(j+1)-z)/2);
            Cell& cell=cells[(j+half)*2*half+i+half];
            cell={soil.height+1,soil.surface,soil.forest,1.f};
        }

        // Nachylenie wpływa tylko na światło. Każda górna ściana
        // pozostaje płaska, na całkowitej wysokości z generatora.
        const float strength=std::sqrt(sun[0]*sun[0]+sun[1]*sun[1]+sun[2]*sun[2]);
        for(int j=0;j<2*half;++j) for(int i=0;i<2*half;++i) {
            Cell& c=cells[j*2*half+i];
            if(!c.id) continue;
            auto height=[&](int a,int b) {
                if(a<0 || b<0 || a>=2*half || b>=2*half) return c.top;
                int h=cells[b*2*half+a].top;
                return h?h:c.top;
            };
            const float dx=(height(i-1,j)-height(i+1,j))/(2.f*step);
            const float dz=(height(i,j-1)-height(i,j+1))/(2.f*step);
            const float normal=std::sqrt(1+dx*dx+dz*dz);
            const float direct=(dx*sun[0]+sun[1]+dz*sun[2])/(normal*strength);
            if(normal>(c.id==5?3.5f:1.75f)) c.id=3;
            const float brightness=.76f+.48f*std::max(0.f,direct)-.19f*c.forest;
            c.light=std::round(brightness*16.f)/16.f;
        }
    }
};

template<class Mesh>
void flat(Mesh& mesh,int id,int x,int z,int endX,int endZ,float y,float light) {
    const Vector3 a{float(x),y,float(z)},b{float(endX),y,float(z)};
    const Vector3 c{float(endX),y,float(endZ)},d{float(x),y,float(endZ)};
    mesh.tri(id,a,b,c,light,light,light);
    mesh.tri(id,a,c,d,light,light,light);
}

// Pionowy prostokąt jest sumą wszystkich odsłoniętych ścian kostek.
// Wektor od pierwszej kolumny do drugiej jest dodatni na osi X lub Z.
template<class Mesh>
void wall(Mesh& mesh,const Content& data,const Cell& a,const Cell& b,
          int x,int z,int width,bool alongZ) {
    if(a.top==b.top) return;
    const bool positive=a.top>b.top;
    const Cell& high=positive?a:b;
    const float lowY=float(std::min(a.top,b.top)),highY=float(high.top);
    const float sun=data.sun[alongZ?0:2]*(positive?1.f:-1.f);
    // Na dużej odległości bok stopnia reprezentuje także niewidoczną
    // z dołu darń albo śnieg. Odsłonięty klif zachowuje barwę skały.
    const bool cliff=highY-lowY>std::max(3,width*2);
    const int id=cliff ? 3 : high.id;
    const float bright=std::clamp(.30f+.57f*high.light+.29f*sun,.54f,1.14f);
    const float dark=bright*(id==5 ? .90f : .83f);
    const float u=float(x),v=float(z),s=float(x+(alongZ?0:width)),t=float(z+(alongZ?width:0));
    const Vector3 p{u,lowY,v},q{s,lowY,t},r{s,highY,t},w{u,highY,v};
    mesh.tri(id,p,q,r,dark,dark,bright);
    mesh.tri(id,p,r,w,dark,bright,bright);
}

template<class Mesh>
void ground(Mesh& mesh,const Content& data,const Band& band,int cx,int cz) {
    const int n=2*band.half;
    for(int j=0;j<n;++j) {
        const int z=band.edge(j-band.half), endZ=band.edge(j-band.half+1);
        const auto* row=band.cells.data()+j*n;
        int start=0;
        for(int i=0;i<n;++i) {
            const auto& cell=row[i];
            if(!cell.id) { start=i+1; continue; }
            const int x=band.edge(i-band.half),endX=band.edge(i-band.half+1);
            const bool right=i+1<n && row[i+1].id;
            if(right) wall(mesh,data,cell,row[i+1],cx+endX,cz+z,endZ-z,true);
            if(j+1<n && row[i+n].id) wall(mesh,data,cell,row[i+n],cx+x,cz+endZ,endX-x,false);
            // Scal tylko stykające się, identyczne wierzchy w tym samym rzędzie.
            if(right && cell.top==row[i+1].top && cell.id==row[i+1].id &&
               cell.light==row[i+1].light) continue;
            flat(mesh,cell.id,cx+band.edge(start-band.half),cz+z,cx+endX,cz+endZ,float(cell.top),cell.light);
            start=i+1;
        }
    }
}

// Na styku różnych skal rozcinamy ścianę na odcinki z mniejszej siatki.
// Pierwsza warstwa ma szerokość jednego bloku. Gdy wyższa jest kolumna
// gracza, jej ściana już znajduje się w siatce bliskiego chunka.
template<class Mesh>
void join(Mesh& mesh,const Terrain& terrain,const Content& data,int cx,int cz,
          const Band* inner,const Band& outer) {
    const int r=outer.inner,step=inner?inner->step:1;
    for(bool alongZ:{false,true}) for(int sign:{-1,1}) {
        const int edge=sign*r, outside=sign>0 ? r : -r-1,inside=outside-sign;
        for(int t=-r;t<r;t+=step) {
            int x=alongZ?inside:t,z=alongZ?t:inside;
            const auto& far=outer.at(alongZ?outside:t,alongZ?t:outside);
            Cell near;
            if(inner) near=inner->at(x,z);
            else {
                near.top=terrain.sample(cx+x,cz+z).height+1;
                if(near.top>=far.top) continue;
            }
            wall(mesh,data,sign>0?near:far,sign>0?far:near,
                 cx+(alongZ?edge:t),cz+(alongZ?t:edge),step,alongZ);
        }
    }
}

template<class Mesh>
void forest(Mesh& mesh,const Terrain& terrain,const Content& data,int cx,int cz,
            Band& band,uint32_t seed,int& budget) {
    const int range=std::min(band.outer,800),d=data.spacing;
    if(!data.weights || band.inner>=range || budget<18) return;
    struct Site { int x,z; float distance; const TreeModel* model; };
    std::vector<Site> sites;
    for(int gz=floorDiv(cz-range,d);gz<=floorDiv(cz+range-1,d);++gz)
    for(int gx=floorDiv(cx-range,d);gx<=floorDiv(cx+range-1,d);++gx) {
        auto [x,z]=treeSite(gx,gz,d,seed);
        if(!band.contains(x-cx,z-cz)) continue;
        const float dist=std::hypot(float(x-cx),float(z-cz));
        if(dist>=800) continue;
        const float density=std::min(1.f,200.f*200.f/(dist*dist));
        if(randomAt(x,z,seed+21)>density) continue;
        const auto& c=band.at(x-cx,z-cz);
        if(c.id!=1 && c.id!=7) continue;
        const auto soil=terrain.sample(x,z);
        const auto* model=treeModel(data,soil,terrain.sea,x,z,seed);
        if(model && c.top>terrain.sea+1) sites.push_back({x,z,dist,model});
    }
    // Najpierw pnie bliżej gracza. Przy gęstych lasach limit liczby
    // ścian nie może wycinać całej południowej połowy panoramy.
    std::sort(sites.begin(),sites.end(),[](auto a,auto b){ return a.distance<b.distance; });
    for(auto [x,z,dist,model]:sites) {
        int u=x-cx,v=z-cz;
        const auto& base=band.at(u,v);
        int before=budget;
        tree(mesh,*model,x,base.top,z,dist,seed,budget);
        if(budget==before) break;
        // Kontaktowy cień jest częścią barwy bloku, bez dodatkowych ścian.
        if(band.step>4) continue;
        const int reach=std::max(1,3/band.step);
        for(int j=-reach;j<=reach;++j) for(int i=-reach;i<=reach;++i) {
            const int a=u+i*band.step,b=v+j*band.step;
            if(!band.contains(a,b)) continue;
            auto& cell=band.cells[band.index(a,b)];
            if(std::abs(cell.top-base.top)>3) continue;
            const float dist2=float((i*i+j*j)*band.step*band.step);
            cell.light=std::min(cell.light,.61f+.042f*dist2);
        }
    }
}
} // namespace distance

template<class Mesh>
void horizon(Mesh& mesh,const Terrain& terrain,uint32_t seed,
             int cx,int cz,int radius,int extent,const Content& data) {
    if(radius<1 || extent<=radius) return;
    int budget=175000;
    std::unique_ptr<distance::Band> previous;
    for(int level=0,from=radius;from<extent;++level) {
        const int to=level<4 ? std::min(extent,data.voxelDistances[level]) : extent;
        if(to<=from) continue;
        auto band=std::make_unique<distance::Band>(from,to,1<<level);
        band->sample(terrain,cx,cz,data.sun);
        distance::forest(mesh,terrain,data,cx,cz,*band,seed,budget);
        distance::ground(mesh,data,*band,cx,cz);
        distance::join(mesh,terrain,data,cx,cz,previous.get(),*band);
        previous=std::move(band);
        from=to;
    }
    const float y=terrain.sea+.87f;
    auto water=[&](int xa,int za,int xb,int zb) {
        for(int x=xa;x<xb;x+=128) for(int z=za;z<zb;z+=128)
            distance::flat(mesh,8,cx+x,cz+z,cx+std::min(x+128,xb),cz+std::min(z+128,zb),y,1.f);
    };
    water(-extent,-extent,extent,-radius);
    water(-extent,radius,extent,extent);
    water(-extent,-radius,-radius,radius);
    water(radius,-radius,extent,radius);
}
} // namespace roots
