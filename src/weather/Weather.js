import * as THREE from 'three';

import { seasonBlend } from '../sky/Seasons.js';

import { LEGACY_TERRAIN_HEIGHT, SEA_LEVEL } from '../config.js';

import { WeatherField, DAY_SECONDS, FLOW_SPEED, TEMP_LAPSE, emptySample, seaState, snowShare, tempAtHeight } from './WeatherField.js';
import { cloudNoiseTexture, CLOUD_NOISE_SIZE } from './CloudNoise.js';
import { cloudUniforms, cloudThreshold, CLOUD_CELL, CLOUD_LEVELS, CLOUD_THICKNESS, CLOUD_TILES, DUST_TOP } from './cloudShader.js';

// ------------------------------------------------------------
// POGODA W GRZE (1.11.0)
//
// Łączy pole pogody (WeatherField.js) z resztą gry:
//   - local   - pogoda nad graczem (wygładzona, żeby światło i wiatr
//               nie skakały),
//   - map     - mapa pogody wokół gracza w teksturze: z niej shadery
//               rysują chmury i ich cienie,
//   - wind    - wiatr w miejscu gracza razem z porywami (rośliny,
//               liście, smugi wiatru),
//   - overcast, depth - ile nieba zasłaniają chmury i jak są grube
//               (światło świata: Sky.cloudCover, Sky.cloudDepth).
// Wszystko liczy się z czasu gry - update(days, ...) co klatkę.
// ------------------------------------------------------------

// Mapa pogody: WEATHER_MAP_SIZE punktów na bok, punkt co
// WEATHER_MAP_TEXEL bloków (razem ponad 16 km - tyle widać chmur).
export const WEATHER_MAP_SIZE = 128;
export const WEATHER_MAP_TEXEL = 128;

// Ile wierszy mapy odświeża się w jednej klatce. Front przesuwa się
// o jeden punkt mapy w ponad 20 s, a cała mapa odświeża się w ok. 2 s.
const ROWS_PER_FRAME = 1;

// O ile wyżej albo niżej stoi podstawa chmur w porach roku
// (wiosna, lato, jesień, zima).
const SEASON_BASE = [0, 22, -10, -24];

// Podstawa chmur z pogodą (od 1.46.0, baseShiftTarget): tyle sekund trwa
// zejście albo podniesienie chmur po zmianie pogody (ok. 3 godzin gry).
const BASE_SHIFT_SECONDS = 180;

// Mokra ziemia: po tylu dobach gry deszcz zmoczy ją całkiem (ok. 25 s),
// a po tylu wyschnie (ok. 6 minut).
const WETTING_DAYS = 0.02;
const DRYING_DAYS = 0.3;

// Świeży opad (od 1.14.0 - z niego bierze się świeży śnieg): po tylu
// dobach gry ulewa zasypie ziemię całkiem (ok. 36 s; słabszy opad
// dłużej), przy jednym stopniu ciepła topnieje w tyle dób (im cieplej,
// tym szybciej), a na mrozie leży kilka dób.
const SNOW_FALL_DAYS = 0.03;
const SNOW_MELT_DAYS = 0.25;
const SNOW_COLD_DAYS = 3;

// Temperatury w teksturze: bajt 0-255 to zakres od TEMP_MIN, szeroki na
// TEMP_SPAN stopni.
export const TEMP_MIN = -40;
export const TEMP_SPAN = 80;

// Zimowa pokrywa śnieżna: leży cała, gdy średnia temperatura (pora roku,
// klimat, wysokość) spada do pierwszej liczby, a znika przy drugiej.
// Świeży śnieg trzyma się do trzeciej i znika przy czwartej (temperatura
// chwili).
export const SNOW_COVER = Object.freeze({ lying: [-3, 1], fresh: [-1, 1.5] });

const tempByte = (temp) => Math.max(0, Math.min(255, Math.round((temp - TEMP_MIN) / TEMP_SPAN * 255)));


// Pokrywa śnieżna 0-1 z odczytu mapy - ten sam rachunek co w shaderze
// (cloudShader.js - snowCoverAt): zimowa pokrywa z powolnej temperatury
// albo świeży śnieg z niedawnego opadu, gdy jest dość zimno.

export function snowCover(fresh, tempNow, tempSlow) {

    const lying = 1 - ramp(SNOW_COVER.lying[0], SNOW_COVER.lying[1], tempSlow);
    const recent = fresh * (1 - ramp(SNOW_COVER.fresh[0], SNOW_COVER.fresh[1], tempNow));

    return Math.max(lying, recent);

}

const mod = (value, size) => ((value % size) + size) % size;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

function ramp(a, b, x) {

    const t = clamp01((x - a) / (b - a));

    return t * t * (3 - 2 * t);

}

// smoothstep z GLSL (może mieć krawędzie w odwrotnej kolejności).
const smoothstep = ramp;

// Próbka tekstury RGBA (bajty, bok N, powtarzana) jak LinearFilter w GPU:
// fx, fz - położenie w tekselach (środek tekselu i = i + 0.5 - 0.5).
function bilinear(data, N, fx, fz, channel) {

    const x0 = Math.floor(fx), z0 = Math.floor(fz);
    const tx = fx - x0, tz = fz - z0;
    const a = data[(mod(z0, N) * N + mod(x0, N)) * 4 + channel];
    const b = data[(mod(z0, N) * N + mod(x0 + 1, N)) * 4 + channel];
    const c = data[(mod(z0 + 1, N) * N + mod(x0, N)) * 4 + channel];
    const d = data[(mod(z0 + 1, N) * N + mod(x0 + 1, N)) * 4 + channel];

    return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;

}


// Każda mapa zbiera swoje zmienione wiersze między dwiema klatkami.
class WeatherTexture extends THREE.DataTexture {

