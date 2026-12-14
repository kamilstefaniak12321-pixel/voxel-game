#pragma once

#include "content.hpp"
#include "player.hpp"
#include "icon.hpp"
#include <raylib.h>
#include <algorithm>
#include <array>
#include <cmath>
#include <string>
#include <utility>
#include <vector>

namespace roots {

enum class Screen { Title, NewWorld, Worlds, Play, Pause, Bag };
enum class Action { None, NewGame, Continue, Resume, ToTitle, Quit };

struct UI {
    Font font{}, titleFont{};
    Screen screen = Screen::Title;
    std::string seed = "lepidolit";
    bool creative = true, hasSave = false;
    std::vector<std::pair<std::string, bool>> worlds;
    std::string notice;
    std::array<int, 9> slots{};
    int selected = 0;

    Action draw(const Content& data, Player& p, const std::vector<Icon>& icons, const Hit& hit) {
        const int sw = GetScreenWidth(), sh = GetScreenHeight();
        if (sw <= 0 || sh <= 0) return Action::None;
        scale = std::min(sw / 1140.f, sh / 700.f);
        width = sw / scale;
        height = sh / scale;
        const auto m = GetMousePosition();
        mouse = {m.x / scale, m.y / scale};
        clicked = IsMouseButtonPressed(MOUSE_BUTTON_LEFT);
        const bool confirm = IsKeyPressed(KEY_ENTER) || IsKeyPressed(KEY_KP_ENTER);
        Action action = Action::None;
        switch (screen) {
        case Screen::Title:
        case Screen::NewWorld:
        case Screen::Worlds:
            DrawRectangleGradientH(0, 0, int(sw * 0.79f), sh, {8, 24, 21, 233}, {8, 24, 21, 0});
            DrawRectangleGradientV(0, 0, sw, sh, {10, 23, 19, 0}, {10, 23, 19, 95});
            if (screen == Screen::Worlds) action = savedWorlds();
            else action = screen == Screen::Title ? title(confirm) : newWorld(confirm);
            break;
        case Screen::Play:
            crosshair(hit.id != 0);
            hotbar(data, p, icons, height - 79);
            break;
        case Screen::Pause:
        case Screen::Bag:
            DrawRectangle(0, 0, sw, sh, {5, 15, 13, 135});
            action = screen == Screen::Pause ? pause(p) : bag(data, p, icons);
            break;
        }
        if (!notice.empty()) {
            const float size = std::min(width - 50, measure(notice, 18) + 40);
            box({(width - size) / 2, 15, size, 39}, ink, rim);
            text(notice, width / 2, 24, 18, cream, true, size - 20);
        }
        return action;
    }

private:
    static constexpr Color ink{16, 33, 30, 244}, pine{26, 48, 42, 225};
    static constexpr Color cream{252, 248, 229, 255}, gold{231, 202, 141, 255};
    static constexpr Color muted{199, 211, 199, 245}, rim{215, 213, 176, 88};
    float width{}, height{}, scale{};
    Vector2 mouse{};
    bool clicked = false, editing = false, replaceSeed = false;
    int itemScroll = 0, recipeScroll = 0, worldScroll = 0;

    Rectangle pixels(Rectangle r) const {
        return {r.x * scale, r.y * scale, r.width * scale, r.height * scale};
    }

    bool over(Rectangle r) const { return CheckCollisionPointRec(mouse, r); }

    void line(float ax, float ay, float bx, float by, float thickness, Color tint) const {
        DrawLineEx({ax * scale, ay * scale}, {bx * scale, by * scale}, thickness * scale, tint);
    }

    void box(Rectangle r, Color bg, Color border, float weight = 1) const {
        const float curve = 9 / std::min(r.width, r.height);
        DrawRectangleRounded(pixels(r), curve, 5, bg);
        DrawRectangleRoundedLinesEx(pixels(r), curve, 5, std::max(1.f, weight * scale), border);
    }

