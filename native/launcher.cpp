#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shlobj.h>
#include <shellapi.h>
#include <string>

namespace {
constexpr wchar_t title[] = L"Various Roots";

// CreateProcessW przyjmuje pojedynczy wiersz. Node musi dostać te same
// argumenty, również puste, zawierające spacje, cudzysłowy i końcowy '\'.
std::wstring quote(const std::wstring& value) {
    std::wstring arg = L"\"";
    size_t slashes = 0;
    for (wchar_t c : value) {
        if (c == L'\\') {
            ++slashes;
            continue;
        }
        arg.append(c == L'"' ? 2 * slashes + 1 : slashes, L'\\');
        slashes = 0;
        arg += c;
    }
    arg.append(2 * slashes, L'\\');
    return arg + L'"';
}

int report(bool smoke, const std::wstring& text, DWORD code) {
    if (!smoke) {
        auto message = text + L"\n\nKod błędu " + std::to_wstring(code);
        MessageBoxW(nullptr, message.c_str(), title, MB_ICONERROR | MB_OK);
    }
    return static_cast<int>(code ? code : 1);
}
}

int WINAPI wWinMain(HINSTANCE, HINSTANCE, PWSTR, int) {
    int argc = 0;
    auto args = CommandLineToArgvW(GetCommandLineW(), &argc);
    if (!args) return report(false, L"Nie udało się odczytać parametrów gry.", GetLastError());
    bool smoke = false;
    std::wstring extra;
    for (int i = 1; i < argc; ++i) {
        if (lstrcmpW(args[i], L"--smoke") == 0) smoke = true;
        extra += L" " + quote(args[i]);
    }
    LocalFree(args);

    if (smoke) {
        SetErrorMode(SEM_FAILCRITICALERRORS | SEM_NOGPFAULTERRORBOX);
    } else {
        // Uchwyt pozostaje otwarty do końca procesu, również w czasie zapisu
        // przy wychodzeniu. Chroni bazę światów i dziennik ostatniego startu.
        HANDLE instance = CreateMutexW(nullptr, FALSE, L"Local\\VariousRoots.Native.Game");
        const auto error = GetLastError();
        if (!instance) return report(false, L"Nie można zabezpieczyć katalogu zapisów.", error);
        if (error == ERROR_ALREADY_EXISTS) {
            MessageBoxW(nullptr, L"Gra jest już uruchomiona.", title, MB_ICONINFORMATION | MB_OK);
            return 0;
        }
    }

    wchar_t path[32768];
    const auto length = GetModuleFileNameW(nullptr, path, ARRAYSIZE(path));
    if (!length || length >= ARRAYSIZE(path)) return report(smoke, L"Nie można odnaleźć gry.", GetLastError());
    const auto root = std::wstring(path).substr(0, std::wstring(path).find_last_of(L'\\'));
    const auto runtime = root + L"\\runtime\\node.exe";
    const auto game = root + L"\\game";
    auto command = quote(runtime) + L" " + quote(game + L"\\native\\entry.mjs") + extra;

    const auto count = GetEnvironmentVariableW(L"LOCALAPPDATA", path, ARRAYSIZE(path));
    if ((!count || count >= ARRAYSIZE(path)) &&
        FAILED(SHGetFolderPathW(nullptr, CSIDL_LOCAL_APPDATA, nullptr, SHGFP_TYPE_CURRENT, path))) {
        return report(smoke, L"Nie można odnaleźć katalogu danych użytkownika.", ERROR_PATH_NOT_FOUND);
    }
    const auto profile = std::wstring(path) + L"\\Various Roots Native";
    const auto created = SHCreateDirectoryExW(nullptr, profile.c_str(), nullptr);
    if (created != ERROR_SUCCESS && created != ERROR_ALREADY_EXISTS) {
        return report(smoke, L"Nie można utworzyć katalogu " + profile, created);
    }
    const auto logName = profile + L"\\last-run.log";
    SECURITY_ATTRIBUTES security{sizeof(SECURITY_ATTRIBUTES), nullptr, TRUE};
    const auto log = CreateFileW(logName.c_str(), GENERIC_WRITE, FILE_SHARE_READ, &security,
                                 CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (log == INVALID_HANDLE_VALUE) return report(smoke, L"Nie można otworzyć " + logName, GetLastError());
    const auto input = CreateFileW(L"NUL", GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_WRITE, &security,
                                   OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (input == INVALID_HANDLE_VALUE) return report(smoke, L"Nie można przygotować wejścia gry.", GetLastError());

    STARTUPINFOW startup{};
    startup.cb = sizeof(startup);
    startup.dwFlags = STARTF_USESTDHANDLES;
    startup.hStdInput = input;
    startup.hStdOutput = startup.hStdError = log;
    PROCESS_INFORMATION process{};
    SetEnvironmentVariableW(L"NODE_OPTIONS", nullptr);
    SetEnvironmentVariableW(L"NODE_PATH", nullptr);
    // Pełna ścieżka do prywatnego środowiska. Nie szukamy node.exe w PATH
    // i nie przepuszczamy argumentów przez powłokę poleceń.
    if (!CreateProcessW(runtime.c_str(), command.data(), nullptr, nullptr, TRUE,
                        CREATE_NO_WINDOW, nullptr, game.c_str(), &startup, &process)) {
        return report(smoke, L"Nie można uruchomić " + runtime + L". Rozpakuj cały folder gry.", GetLastError());
    }
    CloseHandle(input);
    CloseHandle(log);
    CloseHandle(process.hThread);

    DWORD exitCode = 0;
    if (WaitForSingleObject(process.hProcess, INFINITE) != WAIT_OBJECT_0 ||
        !GetExitCodeProcess(process.hProcess, &exitCode)) {
        return report(smoke, L"Nie można ustalić wyniku gry.", GetLastError());
    }
    CloseHandle(process.hProcess);
    if (exitCode) return report(smoke, L"Gra zakończyła się błędem. Dziennik znajduje się w pliku\n" + logName, exitCode);
    return 0;
}