    constructor(size) {
        super(new Uint8Array(size * size * 4), size, size, THREE.RGBAFormat);
        this.wrapS = this.wrapT = THREE.RepeatWrapping;
        this.magFilter = this.minFilter = THREE.LinearFilter;
        this.generateMipmaps = false;

        // Widok na te same cztery bajty pozwala porównać cały teksel po zaokrągleniu.
        this.texels = new Uint32Array(this.image.data.buffer);
        this.dirtyRows = new Uint8Array(size);
        this.firstRow = size;
        this.endRow = 0;
        this.onUpdate = () => { this.uploaded = true; };
        this.requestFullUpload();
    }

    requestFullUpload() {
        this.uploaded = false;
        this.dirtyRows.fill(0, this.firstRow, this.endRow);
        this.firstRow = this.dirtyRows.length;
        this.endRow = 0;
        this.needsUpdate = true;
    }

    changedRow(row) {
        if (!this.uploaded) return;
        this.dirtyRows[row] = 1;
        this.firstRow = Math.min(row, this.firstRow);
        this.endRow = Math.max(row + 1, this.endRow);
    }

    uploadRows(renderer, strip, position) {
        if (this.firstRow >= this.endRow) return;
        const { width, data } = this.image;
        const stride = width * 4;
        let row = this.firstRow;
        while (row < this.endRow) {
            if (!this.dirtyRows[row]) { row++; continue; }
            const start = row;
            while (row < this.endRow && this.dirtyRows[row]) row++;
            if (row - start === this.image.height) {
                // Pełna mapa czeka na zwykłe przesłanie Three. Także po utracie
                // kontekstu jej inicjalizacja i aktualizacja są jednym zapisem.
                this.requestFullUpload();
                return;
            }
            strip.image.width = width;
            strip.image.height = row - start;
            strip.image.data = data.subarray(start * stride, row * stride);
            renderer.copyTextureToTexture(position.set(0, start), strip, this);
        }
        this.dirtyRows.fill(0, this.firstRow, this.endRow);
        this.firstRow = this.dirtyRows.length;
        this.endRow = 0;
    }

}

// Punkt świata (ix, iz) leży zawsze w tym samym miejscu tekstury
// (zawinięcie), więc gdy gracz idzie, dolicza się tylko nowy pasek.
export class WeatherMap {

    constructor(field) {

        const N = WEATHER_MAP_SIZE;

        this.field = field;
        this.texture = new WeatherTexture(N);
        this.data = this.texture.image.data;
        // Źródło copyTextureToTexture jest widokiem na tablicę mapy, bez osobnego bufora GPU.
        this.strip = new THREE.DataTexture();
        this.stripPosition = new THREE.Vector2();

        // Druga tekstura (od 1.12.0): R opad, G burza, B mokra ziemia,
        // A pył w powietrzu (od 1.15.0; na mokrej ziemi go nie ma).
        // Mokra ziemia pamięta deszcz: moknie w kilkadziesiąt
        // sekund, schnie kilka minut - dlatego trzyma własny stan (wet)
        // i czas ostatniego liczenia każdego punktu (wetTime).
        this.rainTexture = new WeatherTexture(N);
        this.rain = this.rainTexture.image.data;

        this.wet = new Float32Array(N * N);
        this.wetTime = new Float64Array(N * N).fill(-1);

        // Trzecia tekstura (od 1.14.0): R świeży opad (pamięta go jak
        // mokra ziemia deszcz), G temperatura teraz, B temperatura powolna
        // (pora roku i klimat) - obie na poziomie morza - A szron.
        this.snowTexture = new WeatherTexture(N);
        this.snow = this.snowTexture.image.data;
        this.onContextRestored = () => {
            this.texture.requestFullUpload();
            this.rainTexture.requestFullUpload();
            this.snowTexture.requestFullUpload();
        };

        this.fresh = new Float32Array(N * N);
        this.temp = new Float32Array(N * N);
        this.tempSlow = new Float32Array(N * N);

        // Najniższe temperatury i największy szron w oknie (z ostatniego
        // pełnego obiegu) - czy śnieg i szron są w ogóle możliwe.
        this.minTemp = 20;
        this.minSlow = 20;
        this.maxFrost = 0;
        this.sweepTemp = 99;
        this.sweepSlow = 99;
        this.sweepFrost = 0;
        this.maxFresh = 0;
        this.sweepFresh = 0;

        // Najwięcej pyłu w oknie (z ostatniego pełnego obiegu; rosnący -
        // od razu, jak burza).
        this.maxDust = 0;
        this.sweepDust = 0;

        // Największy opad i burza w oknie (z ostatniego pełnego obiegu).
        this.maxRain = 0;
        this.sweepRain = 0;
        this.maxStorm = 0;
        this.sweepStorm = 0;

        // Lewy górny róg okna (w punktach mapy) albo null przed pierwszym
        // liczeniem.
        this.originX = null;
        this.originZ = null;

        this.row = 0;
        this.systems = [];
        this.sample = emptySample();

        // Największe piętrzenie chmur w oknie (z ostatniego pełnego obiegu).
        this.maxThick = 0;
        this.sweepThick = 0;
        this.sweepTime = 0;

    }


    // keep - punkt był już w oknie: mokra ziemia pamięta poprzedni stan.
    // Nowe paski i liczenie od nowa zaczynają od tego, co pada teraz.