    float measure(const std::string& str, float size, bool serif = false) const {
        return MeasureTextEx(serif ? titleFont : font, str.c_str(), size, 0).x;
    }

    void text(const std::string& str, float x, float y, float size, Color tint,
              bool center = false, float maxWidth = 0, bool serif = false) const {
        const float w = measure(str, size, serif);
        if (maxWidth > 0 && w > maxWidth) {
            const float fit = size * maxWidth / w;
            y += (size - fit) * 0.5f;
            size = fit;
        }
        if (center) x -= 0.5f * (maxWidth > 0 ? std::min(maxWidth, w) : w);
        DrawTextEx(serif ? titleFont : font, str.c_str(),
                   {std::round(x * scale), std::round(y * scale)}, size * scale, 0, tint);
    }

    bool button(Rectangle r, const std::string& label, bool primary = false, bool enabled = true) const {
        const bool hover = enabled && over(r);
        Color bg = primary ? (hover ? cream : gold) : (hover ? Color{47, 74, 62, 250} : pine);
        box(r, enabled ? bg : ink, hover ? cream : primary ? gold : rim);
        text(label, r.x + r.width / 2, r.y + r.height / 2 - 11, 21,
             !enabled ? muted : primary ? ink : cream, true, r.width - 22);
        return hover && clicked;
    }

    void mark(float x, float y) const {
        // Szczyt i jego odbicie złożone z korzeni.
        DrawRing({x * scale, (y + 3) * scale}, 36 * scale, 37.5f * scale, 202, 338, 48, gold);
        DrawCircleV({(x + 15) * scale, (y - 14) * scale}, 4.5f * scale, gold);
        for (int d : {-1, 1}) {
            line(x, y - 22, x + d * 22, y + 4, 2.5f, gold);
            line(x + d * 15, y - 4, x + d * 22, y - 9, 2, gold);
            line(x + d * 22, y - 9, x + d * 38, y + 5, 2, gold);
            line(x + d * 5, y + 12, x + d * 34, y + 5, 2, gold);
            line(x, y + 5, x + d * 12, y + 21, 2, gold);
            line(x + d * 12, y + 21, x + d * 24, y + 24, 1.5f, gold);
            line(x + d * 7, y + 15, x + d * 8, y + 29, 1.5f, gold);
            line(x + d * 52, y + 5, x + d * 133, y + 5, 1, rim);
        }
        line(x, y - 11, x, y + 35, 2, gold);
    }

    Action title(bool confirm) {
        const float x = width * 0.082f, y = height / 2;
        mark(x + 185, y - 171);
        text("Various Roots", x + 186, y - 112, 67, {3, 10, 8, 130}, true, 407, true);
        text("Various Roots", x + 185, y - 114, 67, cream, true, 407, true);
        const float top = y + (hasSave ? 5 : 18);
        if (hasSave && (button({x, top, 370, 54}, "Kontynuuj", true) || confirm))
            return Action::Continue;
        const float row = top + (hasSave ? 66.f : 0.f);
        const bool multiple = worlds.size() > 1;
        if (button({x, row, multiple ? 170.f : 370.f, 54}, "Nowy świat", !hasSave) || confirm) {
            screen = Screen::NewWorld;
            replaceSeed = editing = true;
        }
        if (multiple && button({x + 182, row, 188, 54}, "Zapisane światy")) {
            screen = Screen::Worlds;
            worldScroll = 0;
        }
        if (button({x, row + 66, 370, 54}, "Wyjdź z gry")) return Action::Quit;
        return Action::None;
    }

