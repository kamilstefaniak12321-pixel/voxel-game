#pragma once
#include <raylib.h>
#include <rlgl.h>

namespace roots {
// Miniatura korzysta z tych samych trzech ścian co blok na mapie.
struct Icon {
    Texture2D top,side;
    void draw(Rectangle r,bool enabled) const {
        auto face=[&](Texture2D texture,int light,Vector2 a,Vector2 b,Vector2 c,Vector2 d) {
            unsigned char tint=static_cast<unsigned char>(enabled?light:light*.79f);
            rlSetTexture(texture.id);
            rlBegin(RL_QUADS);
            rlColor4ub(tint,tint,tint,enabled?255:154);
            rlTexCoord2f(0,0); rlVertex2f(a.x,a.y);
            rlTexCoord2f(0,1); rlVertex2f(b.x,b.y);
            rlTexCoord2f(1,1); rlVertex2f(c.x,c.y);
            rlTexCoord2f(1,0); rlVertex2f(d.x,d.y);
            rlEnd();
        };
        auto point=[&](float x,float y){ return Vector2{r.x+x*r.width,r.y+y*r.height}; };
        auto a=point(.5f,0),b=point(.02f,.22f),c=point(.5f,.45f),d=point(.98f,.22f);
        auto e=point(.02f,.76f),f=point(.5f,1),g=point(.98f,.76f);
        face(top,255,a,b,c,d);
        face(side,179,b,e,f,c);
        face(side,219,c,f,g,d);
        rlSetTexture(0);
    }
};
} // namespace roots