    writeRow(iz, x0, x1, t, keep = false) {

        const N = WEATHER_MAP_SIZE;
        const sample = this.sample;
        const z = (iz + 0.5) * WEATHER_MAP_TEXEL;
        const textureRow = mod(iz, N);
        const row = textureRow * N;
        let cloudsChanged = false, rainChanged = false, snowChanged = false;

        for (let ix = x0; ix < x1; ix++) {

            this.field.sample((ix + 0.5) * WEATHER_MAP_TEXEL, z, t, sample, this.systems);

            const cell = row + mod(ix, N);
            const k = cell * 4;
            const oldClouds = this.texture.texels[cell];
            const oldRain = this.rainTexture.texels[cell];
            const oldSnow = this.snowTexture.texels[cell];

            this.data[k] = Math.round(sample.low * 255);
            this.data[k + 1] = Math.round(sample.thick * 255);
            this.data[k + 2] = Math.round(sample.mid * 255);
            this.data[k + 3] = Math.round(sample.high * 255);

            if (sample.low > 0.03 && sample.thick > this.sweepThick) {
                this.sweepThick = sample.thick;
            }

            // (Mokro robi się od deszczu, nie od śniegu.)
            const target = Math.min(1, sample.rain * 3) * (1 - snowShare(sample.temp));
            const elapsed = t - this.wetTime[cell];
            const remembered = keep && this.wetTime[cell] >= 0 && elapsed >= 0;

            let wet = target;

            if (remembered) {

                const before = this.wet[cell];

                wet = target > before
                    ? Math.min(target, before + elapsed / WETTING_DAYS)
                    : Math.max(target, before - elapsed / DRYING_DAYS);

            }

            this.wet[cell] = wet;
            this.wetTime[cell] = t;

            this.rain[k] = Math.round(sample.rain * 255);
            this.rain[k + 1] = Math.round(sample.storm * 255);
            this.rain[k + 2] = Math.round(wet * 255);
            // Pył podnosi się tylko z suchej ziemi.
            const dust = sample.dust * (1 - wet);

            this.rain[k + 3] = Math.round(dust * 255);

            if (dust > this.sweepDust) {
                this.sweepDust = dust;
                if (dust > this.maxDust) this.maxDust = dust;
            }

            // Świeży opad: przybywa, póki pada (im mocniej, tym szybciej),
            // w cieple topnieje, na mrozie leży.

            let fresh = Math.min(1, sample.rain * 2.5);

            if (remembered) {

                const melt = sample.temp > 0
                    ? (1 + sample.temp / 3) / SNOW_MELT_DAYS
                    : 1 / SNOW_COLD_DAYS;

                fresh = clamp01(this.fresh[cell] + elapsed * (sample.rain / SNOW_FALL_DAYS - melt));

            }

            this.fresh[cell] = fresh;
            this.temp[cell] = sample.temp;
            this.tempSlow[cell] = sample.tempSlow;

            this.snow[k] = Math.round(fresh * 255);
            this.snow[k + 1] = tempByte(sample.temp);
            this.snow[k + 2] = tempByte(sample.tempSlow);
            this.snow[k + 3] = Math.round(sample.frost * 255);

            cloudsChanged ||= oldClouds !== this.texture.texels[cell];
            rainChanged ||= oldRain !== this.rainTexture.texels[cell];
            snowChanged ||= oldSnow !== this.snowTexture.texels[cell];

            if (sample.temp < this.sweepTemp) this.sweepTemp = sample.temp;
            if (sample.tempSlow < this.sweepSlow) this.sweepSlow = sample.tempSlow;
            if (sample.frost > this.sweepFrost) this.sweepFrost = sample.frost;

            if (fresh > this.sweepFresh) {
                this.sweepFresh = fresh;
                if (fresh > this.maxFresh) this.maxFresh = fresh;
            }

            if (sample.rain > this.sweepRain) {
                this.sweepRain = sample.rain;
            }

            if (sample.storm > this.sweepStorm) {

                this.sweepStorm = sample.storm;

                // Nadciągająca burza liczy się od razu, nie po obiegu.
                if (sample.storm > this.maxStorm) this.maxStorm = sample.storm;

            }

        }

        if (cloudsChanged) this.texture.changedRow(textureRow);
        if (rainChanged) this.rainTexture.changedRow(textureRow);
        if (snowChanged) this.snowTexture.changedRow(textureRow);
    }


    // Lista układów na czas jednego obiegu. Cały obieg liczy się dla tej
    // samej chwili (sweepTime) - układy i próbki muszą do siebie pasować.

    gather(x, z, t) {

        this.sweepTime = t;
        this.field.systemsNear(x, z, t, WEATHER_MAP_SIZE * WEATHER_MAP_TEXEL * 0.5, this.systems);

    }


    // Co klatkę: okno podąża za graczem, a jeden wiersz dostaje świeżą
    // pogodę. force - przelicz wszystko od razu (np. po /pogoda ustaw).

    update(x, z, t, force = false) {

        const N = WEATHER_MAP_SIZE;
        const originX = Math.floor(x / WEATHER_MAP_TEXEL) - N / 2;
        const originZ = Math.floor(z / WEATHER_MAP_TEXEL) - N / 2;
        const shiftX = this.originX === null ? N : originX - this.originX;
        const shiftZ = this.originZ === null ? N : originZ - this.originZ;

        if (force || Math.abs(shiftX) >= N || Math.abs(shiftZ) >= N) {

            // Pierwsze liczenie albo daleki skok: całe okno od nowa.

            this.gather(x, z, t);
            this.sweepThick = 0;
            this.sweepRain = 0;
            this.sweepStorm = 0;
            this.sweepTemp = this.sweepSlow = 99;
            this.sweepFrost = this.sweepFresh = this.sweepDust = 0;

            // (Po /pogoda ustaw - force - okno stoi w miejscu, więc mokra
            // ziemia zostaje; po dalekim skoku zaczyna od nowa.)
            const keep = force && Math.abs(shiftX) < N && Math.abs(shiftZ) < N;

            for (let iz = originZ; iz < originZ + N; iz++) {
                this.writeRow(iz, originX, originX + N, t, keep);
            }

            this.maxThick = this.sweepThick;
            this.maxRain = this.sweepRain;
            this.maxStorm = this.sweepStorm;
            this.minTemp = this.sweepTemp;
            this.minSlow = this.sweepSlow;
            this.maxFrost = this.sweepFrost;
            this.maxFresh = this.sweepFresh;
            this.maxDust = this.sweepDust;
            this.row = 0;

        }
        else {

            if (shiftX !== 0 || shiftZ !== 0) {

                // Nowe paski na brzegu okna - dla chwili bieżącego obiegu
                // (lista układów sięga z zapasem poza okno).

                t = this.sweepTime;
                this.gather(x, z, t);

                const fromX = shiftX > 0 ? originX + N - shiftX : originX;
                const toX = shiftX > 0 ? originX + N : originX - shiftX;

                if (shiftX !== 0) {
                    for (let iz = originZ; iz < originZ + N; iz++) {
                        this.writeRow(iz, fromX, toX, t);
                    }
                }

                const fromZ = shiftZ > 0 ? originZ + N - shiftZ : originZ;
                const toZ = shiftZ > 0 ? originZ + N : originZ - shiftZ;

                for (let iz = fromZ; iz < toZ; iz++) {
                    this.writeRow(iz, originX, originX + N, t);
                }

            }

            // Obieg odświeżania: na początku obiegu nowa lista układów.

            for (let k = 0; k < ROWS_PER_FRAME; k++) {

                if (this.row === 0) {
                    this.gather(x, z, t);
                    this.sweepThick = 0;
                    this.sweepRain = 0;
                    this.sweepStorm = 0;
                    this.sweepTemp = this.sweepSlow = 99;
                    this.sweepFrost = this.sweepFresh = this.sweepDust = 0;
                }

                this.writeRow(originZ + this.row, originX, originX + N, this.sweepTime, true);
                this.row++;

                if (this.row >= N) {
                    this.row = 0;
                    this.maxThick = this.sweepThick;
                    this.maxRain = this.sweepRain;
                    this.maxStorm = this.sweepStorm;
                    this.minTemp = this.sweepTemp;
                    this.minSlow = this.sweepSlow;
                    this.maxFrost = this.sweepFrost;
                    this.maxFresh = this.sweepFresh;
                    this.maxDust = this.sweepDust;
                }

            }

        }

        this.originX = originX;
        this.originZ = originZ;

    }

