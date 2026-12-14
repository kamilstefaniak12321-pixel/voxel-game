cmake_minimum_required(VERSION 3.24)
project(VariousRoots VERSION 0.1.2 LANGUAGES C CXX)

include(FetchContent)
include(CTest)
find_package(Threads REQUIRED)

if(NOT CMAKE_CONFIGURATION_TYPES AND NOT CMAKE_BUILD_TYPE)
    set(CMAKE_BUILD_TYPE Release CACHE STRING "Build type" FORCE)
endif()

# Używaj tego samego statycznego CRT w grze, raylib i dołączonym GLFW.
if(MSVC)
    set(CMAKE_POLICY_DEFAULT_CMP0091 NEW)
    set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
endif()
set(BUILD_SHARED_LIBS OFF CACHE BOOL "Static raylib" FORCE)
set(BUILD_EXAMPLES OFF CACHE BOOL "Skip raylib examples")
set(JSON_BuildTests OFF)
FetchContent_Declare(raylib
    URL https://codeload.github.com/raysan5/raylib/tar.gz/refs/tags/5.5
    URL_HASH SHA256=aea98ecf5bc5c5e0b789a76de0083a21a70457050ea4cc2aec7566935f5e258e)
FetchContent_Declare(nlohmann_json
    URL https://codeload.github.com/nlohmann/json/tar.gz/refs/tags/v3.12.0
    URL_HASH SHA256=4b92eb0c06d10683f7447ce9406cb97cd4b453be18d7279320f7b2f025c10187)
FetchContent_MakeAvailable(raylib nlohmann_json)

add_library(roots_engine INTERFACE)
target_compile_features(roots_engine INTERFACE cxx_std_17)
target_link_libraries(roots_engine INTERFACE Threads::Threads nlohmann_json::nlohmann_json raylib)
if(MSVC)
    target_compile_options(roots_engine INTERFACE /utf-8 /bigobj)
elseif(MINGW)
    target_link_options(roots_engine INTERFACE -static)
endif()

add_executable(VariousRoots main.cpp)
target_link_libraries(VariousRoots PRIVATE roots_engine)
set_target_properties(VariousRoots PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY "${CMAKE_CURRENT_BINARY_DIR}/game"
    VS_DEBUGGER_WORKING_DIRECTORY "$<TARGET_FILE_DIR:VariousRoots>")
if(WIN32)
    enable_language(RC)
    target_sources(VariousRoots PRIVATE windows.rc)
    target_include_directories(VariousRoots PRIVATE "${CMAKE_CURRENT_SOURCE_DIR}")
    # WIN32_EXECUTABLE odpowiada /SUBSYSTEM:WINDOWS lub -mwindows.
    set_target_properties(VariousRoots PROPERTIES WIN32_EXECUTABLE TRUE)
    if(MSVC)
        target_link_options(VariousRoots PRIVATE /ENTRY:mainCRTStartup)
    endif()
endif()

# Kopiuj też po zmianie samego JSON-a, bez ponownego linkowania gry.
set(game "$<TARGET_FILE_DIR:VariousRoots>")
add_custom_target(roots_assets
    COMMAND "${CMAKE_COMMAND}" -E copy_directory data "${game}/data"
    COMMAND "${CMAKE_COMMAND}" -E copy_directory shaders "${game}/shaders"
    COMMAND "${CMAKE_COMMAND}" -E copy_directory textures "${game}/textures"
    COMMAND "${CMAKE_COMMAND}" -E copy_directory ../assets/sounds/blocks "${game}/sounds/blocks"
    COMMAND "${CMAKE_COMMAND}" -E copy_if_different ../LICENSE.md "${game}/LICENSE.md"
    COMMAND "${CMAKE_COMMAND}" -E copy_if_different README.md "${game}/README.md"
    COMMAND "${CMAKE_COMMAND}" -E copy_if_different "${raylib_SOURCE_DIR}/LICENSE" "${game}/LICENSE-raylib.txt"
    COMMAND "${CMAKE_COMMAND}" -E copy_if_different "${nlohmann_json_SOURCE_DIR}/LICENSE.MIT" "${game}/LICENSE-json.txt"
    WORKING_DIRECTORY "${CMAKE_CURRENT_SOURCE_DIR}"
    VERBATIM)
add_dependencies(VariousRoots roots_assets)

if(BUILD_TESTING)
    option(ROOTS_TEST_GRAPHICS "Run pixel tests with a hidden OpenGL window" OFF)
    set(roots_tests terrain player world save)
    if(ROOTS_TEST_GRAPHICS)
        list(APPEND roots_tests pixels)
    endif()
    foreach(test IN LISTS roots_tests)
        add_executable(test_${test} tests/${test}.cpp)
        target_link_libraries(test_${test} PRIVATE roots_engine)
        # Asercje w testach obowiązują również przy kompilacji Release.
        if(MSVC)
            target_compile_options(test_${test} PRIVATE /UNDEBUG)
        else()
            target_compile_options(test_${test} PRIVATE -UNDEBUG)
        endif()
        add_test(NAME ${test} COMMAND test_${test}
                 WORKING_DIRECTORY "${CMAKE_CURRENT_SOURCE_DIR}")
    endforeach()
endif()