    Action savedWorlds() {
        const int rows = std::min(4, int(worlds.size()));
        const float x = width * 0.082f, y = height / 2 - 76 - rows * 36;
        text("Zapisane światy", x, y, 52, cream, false, 396, true);
        scroll({x, y + 84, 405, 276}, int(worlds.size()), worldScroll);
        for (int i = 0; i < rows; ++i) {
            const auto& [name, mode] = worlds[worldScroll + i];
            const Rectangle r{x, y + 84 + i * 72, 396, 60};
            const bool hover = over(r);
            box(r, hover ? Color{47, 74, 62, 250} : pine, hover ? gold : rim);
            text(name, x + 17, r.y + 17, 24, cream, false, 246);
            text(mode ? "Kreatywny" : "Przygoda", x + 332, r.y + 20, 19, gold, true, 101);
            if (hover && clicked) {
                seed = name;
                creative = mode;
                return Action::NewGame;
            }
        }
        if (button({x, y + 106 + rows * 72, 396, 46}, "Wróć")) screen = Screen::Title;
        return Action::None;
    }

    void seedInput(Rectangle r) {
        if (clicked) {
            editing = over(r);
            replaceSeed = false;
        }
        if (editing) {
            if ((IsKeyDown(KEY_LEFT_CONTROL) || IsKeyDown(KEY_RIGHT_CONTROL)) && IsKeyPressed(KEY_A))
                replaceSeed = true;
            if (!seed.empty() && (IsKeyPressed(KEY_BACKSPACE) || IsKeyPressedRepeat(KEY_BACKSPACE))) {
                int n = 0;
                GetCodepointPrevious(seed.c_str() + seed.size(), &n);
                seed.resize(replaceSeed ? 0 : seed.size() - n);
                replaceSeed = false;
            }
            for (int ch; (ch = GetCharPressed()) != 0;) {
                int n = 0;
                const char* utf8 = CodepointToUTF8(ch, &n);
                const std::string letter(utf8, n);
                if (!(ch >= 'a' && ch <= 'z') && !(ch >= 'A' && ch <= 'Z') &&
                    !(ch >= '0' && ch <= '9') &&
                    std::string("_-ąćęłńóśźżĄĆĘŁŃÓŚŹŻ").find(letter) == std::string::npos) continue;
                if (replaceSeed) seed.clear();
                replaceSeed = false;
                if (GetCodepointCount(seed.c_str()) < 24) seed += letter;
            }
        }
        box(r, ink, editing ? gold : rim);
        const float w = std::min(r.width - 32, measure(seed, 22));
        if (editing && replaceSeed)
            DrawRectangleRec(pixels({r.x + 12, r.y + 9, w + 4, 30}), {58, 96, 81, 255});
        text(seed, r.x + 14, r.y + 12, 22, cream, false, r.width - 32);
        if (editing && !replaceSeed && int(GetTime() * 2) % 2 == 0)
            line(r.x + 16 + w, r.y + 12, r.x + 16 + w, r.y + 36, 1.5f, gold);
    }

    Action newWorld(bool confirm) {
        const float x = width * 0.082f, y = height / 2 - 225;
        text("Nowy świat", x, y, 52, cream, false, 396, true);
        text("Ziarno świata", x, y + 84, 19, cream);
        seedInput({x, y + 113, 396, 48});
        text("Tryb gry", x, y + 185, 19, cream);
        if (button({x, y + 214, 193, 46}, "Kreatywny", creative)) creative = true;
        if (button({x + 203, y + 214, 193, 46}, "Przygoda", !creative)) creative = false;
        text(creative ? "Buduj bez ograniczeń i lataj nad górami." :
                        "Zbieraj surowce i wytwarzaj materiały.",
             x, y + 274, 18, cream, false, 396);
        text("To samo ziarno i tryb otwierają zapisany świat.", x, y + 304, 17, muted, false, 396);
        if (button({x, y + 350, 396, 51}, "Graj", true, !seed.empty()) || (confirm && !seed.empty()))
            return Action::NewGame;
        if (button({x, y + 413, 396, 46}, "Wróć")) screen = Screen::Title;
        return Action::None;
    }