    uploadRows(renderer) {
        if (this.canvas !== renderer.domElement) {
            this.canvas?.removeEventListener('webglcontextrestored', this.onContextRestored);
            this.canvas = renderer.domElement;
            this.canvas?.addEventListener('webglcontextrestored', this.onContextRestored);
            this.onContextRestored();
        }
        this.texture.uploadRows(renderer, this.strip, this.stripPosition);
        this.rainTexture.uploadRows(renderer, this.strip, this.stripPosition);
        this.snowTexture.uploadRows(renderer, this.strip, this.stripPosition);
    }


    // Odczyt z mapy po stronie gry (najbliższy punkt): kanał drugiej
    // tekstury w miejscu (x, z): 0 opad, 1 burza, 2 mokra ziemia, 3 pył.

    read(x, z, channel) {

        const N = WEATHER_MAP_SIZE;
        const ix = mod(Math.floor(x / WEATHER_MAP_TEXEL), N);
        const iz = mod(Math.floor(z / WEATHER_MAP_TEXEL), N);

        return channel === 2 ? this.wet[iz * N + ix] : this.rain[(iz * N + ix) * 4 + channel] / 255;

    }


    // Świeży opad zapamiętany w miejscu (x, z), 0-1 (najbliższy punkt).

    freshAt(x, z) {

        const N = WEATHER_MAP_SIZE;

        return this.fresh[mod(Math.floor(z / WEATHER_MAP_TEXEL), N) * N + mod(Math.floor(x / WEATHER_MAP_TEXEL), N)];

    }


    // Zasypuje albo czyści świeży opad w całym oknie (komenda).

    fillFresh(value) {

        this.fresh.fill(value);
        this.maxFresh = this.sweepFresh = value;

        const byte = Math.round(value * 255);
        for (let k = 0; k < this.snow.length; k += 4) {
            if (this.snow[k] === byte) continue;
            this.snow[k] = byte;
            this.snowTexture.changedRow(Math.floor(k / (WEATHER_MAP_SIZE * 4)));
        }

    }


    dispose() {

        this.canvas?.removeEventListener('webglcontextrestored', this.onContextRestored);
        this.texture.dispose();
        this.rainTexture.dispose();
        this.snowTexture.dispose();

    }

}


export class Weather {

    // seed    - ziarno świata,
    // climate - opcjonalnie (x, z) => wilgotność miejsca -1..1,
    // warmth  - opcjonalnie (x, z) => ciepło klimatu -1..1 (temperatura),
    // sea     - opcjonalnie (x, z) => 0-1: czy to otwarte morze (sztorm).

    // terrainTop - najwyższy możliwy teren (generator.top),
    // seaLevel  - poziom morza świata (teren 346: 96),
    // lapseScale - mnożnik ochłodzenia z wysokością (TEMP_LAPSE; teren 346: 0,4),
    // cloudLift - o ile wyżej niż w starym terenie są chmury (teren 346),
    // cloudDrop, cloudRise - o ile podstawa chmur opada w deszczowej,
    //   pochmurnej pogodzie i podnosi się w pogodnej, suchej (od 1.46.0,
    //   teren 346: raz szczyty giną w chmurach, raz chmury płyną nad nimi).

