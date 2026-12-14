#pragma once
#include "world.hpp"
#include <cstdlib>

namespace roots {
inline fs::path saveDir() {
#ifdef _WIN32
    if(const auto* local=_wgetenv(L"LOCALAPPDATA")) return fs::path(local)/"VariousRootsNative"/"worlds";
#else
    if(const auto* home=std::getenv("HOME")) return fs::path(home)/".local/share/VariousRootsNative/worlds";
#endif
    return "worlds";
}

inline void writeJson(const fs::path& file,const Json& value) {
    fs::create_directories(file.parent_path());
    auto temp=file, backup=file;
    temp+=".tmp";
    backup+=".bak";
    {
        std::ofstream out(temp,std::ios::trunc|std::ios::binary);
        out << value.dump() << '\n';
        out.close();
        check(!out.fail(),"Nie udało się zapisać " + file.u8string());
    }
    if(fs::exists(file)) fs::copy_file(file,backup,fs::copy_options::overwrite_existing);
    fs::rename(temp,file);
}

struct Session {
    const Content& data;
    std::string seed;
    Player player;
    World world;
    std::array<int,9> slots;
    int selected=0;
    float hour;
    Session(const Content& d,std::string name,bool creative):
        data(d),seed(std::move(name)),world(d,seed),slots(d.slots),hour(d.startHour) {
        player.configure(data.player.data());
        player.creative=creative;
        world.start(player);
    }
    fs::path path(const fs::path& dir) const {
        return dir/(std::to_string(world.key)+(player.creative?"-creative.json":"-adventure.json"));
    }

    void save(const fs::path& dir) const {
        const auto& p=player;
        Json changes=Json::array(), inventory=Json::object(),bar=Json::array();
        for(const auto& [key,edits]:world.edits)
            for(auto [cell,id]:edits)
                changes.push_back({key.first,key.second,cell,data.materials.at(id).id});
        for(size_t i=0;i<data.materials.size();++i)
            if(p.counts[i]>0) inventory[data.materials[i].id]=p.counts[i];
        for(int id:slots) bar.push_back(data.materials.at(id).id);
        writeJson(path(dir),{{"format",1},{"seed",seed},{"creative",p.creative},
            {"position",{p.x,p.y,p.z,p.yaw,p.pitch}},{"flight",p.flying},
            {"selected",selected},{"slots",bar},{"inventory",inventory},{"edits",changes},{"hour",hour}});
        writeJson(dir/"last.json",{{"seed",seed},{"creative",p.creative}});
    }

    // Wczytywanie do nowej sesji. Błędne dane nigdy nie zastępują otwartej gry.
    static std::unique_ptr<Session> open(const Content& d,const fs::path& dir,
                                        const std::string& seed,bool creative,bool mustExist=false) {
        check(!seed.empty() && seed.size()<=128,"Niepoprawne ziarno");
        auto s=std::make_unique<Session>(d,seed,creative);
        const auto file=s->path(dir);
        if(!mustExist && !fs::exists(file)) return s;
        const auto json=readJson(file);
        check(json.at("format")==1 && json.at("seed")==seed && json.at("creative")==creative,
              "Zapis ma inne ziarno, tryb lub wersję");
        check(json.at("edits").is_array() && json.at("inventory").is_object() &&
              json.at("slots").is_array() && json.at("slots").size()==9 &&
              json.at("position").is_array() && json.at("position").size()==5 &&
              json.at("selected").is_number_integer(), "Nieprawidłowa struktura zapisu");
        auto& p=s->player;
        s->hour=json.value("hour",d.startHour);
        check(s->hour>=0 && s->hour<24,"Nieprawidłowa godzina w zapisie");
        const auto v=json.at("position").get<std::array<float,5>>();
        check(std::abs(v[0])<4000000 && std::abs(v[2])<4000000 && v[1]>=0 && v[1]<=Height+256
              && std::abs(v[3])<=7 && std::abs(v[4])<=1.56f,"Błędna pozycja w zapisie");
        p.spawn(v[0],v[1],v[2],v[3],v[4]);
        p.flying=creative && json.at("flight").get<bool>();
        for(const auto& [key,value]:json.at("inventory").items()) {
            int id=d.index(key);
            check(d.materials[id].placeable && value.is_number_integer() && value>=0 && value<=999999,
                  "Błędny ekwipunek");
            p.counts[id]=value;
        }
        s->selected=json.at("selected");
        check(s->selected>=0 && s->selected<9,"Błędne miejsce na pasku");
        for(size_t i=0;i<s->slots.size();++i) {
            int id=d.index(json.at("slots").at(i));
            check(d.materials[id].placeable,"Nie można użyć materiału z zapisu");
            s->slots[i]=id;
        }
        for(const auto& edit:json.at("edits")) {
            check(edit.is_array() && edit.size()==4 && edit[0].is_number_integer() &&
                  edit[1].is_number_integer() && edit[2].is_number_integer() &&
                  std::abs(edit[0].get<double>())<130000 && std::abs(edit[1].get<double>())<130000 &&
                  edit[2]>=1 && edit[2]<Height*Size*Size,"Nieprawidłowy wpis bloku");
            int x=edit.at(0),z=edit.at(1),cell=edit.at(2),id=d.index(edit.at(3));
            check(cell%Height!=0,"Błędne współrzędne bloku");
            s->world.edits[{x,z}][cell]=id;
        }
        // Konstruktor rozgrzał chunk startowy przed nałożeniem zmian.
        s->world.clearCache();
        const int x=int(std::floor(p.x)),y=int(std::floor(p.y)),z=int(std::floor(p.z));
        if(s->world.solid(s->world.get(x,y,z)) || s->world.solid(s->world.get(x,y+1,z)))
            s->world.start(p);
        return s;
    }
};
} // namespace roots
