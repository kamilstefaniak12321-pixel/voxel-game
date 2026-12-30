// Osobne narzędzie do przeniesienia zapisów z komputera. Electron jest
// potrzebny tylko do odczytu kopii IndexedDB, nie do uruchomienia gry.
import {
    copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempDisposableSync, readFileSync,
    readdirSync, realpathSync, writeFileSync
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import codec from './legacy/codec.cjs';
import { openPreferences, openWorldDb } from '../native/world-db.mjs';

function copyDirectory(from, to) {
    cpSync(from, to, { recursive: true, filter(file) {
        if (lstatSync(file).isSymbolicLink()) throw new Error('Nie można kopiować dowiązań w profilu.');
        return true;
    } });
}

// Stary EXE dostaje tymczasowy katalog z własnym resources/app.
// Nie uruchamiamy menu, aktualizacji ani skryptów starej aplikacji.
export function readLegacy(temp, executable, fixture = false) {
    const source = dirname(executable);
    if (!existsSync(join(source, 'icudtl.dat')) || !existsSync(join(source, 'locales'))) {
        throw new Error('Wskaż EXE poprzedniej wersji, pozostawiony razem z jej plikami.');
    }
    const runtime = join(temp, 'reader');
    const app = join(runtime, 'resources', 'app');
    const profile = join(temp, 'profile');
    mkdirSync(app, { recursive: true });
    mkdirSync(profile, { recursive: true });
    for (const name of readdirSync(source)) {
        if (/\.(dll|pak|bin|dat)$/i.test(name)) copyFileSync(join(source, name), join(runtime, name));
    }
    const exe = join(runtime, basename(executable));
    copyFileSync(executable, exe);
    copyDirectory(join(source, 'locales'), join(runtime, 'locales'));
    copyFileSync(join(import.meta.dirname, 'legacy', 'read.cjs'), join(app, 'main.cjs'));
    copyFileSync(join(import.meta.dirname, 'legacy', 'codec.cjs'), join(app, 'codec.cjs'));
    writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'vr-reader', main: 'main.cjs' }));
    if (fixture) copyFileSync(join(import.meta.dirname, 'legacy', 'fixture.cjs'), join(app, 'fixture.cjs'));
    const proc = spawnSync(exe, [`--user-data-dir=${profile}`], {
        cwd: temp, windowsHide: true, stdio: 'inherit', timeout: 300000
    });
    if (proc.error) throw proc.error;
    if (proc.status !== 0) throw new Error('Nie udało się odczytać starego profilu. Sprawdź wersję EXE i zamknij obie gry.');
}

function* chunks(temp, index, pages) {
    for (let p = 0; p < pages; p++) {
        yield* codec.decode(readFileSync(join(temp, `${index}-${p}.json`), 'utf8'));
    }
}

function checkDestination(profile, target) {
    // Najpierw rozwiąż istniejące dowiązania, zanim mkdir utworzy katalog.
    let parent = resolve(target);
    while (!existsSync(parent)) {
        if (dirname(parent) === parent) throw new Error('Brak dysku docelowego.');
        parent = dirname(parent);
    }
    const destination = resolve(realpathSync(parent), relative(parent, resolve(target)));
    const rel = relative(profile, destination);
    if (!(rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel))) {
        throw new Error('Wybierz osobny katalog dla nowej gry.');
    }
}

export function importWorlds(source, target, executable) {
    const profile = realpathSync(source);
    if (!existsSync(join(profile, 'IndexedDB'))) throw new Error('Brak IndexedDB w podanym profilu.');
    checkDestination(profile, target);
    const temp = mkdtempDisposableSync(join(tmpdir(), 'vr-read-'));
    try {
        for (const dir of ['IndexedDB', 'Local Storage']) {
            const from = join(profile, dir);
            if (existsSync(from)) copyDirectory(from, join(temp.path, 'profile', dir));
        }
        readLegacy(temp.path, realpathSync(executable));
        const { worlds, pages, settings } = codec.decode(readFileSync(join(temp.path, 'index.json'), 'utf8'));
        mkdirSync(target, { recursive: true });
        const db = openWorldDb(target);
        let copied = 0;
        try {
            for (const [i, info] of worlds.entries()) {
                if (db.save(info, chunks(temp.path, i, pages[i]), { importing: true })) copied++;
            }
        } finally {
            db.close();
        }
        const prefs = openPreferences(target);
        let added = 0;
        try {
            for (const [key, value] of settings) if (prefs.insertMissing(key, value)) added++;
        } finally {
            prefs.close();
        }
        return { worlds: copied, skipped: worlds.length - copied, settings: added };
    } finally {
        temp.remove();
    }
}

async function ask(source, target, exe) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
        console.log('Zamknij obie wersje Various Roots przed kopiowaniem.');
        console.log('Odczyt ze starego profilu   ', source);
        console.log('Kopie w nowej grze          ', target);
        if (!existsSync(exe)) {
            const path = await rl.question('Wklej ścieżkę do Various Roots.exe ze starego folderu gry lub naciśnij Enter, żeby anulować.\n');
            exe = path.trim().replace(/^"|"$/g, '');
            if (!exe) return;
        }
        console.log('Program do odczytu kopii   ', exe);
        console.log('Istniejące światy, skórka i ustawienia pozostaną bez zmian.');
        const answer = await rl.question('Uruchomić kopię starego programu i przenieść dane? Wpisz TAK, aby potwierdzić. ');
        if (answer.trim().toUpperCase() === 'TAK') return exe;
    } finally {
        rl.close();
    }
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
    const [source, target, exe, mode] = process.argv.slice(2);
    if (!source || !target || !exe) {
        console.error('Użycie: node tools/importuj_swiaty.mjs "stary profil" "nowy profil" "ścieżka do starego EXE"');
        process.exitCode = 1;
    } else {
        try {
            const program = mode === '--ask' ? await ask(source, target, exe) : exe;
            if (!program) console.log('Anulowano przenoszenie danych.');
            else {
                const { worlds, skipped, settings } = importWorlds(source, target, program);
                console.log(`Skopiowano światy: ${worlds}, pominięto istniejące: ${skipped}, dodano ustawień: ${settings}.`);
            }
        } catch (error) {
            console.error('Nie udało się dokończyć kopiowania.', error.message);
            process.exitCode = 1;
        }
    }
}