    constructor(seed, { climate = null, warmth = null, sea = null, terrainTop = LEGACY_TERRAIN_HEIGHT,
        seaLevel = SEA_LEVEL, lapseScale = 1, cloudLift = 0, cloudDrop = 0, cloudRise = 0 } = {}) {

        this.field = new WeatherField(seed, { climate, warmth });
        this.seaAt = sea;

        // Najwyższy możliwy teren świata (generator.top): wyżej gracz lata,
        // ale zima go nie dogania, a shader śniegu liczy się do tej wysokości.
        // Do 1.43 było to CHUNK_HEIGHT (128) - od 1.44.0 świat ma 346 bloków,
        // a teren starych światów dalej kończy się na 128.
        this.terrainTop = terrainTop;

        // Poziom morza, ochłodzenie na blok wysokości i wysokości chmur
        // tego świata (od 1.45.0 - teren 346 ma morze i góry wyżej).
        this.seaLevel = seaLevel;
        this.lapse = TEMP_LAPSE * lapseScale;
        this.cloudLift = cloudLift;
        this.cloudDrop = cloudDrop;
        this.cloudRise = cloudRise;

        // Podstawa chmur z komendy (/pogoda chmury) albo null - z pogody.
        this.baseOverride = null;

        // Ile pogoda obniża (+) albo podnosi (-) podstawę chmur - zmienia
        // się powoli (front nie spuszcza chmur w sekundę).
        this.baseShift = null;
        this.dustTop = DUST_TOP + (seaLevel - SEA_LEVEL);

        this.map = new WeatherMap(this.field);

        this.raw = emptySample();
        this.local = emptySample();
        this.ready = false;

        this.days = 0;
        this.clock = 0;

        this.overcast = 0;
        this.depth = 0;

        this.wind = { x: 0, z: 0, speed: 0, gust: 0, angle: 0 };

        // Jak mocno kołyszą się rośliny (1 - zwykły wiatr).
        this.sway = 1;

        // Cienie chmur na terenie (ustawienie).
        this.shadows = true;

        // Mokra ziemia i kałuże na terenie (ustawienie).
        this.wetSurfaces = true;

        // Mokra ziemia pod graczem (0-1, z mapy - pamięta niedawny deszcz).
        this.wetness = 0;

        // Mgła nad graczem (0-1): poranna z pola pogody, lekka po deszczu
        // albo ustawiona komendą (fogOverride: 0-1 albo null).
        this.fog = 0;
        this.fogOverride = null;

        // Tęcza i halo (0-1) - setSky. rainbowOverride: komenda /pogoda tecza.
        this.rainbow = 0;
        this.halo = 0;
        this.rainbowOverride = null;

        // Grad (od 1.13.0): ile go teraz pada (0-1; hailOverride - komenda
        // /pogoda grad) i ile leży na ziemi (hailCover) wokół miejsca,
        // w którym spadł (hailSpot).
        this.hail = 0;
        this.hailOverride = null;
        this.hailCover = 0;
        this.hailSpot = { x: 0, z: 0 };

        // Zima (od 1.14.0). temperature - temperatura powietrza tam, gdzie
        // stoi gracz (na jego wysokości), snowShare - jaka część opadu jest
        // śniegiem (0 deszcz, 1 śnieg), snowCover - ile śniegu leży pod
        // graczem (0-1), frost - szron (0-1). snowSurfaces - ustawienie
        // "Pokrywa śnieżna". coverOverride, frostOverride - komendy.
        this.temperature = 10;
        this.snowShare = 0;
        this.snowCover = 0;
        this.frost = 0;
        this.snowSurfaces = true;
        this.coverOverride = null;
        this.frostOverride = null;

        // Pustynia i morze (od 1.15.0). dust - pył w powietrzu nad graczem
        // (0-1: mgiełka, pył, burza piaskowa), dustWall - ile z niego
        // niesie ściana pyłu frontu albo burzy (haboob), arid - suchość
        // miejsca (1 - pustynia). dustOverride - komenda /pogoda pyl.
        // sea - stan morza pod graczem (0-1: od fali po sztorm; poza
        // morzem 0), seaMask - czy to otwarte morze, seaOverride - komenda.
        this.dust = 0;
        this.dustWall = 0;
        this.arid = 0;
        this.dustOverride = null;
        this.sea = 0;
        this.seaMask = 0;
        this.seaOverride = null;

        this.thickness = CLOUD_THICKNESS[0];
        this.base = CLOUD_LEVELS.low + cloudLift;
        this.precipitationAtEye = 1;
        this.season = [0, 0, 0, 0];
        this.refresh = false;

        cloudUniforms.uWeatherMap.value = this.map.texture;
        cloudUniforms.uWeatherRain.value = this.map.rainTexture;
        cloudUniforms.uWeatherSnow.value = this.map.snowTexture;
        cloudUniforms.uCloudNoise.value = cloudNoiseTexture();
        cloudUniforms.uWeatherScale.value = 1 / (WEATHER_MAP_SIZE * WEATHER_MAP_TEXEL);

    }


    // days - czas gry, dt - czas klatki (s), (x, z) - gdzie jest gracz,
    // y - na jakiej wysokości (temperatura spada z wysokością).

