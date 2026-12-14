#pragma once
#include "renderer.hpp"
#include "save.hpp"
#include "ui.hpp"
#include <iostream>
#include <tuple>

namespace roots {
inline Font fontFor(bool title) {
    std::vector<int> glyphs;
    for(int i=32;i<127;++i) glyphs.push_back(i);
    for(char32_t c:std::u32string(U"ąęłżźćśńóĄĘŁŻŹĆŚŃÓ×„”–—…")) glyphs.push_back(int(c));
    std::vector<std::string> paths;
#if defined(_WIN32)
    auto win=std::getenv("WINDIR");
    std::string dir=std::string(win?win:"C:/Windows")+"/Fonts/";
    paths={dir+(title?"georgia.ttf":"segoeui.ttf"),dir+"arial.ttf"};
#else
    paths={std::string("/usr/share/fonts/truetype/dejavu/DejaVu")+(title?"Serif.ttf":"Sans.ttf"),
           "/System/Library/Fonts/Supplemental/Arial.ttf"};
#endif
    for(auto& path:paths) if(FileExists(path.c_str())) {
        Font f=LoadFontEx(path.c_str(),title?128:48,glyphs.data(),int(glyphs.size()));
        if(f.texture.id && f.texture.id!=GetFontDefault().texture.id) {
            SetTextureFilter(f.texture,TEXTURE_FILTER_BILINEAR); return f;
        }
    }
    return GetFontDefault();
}

class Audio {
    std::map<std::string,Sound> sounds;
    float stride=0;
public:
    explicit Audio(bool active) {
        if(active) InitAudioDevice();
    }
    ~Audio() {
        if(!IsAudioDeviceReady()) return;
        for(auto& [key,sound]:sounds) if(sound.frameCount) UnloadSound(sound);
        CloseAudioDevice();
    }
    void play(const Material& m,const std::string& action,float volume) {
        if(!IsAudioDeviceReady()) return;
        auto name="sounds/blocks/"+action+"_"+m.sound+"_"+std::to_string(GetRandomValue(1,3))+".ogg";
        if(!sounds.count(name)) sounds[name]=LoadSound(name.c_str());
        auto s=sounds[name];
        if(s.frameCount) {
            SetSoundVolume(s,volume);
            SetSoundPitch(s,GetRandomValue(95,105)/100.f);
            PlaySound(s);
        }
    }
    void step(Session& s,float delta) {
        const auto& p=s.player;
        if(!p.grounded || (stride+=delta)<1.85f) return;
        stride=0;
        int id=s.world.get(int(std::floor(p.x)),int(std::floor(p.y-.05f)),int(std::floor(p.z)));
        if(id) play(s.data.materials[id],"step",.27f);
    }
};

class Game {
    const Content& data;
    Renderer renderer;
    Audio audio;
    UI ui;
    const fs::path dir=saveDir();
    std::unique_ptr<Session> current;
    bool active=false,ignoreDelta=false;
    double nextSave=0,noticeUntil=0,repeat=0;
    float clock=0;
    void refreshList() {
        ui.worlds.clear();
        ui.hasSave=false;
        try {
            if(!fs::exists(dir)) return;
            std::vector<std::pair<fs::file_time_type,fs::path>> files;
            for(const auto& entry:fs::directory_iterator(dir)) {
                if(entry.path().extension()==".json" && entry.path().filename()!="last.json" && entry.is_regular_file())
                    files.emplace_back(entry.last_write_time(),entry.path());
            }
            std::sort(files.rbegin(),files.rend());
            for(const auto& file:files) {
                try {
                    const auto json=readJson(file.second);
                    auto name=json.at("seed").get<std::string>();
                    bool creative=json.at("creative");
                    if(name.empty() || name.size()>128 || json.at("format")!=1) continue;
                    auto expected=std::to_string(seedNumber(name))+(creative?"-creative.json":"-adventure.json");
                    if(expected==file.second.filename()) ui.worlds.emplace_back(name,creative);
                } catch(const std::exception&) { continue; }
            }
            if(fs::is_regular_file(dir/"last.json")) {
                try {
                    auto last=readJson(dir/"last.json");
                    auto key=std::make_pair(last.at("seed").get<std::string>(),last.at("creative").get<bool>());
                    auto it=std::find(ui.worlds.begin(),ui.worlds.end(),key);
                    if(it!=ui.worlds.end()) std::rotate(ui.worlds.begin(),it,it+1);
                } catch(const std::exception&) { /* Kolejność według daty modyfikacji. */ }
            }
            ui.hasSave=!ui.worlds.empty();
        } catch(const std::exception&) { notify("Nie udało się odczytać listy światów."); }
    }

