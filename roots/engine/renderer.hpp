#pragma once
#include "landscape.hpp"
#include "hedgehog.hpp"
#include <rlgl.h>
#include <future>
#include <chrono>

namespace roots {
inline Vector3 vecColor(unsigned rgb) {
    auto c=colorOf(rgb);
    return {c.r/255.f,c.g/255.f,c.b/255.f};
}

struct Renderer {
    const Content& data;
    Atlas atlas;
    Shader land{},sky{};
    ::Material material{};
    RenderTexture2D lake{};
    std::unique_ptr<LandscapeView> mountains,uploading;
    std::unique_ptr<Landscape> staging;
    Hedgehog hedgehog;
    std::map<Key,GpuMesh> chunks;
    Key center{},target{};
    std::future<std::unique_ptr<Landscape>> pending;
    float sea=0;
    bool ready=false;
    Vector3 sun;
    float daylight=1, sunset=0;

    explicit Renderer(const Content& data):data(data),atlas(data) {
        land=LoadShader("shaders/land.vs","shaders/land.fs");
        sky=LoadShader(nullptr,"shaders/sky.fs");
        check(land.id && sky.id && land.id!=rlGetShaderIdDefault() && sky.id!=rlGetShaderIdDefault(),
              "Błąd shaderów. Sprawdź folder shaders i obsługę OpenGL 3.3.");
        material=LoadMaterialDefault();
        material.shader=land;
        material.maps[MATERIAL_MAP_DIFFUSE].texture=atlas.texture;
        land.locs[SHADER_LOC_MAP_SPECULAR]=GetShaderLocation(land,"reflection");
        sun=Vector3Normalize({data.sun[0],data.sun[1],data.sun[2]});
        rlSetClipPlanes(.07,4096);
    }
    ~Renderer() {
        if(pending.valid()) pending.wait();
        UnloadShader(land); UnloadShader(sky);
        if(lake.id) UnloadRenderTexture(lake);
        MemFree(material.maps);
    }

    void reset() {
        hedgehog.reset();
        if(pending.valid()) (void)pending.get();
        chunks.clear();
        mountains.reset();
        staging.reset();
        uploading.reset();
        ready=false;
    }

    void update(World& world,Key here) {
        using namespace std::chrono_literals;
        const int radius=data.radius;
        if(!pending.valid() && !staging && (!ready || center!=here)) {
            target=here;
            auto terrain=world.terrain;
            sea=terrain.sea+.87f;
            pending=std::async(std::launch::async,[this,here,terrain,key=world.key,radius]{
                auto g=std::make_unique<Landscape>(data,atlas,here.first*Size+Size/2,here.second*Size+Size/2);
                horizon(*g,terrain,key,g->cx,g->cz,radius*Size+Size/2,data.extent,data);
                return g;
            });
        }
        auto build=[&](Key k) {
            Geometry g(data,20000);
            chunkMesh(g,world,atlas,k);
            chunks[k].upload(g);
        };
        // Przy przekraczaniu granicy zbuduj po dwa nowe chunki na klatkę.
        // Zachowaj poprzedni komplet do chwili, gdy nowy horyzont jest gotowy.
        if(pending.valid() || staging) {
            int remain=ready ? 2 : 100;
            bool complete=true;
            for(int z=-radius;z<=radius;++z) for(int x=-radius;x<=radius;++x) {
                Key k{target.first+x,target.second+z};
                if(chunks.count(k)) continue;
                if(!remain) { complete=false; break; }
                build(k); --remain;
            }
            if(pending.valid() && (!ready || pending.wait_for(0ms)==std::future_status::ready)) {
                staging=pending.get();
                uploading=std::make_unique<LandscapeView>();
            }
            if(staging && uploading->upload(*staging,!ready) && complete) {
                mountains=std::move(uploading);
                staging.reset();
                center=target;
                ready=true;
                for(auto it=chunks.begin();it!=chunks.end();) {
                    if(!visible(it->first)) it=chunks.erase(it);
                    else ++it;
                }
                world.trim(center,radius);
            }
        }
        for(auto k:world.dirty) if(chunks.count(k)) build(k);
        world.dirty.clear();
    }

