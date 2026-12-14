#pragma once
#include "world.hpp"
#include <raylib.h>
#include <rlgl.h>

namespace roots {

// Jeden towarzysz. Korzysta wyłącznie z odczytu bloków świata.
class Hedgehog {
    struct Part { Color color; Vector3 center, size; };
    struct Spine { float z, angle, radius, length; Color base, tip; };
    struct Tile { int x=0, y=0, z=0; };
    std::vector<Part> body, head, foot;
    std::vector<Spine> spines, cover;
    float scale, speed, follow, fear;
    Tile here, next;
    bool present=false, moving=false;
    float progress=0, yaw=0, wait=0, phase=0, curl=0, alarm=0, retry=0;
    uint32_t choice=0;

    static Color tint(Color c, float f) {
        return {static_cast<unsigned char>(c.r*f), static_cast<unsigned char>(c.g*f),
                static_cast<unsigned char>(c.b*f), 255};
    }

    // Różne tony ścian dają czytelne krawędzie bez obrysu. Wszystkie części
    // trafiają do wspólnego bufora rlgl, również po obrocie stawów.
    static void box(const Part& p) {
        const auto a=p.center, b=p.size;
        const float x=a.x-b.x/2, X=a.x+b.x/2, y=a.y-b.y/2, Y=a.y+b.y/2, z=a.z-b.z/2, Z=a.z+b.z/2;
        const Vector3 v[]={{x,y,z},{X,y,z},{X,Y,z},{x,Y,z},{x,y,Z},{X,y,Z},{X,Y,Z},{x,Y,Z}};
        auto face=[&](float light, int i,int j,int k,int l) {
            const auto c=tint(p.color,light);
            rlColor4ub(c.r,c.g,c.b,255);
            for(int n:{i,j,k,l}) rlVertex3f(v[n].x,v[n].y,v[n].z);
        };
        rlBegin(RL_QUADS);
        face(1,3,7,6,2); face(.61f,0,1,5,4);
        face(.91f,4,5,6,7); face(.75f,1,0,3,2);
        face(.84f,5,1,2,6); face(.72f,0,4,7,3);
        rlEnd();
    }

    static bool dry(World& w, Tile a) {
        if(a.y<1 || a.y>=Height || !w.solid(w.get(a.x,a.y-1,a.z))) return false;
        int id=w.get(a.x,a.y,a.z);
        return id!=8 && !w.solid(id);
    }

    static void quill(const Spine& q) {
        box({q.base,{0,q.length/2,0},{1.45f,q.length,1.35f}});
        box({q.tip,{0,q.length+.22f,0},{.93f,.6f,.87f}});
    }

    static void shadow(float x,float y,float z,float radius) {
        rlBegin(RL_TRIANGLES);
        for(int i=0;i<16;++i) {
            rlColor4ub(28,22,18,136);
            rlVertex3f(x,y,z);
            rlColor4ub(28,22,18,0);
            for(int j:{i,i+1}) {
                float a=j*PI/8;
                rlVertex3f(x+radius*std::sin(a),y,z+radius*std::cos(a));
            }
        }
        rlEnd();
    }

    // Po powrocie do świata poszukaj miejsca widocznego przed graczem.
    // Jeśli jeżyk został daleko w tyle, wraca poza polem widzenia.
    bool settle(World& w, const Player& p, bool behind) {
        for(int i=0;i<36;++i) {
            const float a=p.yaw+(behind ? PI : 0)+(i%2 ? 1 : -1)*(.28f+.17f*((i/2)%6));
            const float d=4.2f+i/12;
            int x=int(std::floor(p.x+std::sin(a)*d)), z=int(std::floor(p.z-std::cos(a)*d));
            for(int dy:{0,1,-1,2,-2,-3}) {
                Tile t{x,int(std::floor(p.y))+dy,z};
                if(!dry(w,t) || w.get(x,t.y,z)!=0) continue;
                here=next=t;
                yaw=std::atan2(p.x-x-.5f,p.z-z-.5f);
                progress=curl=alarm=0;
                wait=1.6f;
                moving=false;
                return true;
            }
        }
        return false;
    }

    void chooseStep(World& w, const Player& p, bool following) {
        float best=1e9f;
        for(auto [dx,dz]:{Key{1,0},Key{-1,0},Key{0,1},Key{0,-1}}) {
            for(int dy:{0,1,-1}) {
                Tile t{here.x+dx,here.y+dy,here.z+dz};
                if(!dry(w,t)) continue;
                if(dy>0 && w.solid(w.get(here.x,here.y+1,here.z))) continue;
                if(dy<0 && w.solid(w.get(t.x,here.y,t.z))) continue;
                float dist=std::hypot(p.x-t.x-.5f,p.z-t.z-.5f);
                if(dist<fear+.45f) continue;
                const float roll=randomAt(t.x,t.z,choice);
                float score=following ? dist+roll*.25f : roll+std::abs(dist-3.f)*.21f;
                if(score<best) { best=score; next=t; moving=true; }
                break;
            }
        }
        wait=following && moving ? 0 : .85f+1.6f*randomAt(here.x,here.z,choice);
        ++choice;
    }

public:
    Hedgehog() {
        const auto model=readJson("data/hedgehog.json");
        scale=model.at("scale"); speed=model.at("speed");
        follow=model.at("followDistance"); fear=model.at("curlDistance");
        check(scale>0 && scale<=.045f && speed>0 && speed<8 && fear>0 && follow>fear+1 && follow<16,
              "hedgehog.json - parametry jeżyka");
        auto color=[&](const std::string& name) {
            return GetColor(rgb(model.at("palette").at(name))<<8 | 255u);
        };
        // [kolor, środek XYZ, wymiary XYZ, opcjonalne odbicie w osi X].
        auto parts=[&](const char* key,std::vector<Part>& group) {
            for(const auto& item:model.at(key)) {
                check(item.size()==7 || item.size()==8,"hedgehog.json - niepoprawna część");
                Part part{color(item.at(0)),{item[1],item[2],item[3]},{item[4],item[5],item[6]}};
                group.push_back(part);
                if(item.size()==8 && item[7].get<bool>()) {
                    part.center.x*=-1;
                    group.push_back(part);
                }
            }
        };
        parts("body",body); parts("head",head); parts("foot",foot);
        const auto base=color("quill"), tip=color("tip");
        int row=0;
        auto rows=[&](const char* key, std::vector<Spine>& out, float angle) {
            for(const auto& ring:model.at(key)) {
                const int count=ring.at(2);
                check(count>=2 && count<=32 && row<32,"hedgehog.json - liczba kolców");
                for(int j=0;j<count;++j) {
                    float r=randomAt(row,j,574);
                    out.push_back({ring.at(0).get<float>()+r*.5f, angle*(2.f*j/(count-1)-1)+r*6,
                        ring.at(1), 1.8f+r, tint(base,.68f+.32f*r), tint(tip,.55f+.45f*r)});
                }
                ++row;
            }
        };
        rows("quillRows",spines,109);
        rows("curlRows",cover,40);
    }