    Action pause(const Player& p) const {
        const float cx = width / 2, y = height / 2 - 243;
        box({cx - 247, y, 494, 486}, ink, rim);
        text("Pauza", cx, y + 26, 44, cream, true, 430, true);
        text(seed, cx, y + 81, 19, muted, true, 400);
        line(cx - 200, y + 121, cx + 200, y + 121, 1, rim);
        auto hint = [&](int row, const char* key, const char* description) {
            text(key, cx - 189, y + 137 + row * 27, 18, gold);
            text(description, cx - 44, y + 137 + row * 27, 18, cream, false, 240);
        };
        hint(0, "WASD / R", "Ruch / bieg");
        hint(1, "Spacja / Shift", "Skok / skradanie");
        hint(2, "LPM / PPM", "Usuń / postaw blok");
        hint(3, "1–9 / kółko", "Wybierz blok");
        hint(4, "E", p.creative ? "Ekwipunek" : "Ekwipunek i przepisy");
        if (p.creative) hint(5, "F / T", "Lot / pora dnia");
        else hint(5, "Spacja / Shift", "Płyń w górę / w dół");
        hint(6, "F11", "Pełny ekran / okno");
        if (button({cx - 200, y + 344, 400, 50}, "Wróć do gry", true)) return Action::Resume;
        if (button({cx - 200, y + 406, 400, 50}, "Zapisz i wróć do menu")) return Action::ToTitle;
        return Action::None;
    }

    void crosshair(bool target) const {
        const float x = width / 2, y = height / 2;
        for (int d : {-1, 1}) {
            line(x + d * 2, y, x + d * 9, y, 3.5f, {0, 0, 0, 112});
            line(x, y + d * 2, x, y + d * 9, 3.5f, {0, 0, 0, 112});
            line(x + d * 2, y, x + d * 8, y, 1.7f, target ? gold : cream);
            line(x, y + d * 2, x, y + d * 8, 1.7f, target ? gold : cream);
        }
    }

    void icon(const std::vector<Icon>& icons, int id, Rectangle r, bool enabled) const {
        if (id <= 0 || id >= int(icons.size())) return;
        icons[id].draw(pixels(r),enabled);
    }

    bool slot(const Player& p, const std::vector<Icon>& icons, int id, Rectangle r,
              bool active, int number = 0) const {
        const bool hover = screen == Screen::Bag && over(r);
        const bool available = p.creative || p.counts[id] > 0;
        box(r, active ? Color{64, 71, 51, 230} : Color{12, 28, 26, 188},
            active ? gold : hover ? cream : rim, active ? 2.5f : 1);
        icon(icons, id, {r.x + 8, r.y + 8, r.width - 16, r.height - 16}, available);
        if (number) {
            DrawRectangleRec(pixels({r.x + 3, r.y + 3, 15, 17}), {6, 18, 15, 195});
            text(std::to_string(number), r.x + 10.5f, r.y + 2, 15, cream, true);
        }
        if (!p.creative && id) {
            const std::string qty = std::to_string(p.counts[id]);
            const float w = std::min(r.width - 6, measure(qty, 16) + 10);
            const float x = r.x + r.width - 3 - w, y = r.y + r.height - 22;
            DrawRectangleRec(pixels({x, y, w, 19}), {6, 18, 15, 224});
            text(qty, x + w / 2, y + 1, 16, available ? cream : muted, true, w - 4);
        }
        return hover;
    }

    int hotbar(const Content& data, const Player& p, const std::vector<Icon>& icons, float y) {
        const float cx = width / 2;
        int hover = 0;
        for (int i = 0; i < int(slots.size()); ++i) {
            const Rectangle r{cx + (i - 4) * 62 - 28, y, 56, 56};
            if (slot(p, icons, slots[i], r, i == selected, i + 1)) {
                if (clicked) selected = i;
                hover = slots[i];
            }
        }
        if (screen == Screen::Play && slots[selected]) {
            const auto& name = data.materials[slots[selected]].name;
            const float w = std::min(measure(name, 18) + 28, 380.f);
            box({cx - w / 2, y - 41, w, 30}, {11, 24, 21, 182}, BLANK);
            text(name, cx, y - 36, 18, cream, true, w - 16);
        }
        return hover;
    }