    bool visible(Key k) const {
        return std::abs(k.first-center.first)<=data.radius && std::abs(k.second-center.second)<=data.radius;
    }
    static void uniform(Shader shader,const char* name, Vector3 v) {
        SetShaderValue(shader,GetShaderLocation(shader,name),&v,SHADER_UNIFORM_VEC3);
    }
    static void viewport(Shader shader,int w,int h) {
        Vector2 v{float(w),float(h)};
        SetShaderValue(shader,GetShaderLocation(shader,"viewport"),&v,SHADER_UNIFORM_VEC2);
    }
    static void scalar(Shader shader,const char* name,float v) {
        SetShaderValue(shader,GetShaderLocation(shader,name),&v,SHADER_UNIFORM_FLOAT);
    }
    void pass(Vector3 eye,Vector3 dir,float fov,float time,int width,int height,int mirror,const Hit& hit) {
        ClearBackground(colorOf(data.horizonColor));
        const auto right=Vector3Normalize(Vector3CrossProduct(dir,{0,1,0}));
        const auto up=Vector3CrossProduct(right,dir);
        const float h=std::tan(fov*DEG2RAD*.5f);
        viewport(sky,width,height);
        uniform(sky,"forward",dir); uniform(sky,"rightRay",Vector3Scale(right,h*width/height));
        uniform(sky,"upRay",Vector3Scale(up,h)); uniform(sky,"sun",sun);
        uniform(sky,"zenith",vecColor(data.zenith)); uniform(sky,"horizon",vecColor(data.horizonColor));
        scalar(sky,"time",time);
        scalar(sky,"daylight",daylight); scalar(sky,"sunset",sunset);
        BeginShaderMode(sky);
        DrawRectangle(0,0,width,height,WHITE);
        EndShaderMode();

        viewport(land,width,height);
        uniform(land,"eye",eye); uniform(land,"haze",vecColor(data.haze));
        uniform(land,"horizon",vecColor(data.horizonColor)); uniform(land,"sun",sun);
        uniform(land,"atlas",{atlas.uv[8][1].x,atlas.uv[8][1].y,atlas.step});
        scalar(land,"time",time); scalar(land,"sea",sea); scalar(land,"extent",float(data.extent));
        scalar(land,"daylight",daylight); scalar(land,"sunset",sunset);
        SetShaderValue(land,GetShaderLocation(land,"mirror"),&mirror,SHADER_UNIFORM_INT);
        material.maps[MATERIAL_MAP_SPECULAR].texture=mirror?Texture2D{}:lake.texture;
        Camera3D cam{eye,Vector3Add(eye,Vector3Scale(dir,32)),{0,1,0},fov,CAMERA_PERSPECTIVE};
        BeginMode3D(cam);
        rlDisableBackfaceCulling();
        for(auto& [k,mesh]:chunks) {
            if(!visible(k)) continue;
            const float dx=k.first*Size+16-eye.x,dz=k.second*Size+16-eye.z;
            // Płaszczyzny boczne w poziomie. Przy stromym pochyleniu
            // kamery nie pomijamy nawet bardzo wysokich fragmentów.
            if(std::abs(dir.y)<.22f && dx*dir.x+dz*dir.z<-37.f) continue;
            mesh.draw(material);
        }
        mountains->draw(material,eye,dir,right,up,h*width/height,h);
        rlEnableBackfaceCulling();
        if(!mirror) hedgehog.draw();
        if(!mirror && hit.id) DrawCubeWires({hit.x+.5f,hit.y+.5f,hit.z+.5f},
            1.005f,1.005f,1.005f,{255,246,195,220});
        EndMode3D();
    }
    void draw(World& world,const Player& p,const Hit& hit,bool title,float t,float hour) {
        update(world,chunkOf(int(std::floor(p.x)),int(std::floor(p.z))));
        const float elevation=-std::cos(hour*PI/12.f);
        daylight=std::clamp(.49f+elevation*1.72f,0.f,1.f);
        sunset=std::max(0.f,1.f-std::abs(elevation-.08f)*3.1f);
        sun=Vector3Normalize({data.sun[0],std::max(.03f,std::abs(elevation))*data.sun[1]*1.26f,data.sun[2]});
        int w=GetRenderWidth(),h=GetRenderHeight();
        if(w<4 || h<4) return;
        if(lake.texture.width!=w || lake.texture.height!=h) {
            if(lake.id) UnloadRenderTexture(lake);
            lake=LoadRenderTexture(w,h);
            SetTextureFilter(lake.texture,TEXTURE_FILTER_POINT);
        }
        const float pitch=title ? .065f : p.pitch;
        const float yaw=p.yaw+(title ? -.12f+.035f*std::sin(t*.084f) : 0);
        const float fov=title ? 55.f : data.fov;
        const Vector3 dir{std::sin(yaw)*std::cos(pitch),std::sin(pitch),-std::cos(yaw)*std::cos(pitch)};
        Vector3 eye{p.x,p.eye()+(title ? 1.25f : 0.f),p.z};
        // Nad wodą tafla może zajmować tylko część obrazu poniżej linii
        // horyzontu. W odbiciu jest to górny pas, z zapasem na fale (1,6%).
        const float waterLine=.5f-.5f*std::tan(pitch)/std::tan(fov*DEG2RAD*.5f);
        const int rows=eye.y<=sea ? h : int(std::ceil(h*std::clamp(waterLine+.02f,0.f,1.f)));
        if(rows>0) {
            BeginTextureMode(lake);
            BeginScissorMode(0,0,w,rows);
            pass({eye.x,2*sea-eye.y,eye.z},{dir.x,-dir.y,dir.z},fov,t,w,h,1,{});
            EndScissorMode();
            EndTextureMode();
        }
        pass(eye,dir,fov,t,w,h,0,hit);
    }
};
} // namespace roots
