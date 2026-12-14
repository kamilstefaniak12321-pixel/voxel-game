#include "../engine/mesh.hpp"
#include <cassert>
#include <cstdio>

using namespace roots;

// Powiększ każdą powierzchnię czterokrotnie. Każdy kwadrat 4 × 4
// powinien mieć dokładnie kolor piksela PNG, również przy brzegu kafla.
static void verify(RenderTexture2D target,Texture2D texture,Vector2 uv,const std::string& name) {
    Image source=LoadImage(("textures/"+name+".png").c_str());
    assert(source.data && source.width==64 && source.height==64);
    BeginTextureMode(target);
    rlDisableColorBlend();
    DrawTexturePro(texture,{uv.x*texture.width,uv.y*texture.height,64,64},
                   {0,0,256,256},{},0,WHITE);
    EndTextureMode();
    rlEnableColorBlend();

    Image result=LoadImageFromTexture(target.texture);
    assert(result.data && result.width==256 && result.height==256);
    for(int y=0;y<256;++y) for(int x=0;x<256;++x) {
        const auto expected=GetImageColor(source,x/4,y/4);
        const auto actual=GetImageColor(result,x,255-y);
        if(ColorToInt(expected)!=ColorToInt(actual)) {
            std::fprintf(stderr,"%s: (%d,%d) %08x != %08x\n",name.c_str(),x,y,
                         unsigned(ColorToInt(actual)),unsigned(ColorToInt(expected)));
            assert(false);
        }
    }
    UnloadImage(result);
    UnloadImage(source);
}

int main() {
    SetConfigFlags(FLAG_WINDOW_HIDDEN);
    InitWindow(256,256,"Various Roots - pixels");
    assert(IsWindowReady());
    {
        const Content data;
        const Atlas atlas(data);
        auto target=LoadRenderTexture(256,256);
        for(size_t i=0;i<data.materials.size();++i) {
            const auto& m=data.materials[i];
            verify(target,atlas.texture,atlas.uv[i][0],m.side);
            verify(target,atlas.texture,atlas.uv[i][1],m.top);
            verify(target,atlas.texture,atlas.uv[i][2],m.bottom);
            verify(target,atlas.icons[i].side,{},m.side);
            verify(target,atlas.icons[i].top,{},m.top);
        }
        UnloadRenderTexture(target);
    }
    CloseWindow();
}