    void notify(const std::string& text) {
        ui.notice=text;
        noticeUntil=GetTime()+4;
    }
    bool save() {
        if(!active) return true;
        nextSave=GetTime()+30;
        current->slots=ui.slots;
        current->selected=ui.selected;
        try {
            current->save(dir);
            ui.hasSave=true;
            return true;
        } catch(const std::exception& e) {
            std::cerr << e.what() << '\n';
            notify("Nie udało się zapisać gry. Sprawdź dostępne miejsce.");
            return false;
        }
    }
    void setScreen(Screen screen) {
        ui.screen=screen;
        if(screen==Screen::Play) {
            DisableCursor();
            ignoreDelta=true;
        } else EnableCursor();
    }
    void title() {
        renderer.reset();
        current=std::make_unique<Session>(data,data.seed,true);
        active=false;
        ui.notice.clear();
        refreshList();
        setScreen(Screen::Title);
    }
    void open(bool resume) {
        try {
            auto seed=ui.seed;
            bool creative=ui.creative;
            if(resume) std::tie(seed,creative)=ui.worlds.at(0);
            auto session=Session::open(data,dir,seed,creative,resume);
            renderer.reset();
            current=std::move(session);
            active=true;
            ui.slots=current->slots;
            ui.selected=current->selected;
            ui.seed=seed; ui.creative=creative;
            setScreen(Screen::Play);
            notify(creative?"E   Ekwipunek      F   Lot      Esc   Pauza":"E   Ekwipunek i przepisy      Esc   Pauza");
            save();
        } catch(const std::exception& e) {
            std::cerr << e.what() << '\n';
            notify("Nie można otworzyć świata. Sprawdź zapis i definicje materiałów.");
        }
    }

    void control(float dt) {
        auto& p=current->player;
        auto& w=current->world;
        if(IsKeyPressed(KEY_F11)) ToggleBorderlessWindowed();
        if(!IsWindowFocused() && ui.screen==Screen::Play) {
            setScreen(Screen::Pause); save(); return;
        }
        if(IsKeyPressed(KEY_ESCAPE)) {
            if(ui.screen==Screen::Play) { setScreen(Screen::Pause); save(); }
            else if(ui.screen==Screen::NewWorld || ui.screen==Screen::Worlds) setScreen(Screen::Title);
            else if(active) setScreen(Screen::Play);
            return;
        }
        if(active && (IsKeyPressed(KEY_E)||IsKeyPressed(KEY_TAB)) && ui.screen!=Screen::Pause) {
            setScreen(ui.screen==Screen::Play?Screen::Bag:Screen::Play);
            ui.notice.clear();
            return;
        }
        if(!active || ui.screen==Screen::Pause) return;
        for(int i=0;i<9;++i) if(IsKeyPressed(KEY_ONE+i)) ui.selected=i;
        if(ui.screen!=Screen::Play) return;
        if(data.daySeconds>0)
            current->hour=std::fmod(current->hour+24.f*dt/data.daySeconds,24.f);
        if(p.creative && IsKeyPressed(KEY_T)) {
            current->hour=std::fmod(std::floor(current->hour/6.f)*6.f+6.f,24.f);
            notify("Godzina "+std::to_string(int(current->hour))+":00");
        }
        auto mouse=GetMouseDelta();
        if(!ignoreDelta) {
            p.yaw=std::remainder(p.yaw+mouse.x*data.sensitivity,2.f*PI);
            p.pitch=std::clamp(p.pitch-mouse.y*data.sensitivity,-1.55f,1.55f);
        }
        int keys=0;
        if(IsKeyDown(KEY_W)) keys|=Player::Forward;
        if(IsKeyDown(KEY_S)) keys|=Player::Back;
        if(IsKeyDown(KEY_A)) keys|=Player::Left;
        if(IsKeyDown(KEY_D)) keys|=Player::Right;
        if(IsKeyDown(KEY_SPACE)) keys|=Player::Jump;
        if(IsKeyDown(KEY_LEFT_SHIFT)) keys|=Player::Down;
        if(IsKeyDown(KEY_LEFT_CONTROL)||IsKeyDown(KEY_R)) keys|=Player::Sprint;
        if(IsKeyDown(KEY_F)) keys|=Player::Fly;
        float x=p.x,z=p.z;
        p.tick(w,dt,keys);
        p.y=std::min(p.y,Height+200.f);
        p.x=std::clamp(p.x,-3999999.f,3999999.f);
        p.z=std::clamp(p.z,-3999999.f,3999999.f);
        audio.step(*current,std::hypot(p.x-x,p.z-z));
        renderer.hedgehog.tick(w,p,dt);
        const float wheel=GetMouseWheelMove();
        if(wheel!=0) ui.selected=(ui.selected+(wheel>0?8:1))%9;
        if(ignoreDelta) {
            if(!IsMouseButtonDown(MOUSE_BUTTON_LEFT) && !IsMouseButtonDown(MOUSE_BUTTON_RIGHT))
                ignoreDelta=false;
            return;
        }
        auto hit=p.aim(w);
        if(IsMouseButtonPressed(MOUSE_BUTTON_MIDDLE) && hit.id && w.placeable(hit.id))
            ui.slots[ui.selected]=hit.id;
        for(int action:{0,1}) {
            if(!IsMouseButtonPressed(action) &&
               (!IsMouseButtonDown(action) || GetTime()<repeat)) continue;
            repeat=GetTime()+.21;
            int id=ui.slots[ui.selected];
            if(p.interact(w,action,id)) {
                audio.play(data.materials[action?id:hit.id],action?"place":"break",.48f);
                if(!action && !p.creative && w.placeable(hit.id)) {
                    notify("+1  "+data.materials[hit.id].name);
                }
            }
            break;
        }
    }

