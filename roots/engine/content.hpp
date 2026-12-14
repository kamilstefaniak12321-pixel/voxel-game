#pragma once
#include <nlohmann/json.hpp>
#include <algorithm>
#include <array>
#include <filesystem>
#include <fstream>
#include <string>
#include <vector>
#include <map>
#include <set>
#include <cmath>
#include <cstdint>
#include <stdexcept>

namespace roots {
using Json = nlohmann::json;
namespace fs = std::filesystem;

inline void check(bool valid, const std::string& context) {
    if (!valid) throw std::runtime_error(context);
}

inline Json readJson(const fs::path& path) {
    std::ifstream stream(path);
    check(stream.good(), "Brak pliku " + path.u8string());
    try { return Json::parse(stream); }
    catch (const std::exception& e) { throw std::runtime_error(path.u8string() + " - " + e.what()); }
}

inline unsigned rgb(const std::string& s) {
    check(s.size()==7 && s[0]=='#' && s.find_first_not_of("0123456789abcdefABCDEF",1)==s.npos,
          "Niepoprawny kolor " + s);
    return unsigned(std::stoul(s.substr(1), nullptr, 16));
}

struct Material {
    std::string id, name, side, top, bottom, sound;
    bool solid, placeable;
    unsigned color;
    float width=0, height=0;
    bool leaf=false;
};
struct TreeModel {
    int trunk, leaves, weight, low, high;
    std::vector<float> crown;
    float rough;
};
struct PlantModel {
    int id, maxSeaOffset;
    std::set<int> ground;
    float chance, minForest;
};
struct Recipe { int input,cost,output,count; };

struct Content {
    std::vector<Material> materials;
    std::map<std::string,int> ids;
    std::vector<Recipe> recipes;
    std::vector<TreeModel> trees;
    std::vector<PlantModel> plants;
    std::array<float,10> terrain;
    std::array<float,8> player;
    std::array<int,9> slots;
    int spacing, weights=0, radius, extent;
    std::array<int,4> voxelDistances{128,224,432,864};
    std::string seed;
    int spawnX,spawnZ;
    float heading,pitch,fov,sensitivity,daySeconds,startHour;
    unsigned horizonColor,zenith,haze;
    std::array<float,3> sun;

    int index(const std::string& key) const {
        auto it=ids.find(key);
        check(it!=ids.end(),"Nieznany materiał " + key);
        return it->second;
    }

