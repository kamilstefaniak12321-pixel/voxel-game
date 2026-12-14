#pragma once
#include "world.hpp"
#include "icon.hpp"
#include "horizon.hpp"
#include <raylib.h>
#include <raymath.h>
#include <cstring>

namespace roots {
inline Color colorOf(unsigned rgb) {
    return {uint8_t(rgb>>16),uint8_t(rgb>>8),uint8_t(rgb),255};
}

// Wszystkie tekstury leżą w atlasie z powtórzonym obrzeżem. Mipmapping
// nie miesza ziemi z sąsiednimi kaflami. Jedno wywołanie GPU na chunk.
struct Atlas {
    Texture2D texture{};
    std::vector<Icon> icons;
    Vector2 uv[256][3]{};
    float step;
    explicit Atlas(const Content& data) {
        std::map<std::string,int> names;
        for(const auto& m:data.materials) for(const auto* s:{&m.side,&m.top,&m.bottom})
            if(!names.count(*s)) names.emplace(*s,int(names.size()));
        int n=1;
        while (n*n<int(names.size())) n*=2;
        const int dim=n*128;
        step=64.f/dim;
        Image atlas=GenImageColor(dim,dim,BLANK);
        auto* pixel=static_cast<Color*>(atlas.data);
        std::vector<Texture2D> tiles(names.size());
        for(const auto& [name,index]:names) {
            Image image=LoadImage(("textures/"+name+".png").c_str());
            check(image.data && image.width==64 && image.height==64,"Wymagana tekstura 64x64: "+name);
            ImageFormat(&image,PIXELFORMAT_UNCOMPRESSED_R8G8B8A8);
            tiles[index]=LoadTextureFromImage(image);
            SetTextureFilter(tiles[index],TEXTURE_FILTER_POINT);
            SetTextureWrap(tiles[index],TEXTURE_WRAP_CLAMP);
            for (int y=0;y<128;++y) for (int x=0;x<128;++x) {
                int i=(index/n*128+y)*dim+index%n*128+x;
                pixel[i]=static_cast<Color*>(image.data)[((y+32)%64)*64+(x+32)%64];
            }
            UnloadImage(image);
        }
        for(size_t i=0;i<data.materials.size();++i) {
            const auto& m=data.materials[i];
            int face=0;
            for(const auto* s:{&m.side,&m.top,&m.bottom}) {
                int k=names.at(*s);
                uv[i][face++]={(k%n*128+32.f)/dim,(k/n*128+32.f)/dim};
            }
            icons.push_back({tiles[names.at(m.top)],tiles[names.at(m.side)]});
        }
        all=std::move(tiles);
        texture=LoadTextureFromImage(atlas);
        UnloadImage(atlas);
        GenTextureMipmaps(&texture);
        // W każdej skali pobieramy jeden piksel. Przy oddalaniu kamery
        // przejście między kolejnymi rozmiarami tekstury pozostaje płynne.
        SetTextureFilter(texture,TEXTURE_FILTER_POINT);
        rlTextureParameters(texture.id,RL_TEXTURE_MIN_FILTER,RL_TEXTURE_FILTER_NEAREST_MIP_LINEAR);
    }
    ~Atlas(){ for(auto t:all) UnloadTexture(t); UnloadTexture(texture); }
private:
    std::vector<Texture2D> all;
};

// Alfa atrybutu wierzchołka wybiera materiał w shaderze. Nie jest kryciem.
enum Layer : uint8_t {
    Block=0, Blade=60, Crown=90, Lake=128,
    DistantTop=253, DistantX=254, DistantZ=255
};
struct Geometry {
    const Content& data;
    std::vector<Vector3> pos;
    std::vector<Vector2> uv;
    std::vector<Color> colors;
    explicit Geometry(const Content& data,int capacity=0):data(data) {
        pos.reserve(capacity); uv.reserve(capacity); colors.reserve(capacity);
    }
    void vertex(Vector3 p,Vector2 t,Color col,float light,Layer type) {
        const auto channel=[&](uint8_t c){ return uint8_t(std::clamp(light,0.f,1.35f)*c/1.35f); };
        pos.push_back(p); uv.push_back(t);
        colors.push_back({channel(col.r),channel(col.g),channel(col.b),uint8_t(type)});
    }
    void tri(const Atlas& atlas,int id, Vector3 a,Vector3 b,Vector3 c,float sa,float sb,float sc) {
        const auto col=colorOf(data.materials[id].color);
        const Layer type=id==8 ? Lake : a.y==b.y && a.y==c.y ? DistantTop :
                         a.x==b.x && a.x==c.x ? DistantX : DistantZ;
        const Vector2 base=atlas.uv[id][type==DistantTop ? 1 : 0];
        vertex(a,base,col,sa,type); vertex(b,base,col,sb,type); vertex(c,base,col,sc,type);
    }
    void quad(const Atlas& atlas,int id,int face,const Vector3 (&p)[4],const float (&light)[4],Layer type) {
        const auto base=atlas.uv[id][face];
        for(int i:{0,1,2,0,2,3}) {
            Vector2 t{base.x+((i==1 || i==2)?atlas.step:0),base.y+(i<2?atlas.step:0)};
            if(type==Blade) t.y+=i>=2 ? 2 : 0;
            vertex(p[i],t,WHITE,light[i],type);
        }
    }
};

// UploadMesh zachowuje wskaźniki CPU. Po wysłaniu buforów do OpenGL
// odłączamy wektory tymczasowe, aby UnloadMesh zwalniał tylko zasoby GPU.
struct GpuMesh {
    Mesh mesh{};
    GpuMesh()=default;
    GpuMesh(const GpuMesh&)=delete;
    GpuMesh& operator=(const GpuMesh&)=delete;
    ~GpuMesh() { clear(); }
    void clear() {
        if(mesh.vboId) UnloadMesh(mesh);
        mesh={};
    }
    void upload(Geometry& g) {
        clear();
        mesh.vertexCount=int(g.pos.size());
        if(!mesh.vertexCount) return;
        mesh.triangleCount=mesh.vertexCount/3;
        mesh.vertices=&g.pos.front().x;
        mesh.texcoords=&g.uv.front().x;
        mesh.colors=&g.colors.front().r;
        UploadMesh(&mesh,false);
        mesh.vertices=nullptr; mesh.texcoords=nullptr; mesh.colors=nullptr;
    }
    void draw(::Material mat) const {
        if(mesh.vertexCount) DrawMesh(mesh,mat,MatrixIdentity());
    }
};

inline void plant(Geometry& g,const Atlas& atlas,int id,int x,int y,int z,float light) {
    const auto& m=g.data.materials[id];
    const float r=randomAt(x,z,817),scale=0.73f+0.46f*r;
    const float cx=x+0.3f+0.4f*randomAt(x,z,46),cz=z+0.3f+0.4f*randomAt(x,z,77);
    const float base=float(y)-0.02f,top=y+m.height*scale;
    float dx=std::cos(r*3.14f)*m.width*.5f*scale,dz=std::sin(r*3.14f)*m.width*.5f*scale;
    const float shade[]={light*0.52f,light*0.52f,light*1.13f,light*1.13f};
    for(int i=0;i<2;++i) {
        const Vector3 quad[]={{cx-dx,base,cz-dz},{cx+dx,base,cz+dz},{cx+dx,top,cz+dz},{cx-dx,top,cz-dz}};
        g.quad(atlas,id,0,quad,shade,Blade);
        std::swap(dx,dz); dx=-dx;
    }
}

inline void chunkMesh(Geometry& g,World& w,const Atlas& atlas,Key k) {
    constexpr int pad=24, stride=Size+2*pad;
    const int left=k.first*Size, top=k.second*Size;
    Stack* grid[stride*stride];
    for(int z=-pad;z<Size+pad;++z) for(int x=-pad;x<Size+pad;++x)
        grid[(z+pad)*stride+x+pad]=&w.stack(left+x,top+z);
    const auto sun=Vector3Normalize({g.data.sun[0],g.data.sun[1],g.data.sun[2]});
    for(int v=-5;v<Size+5;++v) for(int u=-5;u<Size+5;++u) {
        auto center=&grid[(v+pad)*stride+u+pad];
        auto& s=**center;
        // Cała korona trafia do siatki z pniem, nawet gdy gałęzie
        // przekraczają granicę z uproszczonym horyzontem.
        const bool inside=u>=0 && v>=0 && u<Size && v<Size;
        if(!inside && s.overhang.empty()) continue;
        const int x=left+u,z=top+v;
        auto at=[&](int a,int y,int b)->int {
            return y<0 ? 3 : y>=Height ? 0 : center[b*stride+a]->cells[y];
        };
        // Cień z kierunku słońca i przyciemnienie pod koronami. Zmienia się
        // dopiero po przebudowie, bez dodatkowego renderowania co klatkę.
        int shadow=-Height;
        for(int i=1;i<=pad-5;++i) {
            int dx=int(std::round(sun.x*i)),dz=int(std::round(sun.z*i));
            auto& caster=*center[dx+dz*stride];
            int h=caster.high;
            while(h>0 && !w.solid(caster.cells[h])) --h;
            shadow=std::max(shadow,h-int(std::round(sun.y*i)));
        }
        int low=std::min({s.low-1,center[-1]->low,center[1]->low,center[stride]->low,center[-stride]->low});
        bool canopy=false;
        for(int y=s.high;y>=std::max(0,low);--y) {
            int id=s.cells[y];
            if(!id) continue;
            const auto owner=s.overhang.find(y);
            if(owner==s.overhang.end() ? !inside : owner->second!=k) continue;
            const auto& m=g.data.materials[id];
            const bool water=id==8;
            float light=0.97f+randomAt(x,z,201)*0.07f;
            if(y<=shadow) light*=0.69f;
            else if(canopy) light*=0.79f;
            if(m.height>0) { plant(g,atlas,id,x,y,z,light); continue; }
            if(w.solid(id)) canopy=true;
            const float X=float(x),Y=float(y),Z=float(z);
            const float H=water && at(0,y+1,0)!=8 ? .87f : 1.f;
            const Vector3 corners[]={{X,Y,Z},{X+1,Y,Z},{X+1,Y,Z+1},{X,Y,Z+1},
                                     {X,Y+H,Z},{X+1,Y+H,Z},{X+1,Y+H,Z+1},{X,Y+H,Z+1}};
            static constexpr int faces[][7]={{0,1,0,7,6,5,4},{0,-1,0,0,1,2,3},{0,0,1,3,2,6,7},
                                             {1,0,0,2,1,5,6},{0,0,-1,1,0,4,5},{-1,0,0,0,3,7,4}};
            for(int f=0;f<6;++f) {
                const auto& face=faces[f];
                const int dx=face[0],dy=face[1],dz=face[2];
                int adj=at(dx,y+dy,dz);
                if(water ? (adj==8 || w.solid(adj)) :
                   (w.solid(adj) && (adj==id || !g.data.materials[adj].leaf))) continue;
                float direct=std::max(0.f,sun.x*dx+sun.y*dy+sun.z*dz);
                float factor=light*(0.68f+0.48f*direct+0.12f*dy);
                Vector3 p[4]; float l[4];
                for(int j=0;j<4;++j) {
                    auto point=p[j]=corners[face[j+3]];
                    int a=point.x==X ? -1 : 1,b=point.y==Y ? -1 : 1,c=point.z==Z ? -1 : 1;
                    auto occ=[&](int ox,int oy,int oz) { return int(w.solid(at(ox,y+oy,oz))); };
                    int occlusion;
                    if(dy) occlusion=occ(a,dy,0)+occ(0,dy,c)+occ(a,dy,c);
                    else if(dx) occlusion=occ(dx,b,0)+occ(dx,0,c)+occ(dx,b,c);
                    else occlusion=occ(a,0,dz)+occ(0,b,dz)+occ(a,b,dz);
                    l[j]=factor*(1-occlusion*0.105f);
                }
                g.quad(atlas,id,f==0?1:f==1?2:0,p,l,water?Lake:m.leaf?Crown:Block);
            }
        }
    }
}
} // namespace roots
