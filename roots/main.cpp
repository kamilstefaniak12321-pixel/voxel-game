#include "engine/game.hpp"
#include <iostream>

int main(int argc, char** argv) {
    try {
        return roots::run(argc,argv);
    } catch (const std::exception& e) {
        std::cerr << e.what() << '\n';
        if (IsWindowReady() && argc==1) {
            EnableCursor();
            while (!WindowShouldClose() && !IsKeyPressed(KEY_ESCAPE)) {
                BeginDrawing();
                ClearBackground(Color{15,32,28,255});
                DrawText("Various Roots  /  Blad uruchamiania",36,54,30,RAYWHITE);
                DrawText(e.what(),36,120,18,BEIGE);
                EndDrawing();
            }
            CloseWindow();
        }
        return 1;
    }
}