    explicit Content(const fs::path& dir="data") {
        const auto config=readJson(dir/"world.json");
        auto key=[](const std::string& s) {
            return !s.empty() && s.find_first_not_of("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-")==s.npos;
        };
        auto sounds=config.at("sounds");
        for (const auto& j : readJson(dir/"materials.json")) {
            Material m{j.at("id"), j.at("name"), j.at("side"), j.at("top"), j.at("bottom"), "",
                       j.at("solid"), j.at("placeable"), rgb(j.at("color"))};
            m.sound=sounds.value(m.id, "stone");
            check(key(m.id)&&key(m.side)&&key(m.top)&&key(m.bottom)&&key(m.sound)
                && !ids.count(m.id) && materials.size()<256 && (!m.placeable || m.solid),
                "Niepoprawna definicja materiału " + m.id);
            ids.emplace(m.id, int(materials.size()));
            materials.push_back(m);
        }
        int expected=0;
        for (const auto* id : {"air","grass","dirt","rock","sand","snow","gravel","moss","water",
                               "spruceLog","spruceNeedles","birchLog","birchLeaves"})
            check(index(id)==expected++,std::string("Nieprawidłowa kolejność w materials.json przy ")+id);
        check(!materials[0].solid && !materials[8].solid,"Woda i powietrze nie mogą być pełnymi blokami");
        for (int i=1;i<=7;++i) check(materials[i].solid,"Podłoże musi być pełnym blokiem");

        for (const auto& j : readJson(dir/"recipes.json")) {
            Recipe r{index(j.at("input")),j.at("cost"),index(j.at("output")),j.at("count")};
            check(materials[r.input].placeable && materials[r.output].placeable && r.input!=r.output
                && r.cost>0 && r.cost<=999999 && r.count>0 && r.count<=999999,"Błędna receptura");
            recipes.push_back(r);
        }
        const auto models=readJson(dir/"models.json");
        spacing=models.at("treeSpacing");
        check(spacing>=3 && spacing<=64,"treeSpacing poza zakresem 3–64");
        for (const auto& j : models.at("trees")) {
            TreeModel t{index(j.at("trunk")),index(j.at("leaves")),j.at("weight"),
                        j.at("minHeight"),j.at("maxHeight"),j.at("crown"),j.at("raggedness")};
            check(t.weight>0 && t.weight<=1000 && trees.size()<256 && t.low>=4 && t.high<=32 && t.low<=t.high
                && !t.crown.empty() && t.crown.size()<=32 && t.rough>=0 && t.rough<=1
                && materials[t.trunk].solid && materials[t.leaves].solid,"Niepoprawny model drzewa");
            for (float r:t.crown) check(r>=0 && r<=5,"Promień korony poza zakresem 0–5");
            materials[t.leaves].leaf=true;
            trees.push_back(t);
            weights+=t.weight;
        }
        for (const auto& j : models.at("plants")) {
            PlantModel p{index(j.at("material")),j.value("maxSeaOffset",512),{},j.at("chance"),j.value("minForest",0.f)};
            for (const auto& g:j.at("ground")) p.ground.insert(index(g));
            auto& m=materials[p.id];
            m.width=j.at("width");
            m.height=j.at("height");
            check(p.id>8 && !m.solid && m.width>0 && m.width<=5 && m.height>0 && m.height<=5
                && p.chance>=0 && p.chance<=1,"Niepoprawny model rośliny " + m.id);
            plants.push_back(p);
        }
        auto params=[&](const char* file,auto& out,std::initializer_list<const char*> names) {
            const auto obj=readJson(dir/file);
            size_t i=0;
            for (auto k:names) {
                float v=obj.at(k);
                check(std::isfinite(v),std::string("Nieprawidłowa wartość ")+k);
                out.at(i++)=v;
            }
        };
        params("terrain.json",terrain,{"sea","continentScale","rangeScale","ridgeScale","peakHeight",
                                       "valleyScale","riverWidth","forestScale","treeLine","snowLine"});
        params("player.json",player,{"walkSpeed","sprintMultiplier","jumpSpeed","gravity",
                                     "swimSpeed","flightSpeed","reach","autoStep"});
        for (size_t i=0;i<slots.size();++i) {
            slots[i]=index(config.at("hotbar").at(i));
            check(materials[slots[i]].placeable,"Niedostępny materiał na pasku");
        }
        seed=config.at("seed");
        spawnX=config.at("spawn").at(0);
        spawnZ=config.at("spawn").at(1);
        heading=config.at("heading");
        pitch=config.at("pitch");
        daySeconds=config.at("daySeconds");
        startHour=config.at("startHour");
        check((daySeconds==0 || (daySeconds>=60 && daySeconds<=86400)) && startHour>=0 && startHour<24,
              "Nieprawidłowa długość doby lub godzina startu");
        check(!seed.empty() && seed.size()<=128 && std::abs(double(spawnX))<1000000 && std::abs(double(spawnZ))<1000000
              && std::abs(heading)<=360 && std::abs(pitch)<90,"Niepoprawny start świata");
        const auto& view=config.at("view");
        radius=std::clamp(view.at("radius").get<int>(),2,3);
        extent=std::clamp(view.at("horizon").get<int>(),512,2048);
        if(view.contains("voxelDistances")) {
            const auto& limits=view.at("voxelDistances");
            check(limits.is_array() && limits.size()==4,"voxelDistances wymaga czterech progów");
            int previous=112;
            for(int i=0;i<4;++i) {
                int n=limits.at(i);
                check(limits.at(i).is_number_integer() && n>previous && n%16==0 && n<=(192<<i),
                      "Progi voxelDistances muszą rosnąć i być wielokrotnościami 16 w dozwolonym zakresie");
                voxelDistances[i]=previous=n;
            }
        }
        fov=std::clamp(view.at("fov").get<float>(),45.f,100.f);
        sensitivity=std::clamp(view.at("sensitivity").get<float>(),0.0002f,0.02f);
        const auto& sky=config.at("sky");
        sun=sky.at("sun").get<std::array<float,3>>();
        check(sun[1]>0.05f,"Słońce musi być nad horyzontem");
        zenith=rgb(sky.at("zenith"));
        horizonColor=rgb(sky.at("horizon"));
        haze=rgb(sky.at("haze"));
    }
};
} // namespace roots
