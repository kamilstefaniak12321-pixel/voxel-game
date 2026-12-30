import { cpSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { basename, join, relative, resolve, sep } from 'node:path';
import { buildLauncher } from './launcher.mjs';
import { root } from './base.mjs';
import pkg from './package.json' with {type:'json'};

const { version } = JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
if (pkg.version!==version) throw Error('Niezgodny numer wersji native/package.json');
if (process.platform!=='win32' || process.arch!=='x64' || process.versions.node.split('.')[0]!=='24') {
    throw Error('Pakowanie wymaga Node 24 dla Windows x64.');
}
const dist = join(root,'dist');
mkdirSync(dist,{recursive:true});
const name = 'Various-Roots-'+version+'-Native-Windows-x64';
const output = mkdtempSync(join(dist,name+'-'));
const game = join(output,'game');
const runtime = join(output,'runtime');
mkdirSync(runtime);
const node = join(runtime,'node.exe');
copyFileSync(process.execPath,node);
const url = 'https://raw.githubusercontent.com/nodejs/node/'+process.version+'/LICENSE';
const response = process.env.NODE_LICENSE ? null : await fetch(url);
if (response && !response.ok) throw Error('Nie można pobrać licencji '+url);
const license = response ? await response.text() : readFileSync(process.env.NODE_LICENSE,'utf8');
if (!license.includes('Node.js') || !license.includes('Permission is hereby granted')) throw Error('Niepoprawna licencja Node.js');
writeFileSync(join(runtime,'LICENSE.txt'),license);

function copy(file,destination=join(game,file),filter) {
    cpSync(join(root,file),destination,{recursive:true,filter});
}
for (const path of ['assets','src','lib','desktop/icon.png','tools/importuj_swiaty.mjs',
    'tools/legacy/codec.cjs','tools/legacy/read.cjs']) copy(path);
copy('native',join(game,'native'),source=>{
    const file = relative(import.meta.dirname,source);
    if (!file) return true;
    if (!file.startsWith('node_modules')) return !['package-windows.mjs','launcher.mjs','launcher.cpp','import.cmd'].includes(file);
    const parts = file.split(sep);
    if (parts.includes('include') || parts.includes('.bin') || /\.(?:lib|pdb|hpp|d\.ts|map)$/.test(file)) return false;
    if (parts[1]==='node-web-audio-api' && file.endsWith('.node')) return file.endsWith('win32-x64-msvc.node');
    return true;
});
for (const file of ['LICENSE.md','docs/licencja.md','docs/zapisy-windows.md','docs/windows-native.md','native/import.cmd']) {
    copy(file,join(output,basename(file)));
}
writeFileSync(join(game,'package.json'),JSON.stringify({name:pkg.name,version,type:'module',private:true}));
const exe = buildLauncher(output,version);
const options = {cwd:game,windowsHide:true,stdio:'inherit'};
execFileSync(node,['native/ui-icons.mjs'],options);
execFileSync(node,['--no-warnings','native/entry.mjs','--smoke'],options);
const temp = output+'.zip';
execFileSync('tar.exe',['-a','-cf',temp,'-C',output,'.'],options);
const zip = join(dist,name+'.zip');
if (!existsSync(zip)) renameSync(temp,zip);
console.log('EXE',exe);
console.log('ZIP',existsSync(temp)?temp:zip);
