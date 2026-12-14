#pragma once
#include "content.hpp"
#include "terrain.hpp"
#include "player.hpp"
#include <memory>

namespace roots {
constexpr int Size=32, Height=512;
using Key=std::pair<int,int>;
inline int floorDiv(int n, int d=Size) { return n/d-(n%d<0); }
inline Key chunkOf(int x,int z) { return {floorDiv(x),floorDiv(z)}; }
inline uint32_t mixBits(uint32_t n) {
    n ^= n >> 16; n *= 0x7feb352du; n ^= n >> 15; n *= 0x846ca68bu;
    return n^(n>>16);
}
inline float randomAt(int x,int z,uint32_t k) {
    return float(mixBits((uint32_t(x)*73856093u ^ uint32_t(z)*19349663u) + k)>>8)/16777216.f;
}
inline uint32_t seedNumber(const std::string& seed) {
    uint32_t hash=2166136261u;
    for (unsigned char c:seed) hash=(hash^c)*16777619u;
    return hash;
}

// Obie siatki losują ten sam pień w danym polu i ten sam gatunek.
inline Key treeSite(int gx,int gz,int spacing,uint32_t key) {
    return {gx*spacing+int(randomAt(gx,gz,key+1)*spacing),
            gz*spacing+int(randomAt(gx,gz,key+2)*spacing)};
}
inline const TreeModel* treeModel(const Content& data,const Column& soil,int sea,
                                  int x,int z,uint32_t key) {
    if((soil.surface!=1 && soil.surface!=7) || soil.height<=sea+1 ||
       randomAt(x,z,key+3)>0.035f+soil.forest*0.88f) return nullptr;
    int roll=int(randomAt(x,z,key+4)*data.weights);
    for(const auto& t:data.trees) if((roll-=t.weight)<0) return &t;
    return nullptr;
}

struct Stack {
    uint8_t cells[Height]{};
    std::map<int,Key> overhang;
    int low=Height, high=-1, ground=0;
    void put(int y,int id) {
        if (y<0 || y>=Height) return;
        cells[y]=uint8_t(id);
        high=std::max(high,y);
        low=std::min(low,y);
    }
};
struct Chunk { Stack columns[Size*Size]; };

// Słownik zmian jest trwały. Zrekonstruowane chunki żyją tylko wokół gracza.
class World {
    const Content& data;
    std::map<Key,std::unique_ptr<Chunk>> cache;

    void grow(Chunk& c,int left,int top) {
        if (!data.weights) return;
        const int d=data.spacing;
        // Margines obejmuje wszystkie korony sąsiadów. Współrzędne losowań są
        // globalne, więc kolejność wczytywania sąsiednich chunków nie ma znaczenia.
        for(int gz=floorDiv(top-6,d);gz<=floorDiv(top+Size+5,d);++gz)
        for(int gx=floorDiv(left-6,d);gx<=floorDiv(left+Size+5,d);++gx) {
            auto [x,z]=treeSite(gx,gz,d,key);
            const auto soil=terrain.sample(x,z);
            const auto* model=treeModel(data,soil,terrain.sea,x,z,key);
            if(!model) continue;
            const auto& t=*model;
            const int h=t.low+int(randomAt(x,z,key+5)*(t.high-t.low+1));
            const int base=soil.height+1;
            for(int i=0;i<int(t.crown.size()) && h-i>=3;++i) {
                const int y=base+h-i;
                const float r=t.crown[i];
                const int end=int(std::ceil(r));
                for(int dz=-end;dz<=end;++dz) for(int dx=-end;dx<=end;++dx) {
                    const int u=x+dx-left,v=z+dz-top;
                    if(u<0 || v<0 || u>=Size || v>=Size || y>=Height) continue;
                    const float taper=(randomAt(x+dx,z+dz,key+177*i)-0.58f)*t.rough;
                    if(dx*dx+dz*dz>(r+taper)*(r+taper)) continue;
                    auto& s=c.columns[v*Size+u];
                    if(!solid(s.cells[y])) {
                        s.put(y,t.leaves);
                        if(chunkOf(x,z)!=chunkOf(left,top)) s.overhang[y]=chunkOf(x,z);
                    }
                }
            }
            if(x>=left && x<left+Size && z>=top && z<top+Size) {
                Stack& s=c.columns[(z-top)*Size+(x-left)];
                for(int i=0;i<h-1;++i) {
                    s.put(base+i,t.trunk);
                    s.overhang.erase(base+i);
                }
            }
        }
    }