    void scroll(Rectangle area, int rows, int& offset) const {
        constexpr int visible = 4;
        const int range = std::max(0, rows - visible);
        if (over(area)) {
            const float wheel = GetMouseWheelMove();
            offset += (wheel < 0) - (wheel > 0);
        }
        offset = std::clamp(offset, 0, range);
        if (!range) return;
        const float x = area.x + area.width + 3;
        const float size = std::max(10.f, area.height * visible / rows);
        const float top = area.y + offset * (area.height - size) / range;
        line(x, area.y, x, area.y + area.height, 2, rim);
        line(x, top, x, top + size, 3, gold);
    }

    void recipes(const Content& data, Player& p, const std::vector<Icon>& icons, float x, float y) {
        text("Wytwarzanie", x, y - 34, 20, gold);
        scroll({x, y, 323, 260}, int(data.recipes.size()), recipeScroll);
        for (int i = 0; i < 4 && recipeScroll + i < int(data.recipes.size()); ++i) {
            const auto& rule = data.recipes[recipeScroll + i];
            const Rectangle r{x, y + i * 67, 315, 59};
            const bool can = p.counts[rule.input] >= rule.cost && p.counts[rule.output] <= 999999 - rule.count;
            const bool hover = can && over(r);
            box(r, hover ? Color{56, 79, 62, 255} : pine, can ? gold : rim);
            icon(icons, rule.output, {x + 10, r.y + 10, 39, 39}, can);
            const auto result = std::to_string(rule.count) + " × " + data.materials[rule.output].name;
            const auto cost = std::to_string(rule.cost) + " × " + data.materials[rule.input].name;
            text(result, x + 61, r.y + 7, 19, can ? cream : muted, false, 236);
            text("Koszt " + cost, x + 61, r.y + 32, 16, muted, false, 236);
            if (hover && clicked && p.craft(rule.input, rule.cost, rule.output, rule.count)) {
                const auto existing = std::find(slots.begin(), slots.end(), rule.output);
                if (existing == slots.end()) slots[selected] = rule.output;
                else selected = int(existing - slots.begin());
            }
        }
    }

    Action bag(const Content& data, Player& p, const std::vector<Icon>& icons) {
        const bool crafting = !p.creative && !data.recipes.empty();
        const int columns = crafting ? 6 : 9;
        const float panel = crafting ? 824.f : 684.f;
        const float cx = width / 2, x = cx - panel / 2 + 36, y = height / 2 - 272;
        box({x - 36, y, panel, 544}, ink, rim);
        text("Ekwipunek", x, y + 23, 38, cream, false, 350, true);
        if (button({x + panel - 193, y + 22, 121, 42}, "Gotowe")) return Action::Resume;
        std::vector<int> items;
        for (int i = 1; i < int(data.materials.size()); ++i)
            if (data.materials[i].placeable) items.push_back(i);
        scroll({x, y + 121, columns * 67.f, 260}, (int(items.size()) + columns - 1) / columns, itemScroll);
        int hover = 0;
        for (int k = 0; k < columns * 4 && k + itemScroll * columns < int(items.size()); ++k) {
            const int id = items[k + itemScroll * columns];
            const Rectangle r{x + k % columns * 67, y + 121 + k / columns * 67, 59, 59};
            if (slot(p, icons, id, r, slots[selected] == id)) {
                hover = id;
                if (clicked) slots[selected] = id;
            }
        }
        if (crafting) recipes(data, p, icons, x + 434, y + 121);
        line(x, y + 411, x + panel - 72, y + 411, 1, rim);
        text("Wybierz miejsce na pasku, potem kliknij materiał.", cx, y + 427, 18, muted, true);
        const int barHover = hotbar(data, p, icons, y + 462);
        const int id = hover ? hover : barHover ? barHover : slots[selected];
        text(id ? data.materials[id].name : "Materiały", x, y + 87, 20, gold, false, 400);
        return Action::None;
    }
};

} // namespace roots