    update(days, dt, x, z, y = this.seaLevel) {

        if (this.ready && Math.abs(days - this.days) > 0.75) this.reset();
        this.days = days;
        this.clock += dt;

        const raw = this.field.sample(x, z, days, this.raw);
        const local = this.local;
        const fresh = !this.ready;

        // Pogoda liczona od nowa (start, sen, komenda) - podstawa chmur
        // też od razu na swoje miejsce.
        if (fresh) this.baseShift = null;

        // Wygładzenie w czasie (ok. 1,5 s); pierwsza próbka od razu.
        const k = this.ready ? 1 - Math.exp(-Math.max(0, dt) / 1.5) : 1;

        for (const key of ['low', 'thick', 'mid', 'high', 'rain', 'storm', 'hail', 'clear', 'fog', 'windX', 'windZ', 'gust', 'temp', 'tempSlow', 'frost', 'arid', 'dust', 'wall']) {
            local[key] += (raw[key] - local[key]) * k;
        }

        local.speed = Math.hypot(local.windX, local.windZ);
        local.angle = Math.atan2(local.windZ, local.windX);

        this.ready = true;

        // Ile nieba jest zasłonięte (do światła świata): chmury niskie
        // liczą się dopiero, gdy się zamykają - między kłębami świeci
        // słońce, a ich cienie rysują się osobno.

        // Ponad chmurami niskimi (szczyt nad morzem chmur, lot) nie
        // zasłaniają już one nieba - nad nimi świeci słońce (od 1.46.0).
        const above = y > this.base && !fresh ? ramp(0, 16, y - this.base - this.cloudColumnAt(x, z)) : 0;
        const lowCover = ramp(0.5, 0.95, local.low) * (1 - above);

        this.overcast = clamp01(
            lowCover +
            0.5 * ramp(0.45, 1, local.mid) * (1 - lowCover) +
            0.18 * local.high
        );

        // Grube, piętrzące się chmury (deszczowe, burzowe) - ciemniej.
        this.depth = ramp(0.7, 1, local.low) * ramp(0.35, 0.95, local.thick) * (1 - above);

        this.map.update(x, z, days, this.refresh);
        this.refresh = false;

        // Mokra ziemia pod graczem i mgła: po deszczu, gdy przestaje
        // padać, nad mokrą ziemią unosi się lekka mgiełka.

        this.wetness = this.map.read(x, z, 2);
        this.fog = clamp01(this.fogOverride ?? Math.max(local.fog, 0.2 * this.wetness * ramp(0.12, 0.02, local.rain)));

        // Mgła zasłania niebo jak chmury.
        this.overcast = Math.max(this.overcast, 0.75 * this.fog);

        this.updateUniforms(days, dt);
        // Opad przy kamerze zanika w dolnej części warstwy, która go zasila.
        // Wyżej, patrząc w dół, nadal widzimy kurtyny deszczu nad terenem.
        const layerDepth = CLOUD_THICKNESS[0] + (CLOUD_THICKNESS[1] - CLOUD_THICKNESS[0]) * local.thick;
        this.precipitationAtEye = 1 - ramp(this.base, this.base + 0.35 * layerDepth, y);
        this.updateWind();

        // Pył: tylko nad suchą ziemią (po deszczu go nie ma). Shadery
        // czytają go z mapy, gdy gdzieś w okolicy jest.

        const dryGround = 1 - this.wetness;

        this.arid = local.arid;
        this.dust = clamp01(this.dustOverride ?? local.dust * dryGround);
        this.dustWall = this.dustOverride !== null ? 0 : clamp01(local.wall * dryGround);

        cloudUniforms.uDust.value.set(
            this.map.maxDust > 0.04 || this.dust > 0.04 ? 1 : 0, this.dustTop, this.dust,
            mod(days * DAY_SECONDS * 0.0016, 1));

        // Stan morza: wiatr nad otwartym morzem (albo komenda). Liczy się
        // wiatr bez chwilowych porywów, a fale rosną i opadają powoli
        // (kilkanaście sekund) - morze nie nadąża za każdym podmuchem.

        this.seaMask = this.seaAt ? clamp01(this.seaAt(x, z)) : 0;

        const seaTarget = clamp01(this.seaOverride ?? this.seaMask * seaState(local.speed));

        this.sea += (seaTarget - this.sea) * (fresh || this.seaOverride !== null ? 1 : 1 - Math.exp(-Math.max(0, dt) / 12));

        // Kurtyny deszczu na horyzoncie: tylko gdy w okolicy gdzieś pada;
        // smugi pochylają się z wiatrem.

        cloudUniforms.uRainVeil.value.set(
            this.map.maxRain > 0.03 ? 1 : 0, local.angle, Math.min(1.2, local.speed / 9), 0);

        cloudUniforms.uWetness.value = this.wetSurfaces ? 1 : 0;

        // Burza w okolicy: chmury nad nią ciemnieją (shader czyta wtedy
        // jej siłę z mapy).
        cloudUniforms.uStorm.value.x = this.map.maxStorm > 0.03 ? 1 : 0;

        // Grad: nalot rośnie, póki pada (kilkanaście sekund do pełnego),
        // potem topnieje ponad minutę. Leży tam, gdzie spadł.

        this.hail = clamp01(this.hailOverride ?? local.hail);

        const step = Math.max(0, Math.min(0.5, dt));

        if (this.hail > 0.05) {
            this.hailCover = Math.min(1, this.hailCover + step * this.hail / 14);
            this.hailSpot.x = x;
            this.hailSpot.z = z;
        }
        else {
            this.hailCover = Math.max(0, this.hailCover - step / 80);
        }

        cloudUniforms.uHailGround.value.set(this.hailSpot.x, this.hailSpot.z, this.wetSurfaces ? this.hailCover : 0);

        // Zima: temperatura na wysokości gracza decyduje, czy pada deszcz,
        // czy śnieg; pokrywa pod graczem - ten sam rachunek co w shaderze.

        // (Nie wyżej niż najwyższy teren - lot ponad chmury nie robi zimy.)
        const height = Math.min(y, this.terrainTop);

        this.temperature = tempAtHeight(local.temp, height, this.seaLevel, this.lapse);
        this.snowShare = snowShare(this.temperature);
        this.snowCover = this.coverOverride ?? snowCover(this.map.freshAt(x, z), this.temperature, tempAtHeight(local.tempSlow, height, this.seaLevel, this.lapse));
        this.frost = clamp01(this.frostOverride ?? local.frost) * (1 - this.snowCover);

        // Shadery liczą śnieg tylko wtedy, gdy gdzieś w oknie mapy może
        // leżeć: w najwyższych górach jest o kilka stopni chłodniej niż
        // na poziomie morza.

        const peaks = this.lapse * (this.terrainTop - this.seaLevel);
        const possible = this.coverOverride !== null ||
            this.map.minSlow - peaks < SNOW_COVER.lying[1] ||
            (this.map.maxFresh > 0.01 && this.map.minTemp - peaks < SNOW_COVER.fresh[1]);

        cloudUniforms.uSnow.value.set(this.snowSurfaces && possible ? 1 : 0, this.lapse, this.seaLevel, this.coverOverride ?? -1);
        cloudUniforms.uFrost.value = this.snowSurfaces && (this.frostOverride ?? this.map.maxFrost) > 0.02 ? (this.frostOverride ?? -1) : -2;

    }


    // Opad, którego nie ma w polu pogody (komenda /pogoda deszcz albo
    // snieg): zasypuje świeżym opadem okolicę punktu (x, z). amount -
    // natężenie 0-1, days - ile dób gry trwał.

    addPrecipitation(x, z, amount, days) {

        const map = this.map;
        const N = WEATHER_MAP_SIZE;
        const gain = Math.max(0, amount * days / SNOW_FALL_DAYS);
        const cx = Math.floor(x / WEATHER_MAP_TEXEL);
        const cz = Math.floor(z / WEATHER_MAP_TEXEL);

        for (let dz = -2; dz <= 2; dz++) {
            for (let dx = -2; dx <= 2; dx++) {

                const row = mod(cz + dz, N);
                const cell = row * N + mod(cx + dx, N);
                const fresh = Math.min(1, map.fresh[cell] + gain);

                map.fresh[cell] = fresh;
                const byte = Math.round(fresh * 255);
                if (map.snow[cell * 4] !== byte) {
                    map.snow[cell * 4] = byte;
                    map.snowTexture.changedRow(row);
                }

                if (fresh > map.maxFresh) map.maxFresh = fresh;

            }
        }

    }