    Action frame(const char* capture=nullptr) {
        auto& p=current->player;
        const auto hit=ui.screen==Screen::Play?p.aim(current->world):Hit{};
        BeginDrawing();
        renderer.draw(current->world,p,hit,!active,clock,current->hour);
        auto action=ui.draw(data,p,renderer.atlas.icons,hit);
        if(capture) {
            rlDrawRenderBatchActive();
            auto image=LoadImageFromScreen();
            bool success=ExportImage(image,capture);
            UnloadImage(image);
            check(success,"Nie można zapisać podglądu");
        }
        EndDrawing();
        return action;
    }

public:
    Game(const Content& data,bool preview):data(data),renderer(data),audio(!preview) {
        ui.font=fontFor(false); ui.titleFont=fontFor(true);
        ui.seed=data.seed; ui.slots=data.slots;
        if(!preview) refreshList();
        current=std::make_unique<Session>(data,data.seed,true);
    }
    ~Game() {
        UnloadFont(ui.font); UnloadFont(ui.titleFont);
    }

    // Powtarzalne obrazy z właściwego renderera. Bez wejścia do zapisów.
    void preview(const fs::path& out) {
        fs::create_directories(out);
        auto shot=[&](Screen screen,const char* file) {
            ui.screen=screen;
            frame((out/file).u8string().c_str());
        };
        clock=1;
        shot(Screen::Title,"menu.png");
        shot(Screen::NewWorld,"nowy.png");
        active=true;
        auto& p=current->player;
        auto& w=current->world;
        renderer.hedgehog.tick(w,p,.016f);
        shot(Screen::Play,"gra.png");
        current->hour=17.5f;
        shot(Screen::Play,"zmierzch.png");
        current->hour=data.startHour;
        p.creative=false;
        shot(Screen::Bag,"ekwipunek.png");
        p.creative=true;
        p.pitch=-.85f;
        check(p.interact(w,0,0),"Test kopania");
        check(p.interact(w,1,data.index("planks")),"Test budowania");
        ui.selected=3;
        shot(Screen::Play,"budowa.png");
        const auto start=p;
        p.spawn(p.x-.55f,p.y,p.z-2.2f,-.34f,-.56f);
        shot(Screen::Play,"jezyk.png");
        p=start;
        p.flying=true;
        p.y+=50;
        p.pitch=-.27f;
        for(int i=0;i<40;++i) {
            p.tick(w,.1f,Player::Forward);
            renderer.hedgehog.tick(w,p,.1f);
            frame();
        }
        shot(Screen::Play,"lot.png");
    }

    void loop() {
        bool running=true,failedClose=false;
        while(running) {
            if(WindowShouldClose()) {
                if(save() || failedClose) break;
                failedClose=true;
                notify("Błąd zapisu. Ponowne zamknięcie zakończy grę bez zapisu.");
                setScreen(Screen::Pause);
            }
            if(GetTime()>noticeUntil) ui.notice.clear();
            float dt=std::min(GetFrameTime(),.08f);
            control(dt);
            if(active && GetTime()>=nextSave) save();
            if(!active || ui.screen==Screen::Play) clock+=dt;
            switch(frame()) {
                case Action::Quit: running=false; break;
                case Action::Continue: open(true); break;
                case Action::NewGame: open(false); break;
                case Action::Resume: setScreen(Screen::Play); break;
                case Action::ToTitle: if(save()) title(); break;
                default: break;
            }
        }
    }
};

inline int run(int argc,char** argv) {
    bool preview=argc==3 && std::string(argv[1])=="--preview";
    const auto out=preview?fs::absolute(argv[2]):fs::path{};
    fs::current_path(fs::u8path(GetApplicationDirectory()));
    SetTraceLogLevel(LOG_WARNING);
    SetConfigFlags(FLAG_MSAA_4X_HINT | (preview?FLAG_WINDOW_HIDDEN:FLAG_WINDOW_RESIZABLE));
    InitWindow(1440,810,"Various Roots");
    check(IsWindowReady(),"Wymagany OpenGL 3.3");
    SetWindowMinSize(960,540);
    SetExitKey(KEY_NULL);
    SetTargetFPS(preview ? 0 : 90);
    {
        const Content data;
        Game game(data,preview);
        if(preview) game.preview(out);
        else game.loop();
    }
    CloseWindow();
    return 0;
}
} // namespace roots