    void reset() {
        present=moving=false;
        retry=phase=0;
        choice=0;
    }

    void tick(World& w,const Player& p,float dt) {
        dt=std::clamp(dt,0.f,.1f);
        phase+=dt;
        if(!present && (retry-=dt)>0) return;
        const float dx=p.x-here.x-.5f,dz=p.z-here.z-.5f;
        const float distance=std::hypot(dx,dz);
        if(!present || distance>21 || std::abs(p.y-here.y)>12 || !dry(w,here)) {
            present=settle(w,p,present);
            retry=1;
            return;
        }
        if(distance<fear && std::abs(p.y-here.y)<1.6f) alarm=1.1f;
        else alarm-=dt;
        curl=std::clamp(curl+(alarm>0 ? 5.f : -2.f)*dt,0.f,1.f);
        if(!moving && curl<=0 && (wait-=dt)<=0) chooseStep(w,p,distance>follow);
        float target=std::atan2(dx,dz);
        if(moving) {
            target=std::atan2(float(next.x-here.x),float(next.z-here.z));
            if(!dry(w,next)) { moving=false; progress=0; return; }
            progress+=dt*speed*(distance>follow ? 1.6f : 1.f);
            if(progress>=1) { here=next; progress=0; moving=false; }
        }
        yaw+=std::clamp(std::remainder(target-yaw,2*PI),-7*dt,7*dt)*(1-curl);
    }

    void draw() const {
        if(!present) return;
        // Przy progu najpierw podnieś łapki, przy zejściu opuść je za krawędzią.
        const int rise=next.y-here.y;
        const float t=progress;
        const float step=rise>0 ? std::min(t*4,1.f) : std::max(t*4-3,0.f);
        const float stride=rise ? std::clamp((t-(rise>0?.25f:0.f))/.75f,0.f,1.f) : t;
        const float gait=std::sin(t*4*PI)*(1-curl);
        const float breath=.12f*std::sin(phase*3.1f);
        const float x=here.x+.5f+(next.x-here.x)*stride,z=here.z+.5f+(next.z-here.z)*stride;
        if(!rise || !moving) shadow(x,here.y+.005f,z,9*scale);
        rlPushMatrix();
        rlTranslatef(x,here.y+rise*step,z);
        rlRotatef(yaw*RAD2DEG,0,1,0);
        rlScalef(scale,scale,scale);
        if(curl<1) for(float side:{-1.f,1.f}) for(float end:{-1.f,1.f}) {
            rlPushMatrix();
            const float swing=side*end*gait;
            rlTranslatef(3*side,2*curl+.6f*std::max(0.f,swing),end*4+swing);
            for(const auto& part:foot) box(part);
            rlPopMatrix();
        }
        rlTranslatef(0,breath+.23f*std::abs(gait),0);
        rlPushMatrix();
        rlTranslatef(0,-1.7f*curl,1.3f*curl);
        rlScalef(1,1+.12f*curl,1-.21f*curl);
        for(const auto& part:body) box(part);
        for(const auto& q:spines) {
            rlPushMatrix();
            rlTranslatef(0,6,q.z);
            rlRotatef(q.angle,0,0,1);
            rlTranslatef(0,q.radius-.75f,0);
            rlRotatef(-32+24*curl,1,0,0);
            quill(q);
            rlPopMatrix();
        }
        // Po schowaniu pyszczka przednie kolce osłaniają brzuch.
        if(curl>0) for(const auto& q:cover) {
            rlPushMatrix();
            rlTranslatef(q.angle*q.radius/40,q.z,2+1.9f*curl);
            rlRotatef(q.angle,0,1,0);
            rlRotatef(90+(6-q.z)*5,1,0,0);
            rlScalef(1.3f,curl,1.3f);
            quill(q);
            rlPopMatrix();
        }
        rlPopMatrix();
        if(curl<1) {
            rlTranslatef(0,5.3f-1.6f*curl,5-5*curl);
            rlRotatef(6+std::sin(phase*11)*4+72*curl,1,0,0);
            rlRotatef(std::sin(phase*2)*9,0,1,0);
            rlScalef(1-curl,1-curl,1-curl);
            for(const auto& part:head) box(part);
        }
        rlPopMatrix();
    }
};
} // namespace roots