    // Po zmianie pogody komendą: mapa od razu, bez wygładzania.

    reset() {

        this.refresh = true;
        this.ready = false;

    }


    updateUniforms(days, dt = 0) {

        const seconds = days * DAY_SECONDS;
        const angle = this.field.flow.angle;
        const drift = cloudUniforms.uCloudDrift.value;

        // Wzór płynie z wiatrem: próbkuje się go w miejscu cofniętym
        // o drogę, którą przebył. Każde piętro ma swoją prędkość i trochę
        // inny kierunek; grupy chmur niskich płyną wolniej niż kłęby,
        // więc chmury powoli zmieniają kształt.

        const set = (vector, first, direction, speed, tile) => {

            const distance = seconds * FLOW_SPEED * speed;
            const x = mod(-Math.cos(direction) * distance, tile);
            const z = mod(-Math.sin(direction) * distance, tile);

            if (first) {
                vector.x = x;
                vector.y = z;
            }
            else {
                vector.z = x;
                vector.w = z;
            }

            return distance;

        };

        set(drift[0], true, angle, 1, CLOUD_TILES.low);
        set(drift[0], false, angle + 0.1, 0.86, CLOUD_TILES.group);
        set(drift[1], true, angle + 0.14, 1.25, CLOUD_TILES.mid);
        // Obrócone włókna mają własną oś. Zawijają się wzdłuż wiatru,
        // żeby nie przeskakiwały przy zawinięciu tekstury na osi X lub Z.
        this.cirrusAngle = angle - 0.26;
        const distance = set(drift[1], false, this.cirrusAngle, 1.9, CLOUD_TILES.high);
        this.cirrusShift = mod(-distance, CLOUD_TILES.high);

        // Podstawa chmur: latem wyżej, zimą niżej, w deszczu opada.

        const season = seasonBlend(days, this.season);
        const shift = this.baseShiftTarget();

        // (Powoli - ok. 3 godzin gry: chmury nie spadają na góry w oczach.)
        this.baseShift = this.baseShift === null ? shift : this.baseShift + (shift - this.baseShift) * (1 - Math.exp(-Math.max(0, dt) / BASE_SHIFT_SECONDS));

        const base = this.baseOverride ?? (CLOUD_LEVELS.low + this.cloudLift - this.baseShift +
            season[0] * SEASON_BASE[0] + season[1] * SEASON_BASE[1] + season[2] * SEASON_BASE[2] + season[3] * SEASON_BASE[3]);

        // Grubość warstwy, w której shader szuka chmur: tyle, ile ma
        // najwyższa chmura w okolicy (rośnie od razu, maleje powoli).

        const needed = (CLOUD_THICKNESS[0] + (CLOUD_THICKNESS[1] - CLOUD_THICKNESS[0]) * this.map.maxThick) * 1.3 + 8;

        this.thickness = needed > this.thickness ? needed : this.thickness + (needed - this.thickness) * 0.02;

        // Wysokość podstawy chmur niskich (y świata).
        this.base = base;

        cloudUniforms.uCloudLevels.value.set(base, this.thickness, CLOUD_LEVELS.mid + this.cloudLift, CLOUD_LEVELS.high + this.cloudLift);

    }


    // O ile pogoda obniża podstawę chmur (bloki; ujemne - podnosi): nisko
    // przy deszczu, mgle i zachmurzeniu (wilgotne powietrze), wysoko przy
    // pogodnym, suchym niebie. W starym terenie (cloudDrop i cloudRise 0)
    // podstawa zależy tylko od pory roku, jak dawniej.

    baseShiftTarget() {

        if (this.cloudDrop <= 0 && this.cloudRise <= 0) {
            return 0;
        }

        const local = this.local;

        const wet = clamp01(Math.max(
            ramp(0.35, 0.95, local.low) * (0.55 + 0.45 * ramp(0.2, 0.8, local.thick)),
            ramp(0.02, 0.4, local.rain),
            ramp(0.1, 0.6, local.fog)));

        const clear = (1 - ramp(0.15, 0.6, local.low)) * (1 - ramp(0.0, 0.1, local.rain));

        return this.cloudDrop * wet - this.cloudRise * clear;

    }


    // Największe pokrycie chmurami niskimi (0-1, z mapy pogody) w kwadracie
    // o boku 2 x radius wokół (x, z) - czy w pobliżu są w ogóle chmury
    // (Game.renderLowClouds: bez nich przebieg bliski jest zbędny).

    lowCoverNear(x, z, radius) {

        const N = WEATHER_MAP_SIZE;
        const data = this.map.data;
        const x0 = Math.floor((x - radius) / WEATHER_MAP_TEXEL - 0.5), x1 = Math.floor((x + radius) / WEATHER_MAP_TEXEL - 0.5) + 1;
        const z0 = Math.floor((z - radius) / WEATHER_MAP_TEXEL - 0.5), z1 = Math.floor((z + radius) / WEATHER_MAP_TEXEL - 0.5) + 1;

        let most = 0;

        for (let iz = z0; iz <= z1; iz++) {
            for (let ix = x0; ix <= x1; ix++) {
                most = Math.max(most, data[(mod(iz, N) * N + mod(ix, N)) * 4]);
            }
        }

        return most / 255;

    }


    // Wysokość kolumny chmury niskiej nad podstawą w (x, z) - 0 bez chmury.
    // Ten sam rachunek co lowColumn w cloudShader.js (z bliska: klocki
    // co CLOUD_CELL), z mapy pogody i szumu chmur w pamięci - do mgły
    // w chmurze wokół gracza (Game) i osiągnięć.