    void generate(Chunk& c, Key pos) {
        int left=pos.first*Size, top=pos.second*Size;
        for(int i=0;i<Size*Size;++i) {
            int x=left+i%Size,z=top+i/Size;
            const auto col=terrain.sample(x,z);
            auto& s=c.columns[i];
            const int y=col.height;
            s.ground=y;
            std::fill_n(s.cells,y+1,3);
            int sub=(col.surface==1 || col.surface==7) ? 2 : col.surface==5 ? 3 : col.surface;
            s.cells[y-2]=s.cells[y-1]=uint8_t(sub);
            s.put(y,col.surface);
            for(int h=y+1;h<=terrain.sea;++h) s.put(h,8);
            if(y>terrain.sea) for(const auto& p:data.plants) {
                if(y<=terrain.sea+p.maxSeaOffset && col.forest>=p.minForest &&
                   p.ground.count(col.surface) && randomAt(x,z,key+731*p.id)<p.chance) {
                    s.put(y+1,p.id); break;
                }
            }
        }
        grow(c,left,top);
        if(auto it=edits.find(pos);it!=edits.end())
            for(auto [cell,id]:it->second) {
                auto& s=c.columns[cell/Height];
                s.put(cell%Height,id);
                s.overhang.erase(cell%Height);
            }
    }

public:
    Terrain terrain;
    const uint32_t key;
    std::map<Key,std::map<int,int>> edits;
    std::set<Key> dirty;

    World(const Content& d,const std::string& seed):data(d),key(seedNumber(seed)) {
        terrain.configure(d.terrain.data());
        terrain.seed(key);
    }
    bool solid(int id) const { return data.materials[id].solid; }
    bool placeable(int id) const { return data.materials[id].placeable; }

    Stack& stack(int x,int z) {
        auto pos=chunkOf(x,z);
        auto& chunk=cache[pos];
        if(!chunk) {
            chunk=std::make_unique<Chunk>();
            generate(*chunk,pos);
        }
        return chunk->columns[(z-pos.second*Size)*Size+x-pos.first*Size];
    }
    void clearCache() { cache.clear(); }
    void trim(Key center,int radius) {
        for(auto it=cache.begin();it!=cache.end();) {
            if(std::abs(it->first.first-center.first)>radius+1 ||
               std::abs(it->first.second-center.second)>radius+1) it=cache.erase(it);
            else ++it;
        }
    }
    int get(int x,int y,int z) {
        if(y<0) return 3;
        if(y>=Height) return 0;
        return stack(x,z).cells[y];
    }
    bool set(int x,int y,int z,int id) {
        if(y<=0 || y>=Height || id<0 || size_t(id)>=data.materials.size()) return false;
        int old=get(x,y,z);
        if(old==id) return false;
        auto& s=stack(x,z);
        auto pos=chunkOf(x,z);
        const int offset=((z-pos.second*Size)*Size+x-pos.first*Size)*Height;
        edits[pos][offset+y]=id;
        s.put(y,id);
        s.overhang.erase(y);
        if(!solid(id) && y+1<Height && data.materials[s.cells[y+1]].height>0) {
            s.put(y+1,0); edits[pos][offset+y+1]=0;
        }
        for(int dz:{-6,0,6}) for(int dx:{-6,0,6})
            dirty.insert(chunkOf(x+dx,z+dz));
        return true;
    }

    void start(Player& player) {
        int startX=data.spawnX,startZ=data.spawnZ;
        // Poszukaj wolnego, suchego miejsca. Na oceanicznym ziarnie
        // przeszukaj najpierw bliskie otoczenie, potem szerszy obszar.
        for(int i=0;i<4096;++i) {
            const int step=1+i/64;
            const int x=startX+int(std::sin(i*2.4)*std::sqrt(float(i))*step);
            const int z=startZ+int(std::cos(i*2.4)*std::sqrt(float(i))*step);
            const auto c=terrain.sample(x,z);
            if(c.height<=terrain.sea || c.height>terrain.sea+135) continue;
            if(!solid(get(x,c.height,z)) || solid(get(x,c.height+1,z)) || solid(get(x,c.height+2,z))) continue;
            player.spawn(x+.5f,float(c.height+1),z+.5f,data.heading*.017453293f,data.pitch*.017453293f);
            return;
        }
        int y=std::max(terrain.sea,stack(startX,startZ).high)+1;
        player.spawn(startX+.5f,float(y),startZ+.5f,0,0);
    }
};
} // namespace roots
