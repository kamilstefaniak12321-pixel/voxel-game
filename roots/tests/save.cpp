#include "../engine/save.hpp"
#include <cstdio>
#include <chrono>

using namespace roots;

namespace {

// Test używa wyłącznie nowego, prywatnego katalogu w systemowym TEMP.
struct Scratch {
    fs::path dir;
    Scratch() {
        const auto parent = fs::canonical(fs::temp_directory_path());
        auto id = std::chrono::steady_clock::now().time_since_epoch().count();
        do {
            dir = parent / ("various-roots-test-" + std::to_string(id++));
        } while (!fs::create_directory(dir));
    }
    ~Scratch() {
        std::error_code ec;
        fs::remove_all(dir,ec);
    }
};

std::unique_ptr<Session> resume(const Content& data, const fs::path& dir) {
    const auto last = readJson(dir/"last.json");
    return Session::open(data,dir,last.at("seed").get<std::string>(),
                         last.at("creative").get<bool>(),true);
}

void saveTest(const Content& data, const fs::path& dir) {
    auto session = Session::open(data,dir,data.seed,false);
    const auto file = session->path(dir);
    auto backup = file;
    backup += ".bak";
    check(!fs::exists(file) && session->slots == data.slots, "new world");
    const int x = data.spawnX, z = data.spawnZ, ground = int(session->player.y)-1;
    const int wood = data.index("planks"), stone = data.index("stoneBricks");
    check(session->world.set(x,ground,z,stone), "spawn change");
    check(session->world.set(-1,Height-1,-1,wood), "negative chunk");
    check(session->world.set(0,Height-1,0,stone), "positive chunk");
    check(session->world.set(Size,1,Size,0), "removed block");
    session->slots[7] = data.index("birchLog");
    session->selected = 7;
    session->hour = 19.25f;
    session->player.counts[wood] = 37;
    session->player.spawn(x+.25f,ground+1.f,z+.75f,.5f,-.125f);
    session->save(dir);
    const auto original = readJson(file);
    check(original.at("inventory").at("planks")==37 && !fs::exists(backup), "first save");

    auto loaded = resume(data,dir);
    const auto& p = loaded->player;
    check(!p.creative && !p.flying && loaded->seed==data.seed, "adventure resume");
    check(loaded->hour==19.25f, "time of day");
    check(p.x==x+.25f && p.y==ground+1.f && p.z==z+.75f && p.yaw==.5f && p.pitch==-.125f,
          "pose");
    check(p.counts[wood]==37 && loaded->slots==session->slots && loaded->selected==7, "inventory");
    check(loaded->world.edits==session->world.edits, "edits");
    check(loaded->world.get(x,ground,z)==stone && loaded->world.get(-1,Height-1,-1)==wood &&
          loaded->world.get(0,Height-1,0)==stone && loaded->world.get(Size,1,Size)==0,
          "restored chunks");
    loaded->player.counts[wood] = 12;
    loaded->save(dir);
    check(readJson(backup)==original && resume(data,dir)->player.counts[wood]==12,
          "previous version in backup");

    auto creative = Session::open(data,dir,data.seed,true);
    check(creative->path(dir)!=file && creative->world.edits.empty(), "mode isolation");
    creative->player.flying = true;
    creative->save(dir);
    const auto flight = resume(data,dir);
    check(flight->player.creative && flight->player.flying, "creative resume");
    check(!readJson(dir/"last.json.bak").at("creative").get<bool>(), "last session backup");
    check(Session::open(data,dir,data.seed,false,true)->world.edits==session->world.edits,
          "adventure preserved");

    // Uszkodzenie pliku poza grą nie może nadpisać kopii ani otwartej sesji.
    auto reject = [&](const std::string& contents) {
        std::ofstream out(file,std::ios::trunc|std::ios::binary);
        out << contents;
        out.close();
        check(!out.fail(), "fixture write");
        bool rejected = false;
        try { Session::open(data,dir,data.seed,false,true); }
        catch (const std::exception&) { rejected = true; }
        check(rejected && readJson(backup)==original && p.counts[wood]==12, "invalid save");
    };
    reject("{");
    for (const Json& bad : {
        Json{{"format",2}}, Json{{"seed","other"}}, Json{{"creative",true}},
        Json{{"selected",9}}, Json{{"position",{0,-1,0,0,0}}}, Json{{"hour",24}},
        Json{{"inventory",{{"planks",-1}}}}, Json{{"inventory",{{"unknown",1}}}},
        Json{{"slots",{"water"}}}, Json{{"edits",{{0,0,Height,"rock"}}}},
        Json{{"edits",{{1,-1,Height*Size*Size,"rock"}}}}
    }) {
        Json changed = original;
        changed.update(bad);
        reject(changed.dump());
    }
    fs::copy_file(backup,file,fs::copy_options::overwrite_existing);
    const auto recovered = Session::open(data,dir,data.seed,false,true);
    check(recovered->player.counts[wood]==37 && recovered->world.edits==session->world.edits,
          "restored backup");
}

} // namespace

int main() {
    const Scratch scratch;
    saveTest(Content("data"),scratch.dir);
    std::puts("save: OK");
}
