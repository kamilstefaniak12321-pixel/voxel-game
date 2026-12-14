#pragma once
#include "world.hpp"
#include <raylib.h>

namespace roots::distance {

// Te same wysokości co w World::grow. Łączymy sąsiednie warstwy korony
// w większe bryły, zachowując położenie pnia i czubka na siatce bloków.
template<class Mesh>
void tree(Mesh& mesh, const TreeModel& model, int x, int y, int z,
          float distance, uint32_t seed, int& budget) {
    const int height=model.low+int(randomAt(x,z,seed+5)*(model.high-model.low+1));
    const int depth=std::min(height-2,int(model.crown.size()));
    const int tiers=std::min(depth,distance<240 ? 5 : distance<600 ? 2 : 1);
    // Pień ma cztery boki. Każde piętro ma boki i górę, dolne też spód.
    const int cost=8+10*tiers+(distance<600 ? 2 : 0);
    if(tiers<1 || budget<cost) return;
    budget-=cost;

    auto block=[&](int id,int bottom,int top,int left,int right,int back,int front,
                   float light,bool cap,bool underside) {
        const float u=float(x-left), v=float(x+1+right);
        const float s=float(z-back), t=float(z+1+front);
        const float a=float(bottom), b=float(top);
        const Vector3 p[]={{u,a,s},{v,a,s},{v,a,t},{u,a,t},{u,b,s},{v,b,s},{v,b,t},{u,b,t}};
        auto quad=[&](int i,int j,int k,int l,float low,float high) {
            mesh.tri(id,p[i],p[j],p[k],low,low,high);
            mesh.tri(id,p[i],p[k],p[l],low,high,high);
        };
        quad(1,0,4,5,light*.69f,light*.78f);
        quad(2,1,5,6,light*.89f,light*1.03f);
        quad(3,2,6,7,light*.78f,light*.94f);
        quad(0,3,7,4,light*.63f,light*.74f);
        if(cap) quad(4,7,6,5,light*1.07f,light*1.07f);
        if(underside) quad(0,1,2,3,.54f,.54f);
    };

    const int peak=y+height+1;
    block(model.trunk,y,peak-depth,0,0,0,0,.81f,false,false);
    const float tint=.92f+.13f*randomAt(x,z,seed+91);
    int start=0;
    for(int i=0;i<tiers;++i) {
        // Blisko zostaw pojedynczą warstwę na czubku. Z dalszych pięter
        // bierzemy średni promień i część szerokości najdłuższych gałęzi.
        const int end=tiers>2 ? 1+i*(depth-1)/(tiers-1) : (i+1)*depth/tiers;
        float sum=0, widest=0;
        for(int j=start;j<end;++j) {
            sum+=model.crown[j];
            widest=std::max(widest,model.crown[j]);
        }
        const float radius=.65f*sum/(end-start)+.35f*widest;
        auto reach=[&](uint32_t side) {
            const float edge=(randomAt(x,z,seed+177*start+side)-.58f)*model.rough;
            return std::max(0,int(radius+edge+.25f));
        };
        const float light=tint-.09f*start/depth;
        block(model.leaves,peak-end,peak-start,reach(13),reach(27),reach(47),reach(61),
              light,true,distance<600 && end==depth);
        start=end;
    }
}
} // namespace roots::distance