    cloudColumnAt(x, z) {

        const drift = cloudUniforms.uCloudDrift.value[0];
        const cell = CLOUD_CELL;

        const cx = (Math.floor((x + drift.x) / cell) + 0.5) * cell - drift.x;
        const cz = (Math.floor((z + drift.y) / cell) + 0.5) * cell - drift.y;

        const N = WEATHER_MAP_SIZE;
        const cover = bilinear(this.map.data, N, cx / WEATHER_MAP_TEXEL - 0.5, cz / WEATHER_MAP_TEXEL - 0.5, 0) / 255;
        const thick = bilinear(this.map.data, N, cx / WEATHER_MAP_TEXEL - 0.5, cz / WEATHER_MAP_TEXEL - 0.5, 1) / 255;

        const noise = cloudNoiseTexture().image.data;
        const M = CLOUD_NOISE_SIZE;
        const lowScale = M / CLOUD_TILES.low;
        const groupScale = M / CLOUD_TILES.group;

        const puffs = bilinear(noise, M, (cx + drift.x) * lowScale - 0.5, (cz + drift.y) * lowScale - 0.5, 0) / 255;
        const groups = bilinear(noise, M, (cx + drift.z) * groupScale - 0.5, (cz + drift.w) * groupScale - 0.5, 1) / 255;

        const margin = cloudThreshold(cover) - (0.62 * puffs + 0.38 * groups);

        if (margin <= 0) {
            return 0;
        }

        const rough = bilinear(noise, M, (cx + drift.x) * lowScale - 0.5, (cz + drift.y) * lowScale - 0.5, 3) / 255;
        const full = CLOUD_THICKNESS[0] + (CLOUD_THICKNESS[1] - CLOUD_THICKNESS[0]) * thick;
        const height = full * smoothstep(-0.02, 0.3, margin) * (0.8 + 0.4 * rough);

        return Math.max(cell, Math.ceil(height / (cell * 2)) * cell * 2);

    }


    // Wiatr z porywami: siła faluje tym mocniej, im bardziej porywisty
    // jest wiatr (front chłodny, burza).

    updateWind() {

        const local = this.local;
        const clock = this.clock;
        const wave = clamp01(0.45 + 0.35 * Math.sin(clock * 0.07) + 0.25 * Math.sin(clock * 0.43 + 0.6));
        const factor = Math.max(0.3, 1 + local.gust * (1.5 * wave - 0.6));

        this.wind.x = local.windX * factor;
        this.wind.z = local.windZ * factor;
        this.wind.speed = local.speed * factor;
        this.wind.gust = wave;
        this.wind.angle = local.angle;

        this.sway = Math.min(3, 0.55 + 0.3 * this.wind.speed);

    }


    // Cień chmur na terenie: kierunek do światła (słońce albo księżyc)
    // i siła. Pod zamkniętym niebem cienie znikają - światło i tak jest
    // rozproszone.

    setLight(direction, enabled = true) {

        const shadow = cloudUniforms.uCloudShadow.value;
        const height = Math.max(direction.y, 0.16);

        shadow.x = enabled && this.shadows
            ? 0.86 * (1 - 0.8 * this.overcast) * ramp(0.02, 0.14, direction.y)
            : 0;
        shadow.y = direction.x / height;
        shadow.z = direction.z / height;

    }


    // Tęcza i halo. sun - kierunek do słońca, light - do światła, które
    // teraz świeci (słońce albo księżyc), daylight 0-1, dt - czas klatki.
    //   tęcza: słońce nisko (do ok. 40° nad horyzontem) i świeci na gracza,
    //          a po przeciwnej stronie nieba pada (albo pada tuż przy nim),
    //   halo:  cienka zasłona chmur wysokich przed słońcem albo księżycem,
    //          bez niższych chmur - zapowiedź frontu ciepłego.

    setSky(sun, light, daylight, dt, x, z) {

        const local = this.local;
        const flat = Math.hypot(sun.x, sun.z);

        // Komenda dostarcza krople do podglądu. Łuk nadal potrzebuje
        // niskiego słońca nad horyzontem, także bezpośrednio po /czas i śnie.
        const sunlight = ramp(0, 0.1, sun.y) * ramp(0.66, 0.5, sun.y) * daylight;
        let rainbow = (this.rainbowOverride ?? 0) * sunlight;

        if (this.rainbowOverride === null && sunlight > 0 && flat > 0.01) {

            // Deszcz po stronie nieba naprzeciw słońca (z mapy pogody).
            let rain = local.rain;

            for (const distance of [300, 900, 1800, 3000]) {
                rain = Math.max(rain, this.map.read(x - sun.x / flat * distance, z - sun.z / flat * distance, 0));
            }

            rainbow = sunlight * (1 - this.overcast) * clamp01(rain * 3);

        }

        const halo = light.y > 0.1
            ? clamp01((local.high - 0.45) * 2.2) * (1 - ramp(0.25, 0.6, local.low)) * (1 - 0.8 * local.mid)
            : 0;

        const k = 1 - Math.exp(-Math.max(0, dt) / 3);

        this.rainbow = Math.min(sunlight, this.rainbow + (rainbow - this.rainbow) * (this.rainbowOverride !== null ? 1 : k));
        this.halo += (halo - this.halo) * k;

        cloudUniforms.uSkyOptics.value.set(this.rainbow, this.halo, 0, 0);

    }


    dispose() {

        this.map.dispose();

        if (cloudUniforms.uWeatherMap.value === this.map.texture) {
            cloudUniforms.uWeatherMap.value = null;
            cloudUniforms.uWeatherRain.value = null;
            cloudUniforms.uCloudShadow.value.set(0, 0, 0);
            cloudUniforms.uRainVeil.value.set(0, 0, 0, 0);
            cloudUniforms.uSkyOptics.value.set(0, 0, 0, 0);
            cloudUniforms.uWetness.value = 0;
            cloudUniforms.uStorm.value.set(0, 0, 0, 0);
            cloudUniforms.uHailGround.value.set(0, 0, 0);
            cloudUniforms.uWeatherSnow.value = null;
            cloudUniforms.uSnow.value.set(0, 0, 0, -1);
            cloudUniforms.uFrost.value = -2;
            cloudUniforms.uDust.value.set(0, DUST_TOP, 0, 0);
        }

    }

}
