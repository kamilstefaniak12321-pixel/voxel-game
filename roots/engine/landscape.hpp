#pragma once
#include "mesh.hpp"

namespace roots {

// Dzielimy geometrię w tle, aby główny wątek mógł wysyłać na kartę
// po kilka fragmentów i pomijać te całkowicie poza polem widzenia.
struct Landscape {
    static constexpr int count=36;
    struct Part {
        Geometry geometry;
        BoundingBox bounds{};
        explicit Part(const Content& data):geometry(data,32000) {}
        void include(Vector3 v) {
            bounds.min=Vector3Min(bounds.min,v);
            bounds.max=Vector3Max(bounds.max,v);
        }
    };
    const Atlas& atlas;
    int cx,cz;
    std::vector<Part> parts;

    Landscape(const Content& data,const Atlas& atlas,int cx,int cz):atlas(atlas),cx(cx),cz(cz) {
        parts.reserve(count);
        for(int i=0;i<count;++i) parts.emplace_back(data);
    }
    static int region(float v) {
        if(v<0) return v< -640?0:v< -224?1:2;
        return v<224?3:v<640?4:5;
    }
    void tri(int id,Vector3 a,Vector3 b,Vector3 c,float sa,float sb,float sc) {
        auto& p=parts[region(a.z-cz)*6+region(a.x-cx)];
        if(p.geometry.pos.empty()) p.bounds={a,a};
        p.include(a); p.include(b); p.include(c);
        p.geometry.tri(atlas,id,a,b,c,sa,sb,sc);
    }
};

struct LandscapeView {
    std::array<GpuMesh,Landscape::count> meshes;
    std::array<BoundingBox,Landscape::count> bounds;
    int next=0;
    bool upload(Landscape& scene,bool firstFrame) {
        // Pierwsza klatka potrzebuje od razu całego terenu. Przy kolejnym
        // przejściu między chunkami poprzednia siatka wciąż jest widoczna.
        int remaining=240000;
        while(next<Landscape::count && (firstFrame || remaining>0)) {
            auto& part=scene.parts[next];
            remaining-=int(part.geometry.pos.size());
            bounds[next]=part.bounds;
            meshes[next].upload(part.geometry);
            ++next;
        }
        return next==Landscape::count;
    }
    void draw(::Material material,Vector3 eye,Vector3 dir,Vector3 right,Vector3 up,
              float tanX,float tanY) const {
        // Dla każdej płaszczyzny wystarczy sprawdzić narożnik najdalej
        // w jej kierunku. Widok w wodzie korzysta z osobnej kamery.
        const Vector3 x=Vector3Scale(dir,tanX),y=Vector3Scale(dir,tanY);
        const Vector3 planes[]={Vector3Add(x,right),Vector3Subtract(x,right),
                                Vector3Add(y,up),Vector3Subtract(y,up)};
        for(int i=0;i<next;++i) {
            if(!meshes[i].mesh.vertexCount) continue;
            const auto& b=bounds[i];
            bool outside=false;
            for(Vector3 n:planes) {
                Vector3 p{n.x>0?b.max.x:b.min.x,n.y>0?b.max.y:b.min.y,n.z>0?b.max.z:b.min.z};
                if(Vector3DotProduct(n,Vector3Subtract(p,eye))< -1.f) { outside=true; break; }
            }
            if(!outside) meshes[i].draw(material);
        }
    }
};
} // namespace roots
