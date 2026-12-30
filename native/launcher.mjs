import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

function compiler(name) {
    const local = resolve(import.meta.dirname, '../../llvm-mingw-20261202-ucrt-x86_64');
    if (process.env.LLVM_MINGW) return resolve(process.env.LLVM_MINGW, 'bin', name);
    if (existsSync(join(local, 'bin', name))) return join(local, 'bin', name);
    return name;
}

// Windows obsługuje ikony 256 × 256 skompresowane jako PNG. Oryginalny
// obraz z desktop/icon.png trafia do zasobu bez modyfikacji.
function iconFile() {
    const png = readFileSync(new URL('../desktop/icon.png', import.meta.url));
    if (png.readUInt32BE(16) !== 256 || png.readUInt32BE(20) !== 256) {
        throw new Error('Ikona aplikacji musi mieć wymiary 256 × 256.');
    }
    const header = Buffer.alloc(22);
    header.writeUInt16LE(1, 2);  // ICON
    header.writeUInt16LE(1, 4);  // jeden obraz, szerokość i wysokość 0 oznaczają 256
    header.writeUInt16LE(1, 10);
    header.writeUInt16LE(32, 12);
    header.writeUInt32LE(png.length, 14);
    header.writeUInt32LE(header.length, 18);
    return Buffer.concat([header, png]);
}

function resources(version) {
    if (!/^\d+\.\d+\.\d+$/.test(version) || version.split('.').some(n => +n > 65535)) {
        throw new Error('Niepoprawna wersja aplikacji.');
    }
    const numbers = version.replaceAll('.', ',') + ',0';
    return `1 ICON "icon.ico"
1 VERSIONINFO
FILEVERSION ${numbers}
PRODUCTVERSION ${numbers}
FILEOS 0x40004
FILETYPE 1
BEGIN
    BLOCK "StringFileInfo"
    BEGIN
        BLOCK "041504B0"
        BEGIN
            VALUE "FileDescription", "Various Roots"
            VALUE "FileVersion", "${version}"
            VALUE "OriginalFilename", "Various Roots.exe"
            VALUE "ProductName", "Various Roots"
            VALUE "ProductVersion", "${version}"
        END
    END
    BLOCK "VarFileInfo"
    BEGIN
        VALUE "Translation", 0x0415, 1200
    END
END
`;
}

export function buildLauncher(destination, version) {
    const exe = resolve(destination, 'Various Roots.exe');
    mkdirSync(destination, { recursive: true });
    const cwd = mkdtempSync(join(tmpdir(), 'vr-launcher-'));
    const options = { cwd, windowsHide: true, stdio: 'inherit' };
    try {
        writeFileSync(join(cwd, 'icon.ico'), iconFile());
        writeFileSync(join(cwd, 'launcher.rc'), resources(version));
        execFileSync(compiler('windres.exe'), ['-i', 'launcher.rc', '-o', 'launcher.o', '-O', 'coff'], options);
        execFileSync(compiler('clang++.exe'), ['-std=c++17', '-O2', '-static', '-s', '-municode', '-mwindows',
            '-Wall', '-Wextra', join(import.meta.dirname, 'launcher.cpp'), 'launcher.o', '-lshell32', '-o', exe], options);
        return exe;
    } finally {
        for (const name of ['icon.ico', 'launcher.rc', 'launcher.o']) {
            if (existsSync(join(cwd, name))) unlinkSync(join(cwd, name));
        }
        rmdirSync(cwd);
    }
}
