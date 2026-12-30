import * as THREE from 'three';

import { seaLevelUniform } from '../world/seaLevel.js';

// ------------------------------------------------------------
// WSPÓLNE DANE CHMUR DLA SHADERÓW (1.11.0)
//
// Chmury na niebie (sky/layers/Clouds.js) i cienie chmur na terenie
// (bloki, daleki teren) czytają te same dwie tekstury:
//   uWeatherMap - mapa pogody wokół gracza (Weather.js): R pokrycie
//                 chmur niskich, G ich piętrzenie, B chmury średnie,
//                 A wysokie; jeden punkt = WEATHER_MAP_TEXEL bloków,
//   uCloudNoise - kształt chmur (CloudNoise.js).
// Mapa mówi "ile chmur", szum "gdzie dokładnie" - dlatego cień na ziemi
// leży pod tą samą chmurą, którą widać na niebie.
//
// Chmury niskie są zbudowane z kolumn o boku CLOUD_CELL bloków: mają
// płaską podstawę i wierzch tym wyżej, im głębiej w chmurze - z bliska
// wyglądają jak ułożone z dużych klocków.
// ------------------------------------------------------------

// Bok kolumny chmury niskiej i oczka chmur wyższych (bloki).
export const CLOUD_CELL = 8;

// Wysokości (y świata): podstawa chmur niskich, chmury średnie, wysokie.
// Weather.updateUniforms przesuwa poziomy zgodnie z profilem gór.
export const CLOUD_LEVELS = { low: 210, mid: 470, high: 760 };

// Grubość kolumny: od cienkiej warstwy do chmury burzowej (piętrzenie 0-1).
export const CLOUD_THICKNESS = [18, 420];

// Jak daleko widać chmury (bloki w poziomie) - trochę mniej niż pół
// boku mapy pogody.
export const CLOUD_REACH = 7600;

// Ściana pyłu (od 1.15.0): wysokość najwyższych kłębów (y świata -
// ponad dwa razy wyżej niż najwyższe góry, wyżej niż podstawa chmur
// niskich) i jak daleko ją widać.
export const DUST_TOP = 360;
export const DUST_REACH = 4200;

// Powtarzalność wzorów (bloki): po tylu blokach szum się zawija, więc
// przesunięcia z wiatrem (uCloudDrift) trzyma się w tym zakresie.
export const CLOUD_TILES = { low: 2048, group: 7168, mid: 3072, high: 3072 };


export const cloudUniforms = {

    uWeatherMap: { value: null },
    uCloudNoise: { value: null },

    // 1 / bok mapy pogody w blokach.
    uWeatherScale: { value: 1 / 16384 },

    // Przesunięcie wzorów z wiatrem: [0] niskie (xy kłęby, zw grupy),
    // [1] xy średnie, zw wysokie.
    uCloudDrift: { value: [new THREE.Vector4(), new THREE.Vector4()] },

    // x podstawa niskich, y największa grubość w okolicy, z średnie, w wysokie.
    uCloudLevels: { value: new THREE.Vector4(CLOUD_LEVELS.low, 120, CLOUD_LEVELS.mid, CLOUD_LEVELS.high) },

    // Cień chmur na terenie: x siła (0 - brak), yz - o ile bloków w bok
    // przesuwa się cień na każdy blok wysokości (kierunek do światła).
    uCloudShadow: { value: new THREE.Vector3(0, 0, 0) },

    // Druga mapa pogody (od 1.12.0): R opad, G burza, B mokra ziemia,
    // A pył w powietrzu (od 1.15.0; wcześniej nieużywana mgła).
    uWeatherRain: { value: null },

    // Kurtyny deszczu pod chmurami: x - czy w okolicy pada (0/1),
    // y - kierunek wiatru (radiany), z - pochylenie smug.
    uRainVeil: { value: new THREE.Vector4(0, 0, 0, 0) },

    // Kolor zasłony deszczu (z koloru chmur w cieniu - sky/layers/Clouds.js);
    // ten sam na niebie i na dalekim terenie pod deszczem.
    uRainVeilColor: { value: new THREE.Color(0.42, 0.45, 0.5) },

    // x - tęcza (0-1), y - halo wokół słońca albo księżyca (0-1).
    uSkyOptics: { value: new THREE.Vector4(0, 0, 0, 0) },

    // Mokra ziemia i kałuże na terenie: 1 - wł., 0 - wył. (ustawienie).
    uWetness: { value: 0 },

    // Burza (od 1.13.0): x - czy w okolicy jest burza (ciemniejsze chmury),
    // y - czy coś teraz błyska (0/1).
    uStorm: { value: new THREE.Vector4(0, 0, 0, 0) },

    // Błyski w chmurach (weather/Thunderstorm.js): xy - miejsce (x, z
    // świata), z - promień poświaty, w - poziom błysku.
    uCloudFlash: { value: [new THREE.Vector4(0, 0, 1, 0), new THREE.Vector4(0, 0, 1, 0), new THREE.Vector4(0, 0, 1, 0)] },
    uCloudFlashColor: { value: new THREE.Color(0.74, 0.82, 1.0) },

    // Grad na ziemi: xy - miejsce, w którym spadł (x, z świata),
    // z - ile go leży (0-1).
    uHailGround: { value: new THREE.Vector3(0, 0, 0) },

    // RGB to śnieg na trzech wysokościach. A pierwszej mapy to szron.
    uWeatherSnow: { value: null },
    uWeatherTreeSnow: { value: null },
    uSnowWind: { value: new THREE.Vector2() },

    // x - czy leży śnieg, y - skala wysokości pięter, z - poziom morza,
    // w - pokrywa z komendy (-1: z mapy).
    uSnow: { value: new THREE.Vector4(0, 0.025, 48, -1) },
    uSnowColor: { value: new THREE.Color(0.86, 0.9, 0.96) },

    // Szron: -2 wyłączony, -1 z mapy, 0-1 z komendy.
    uFrost: { value: -2 },

    // Pył (od 1.15.0; kanał A drugiej mapy pogody): x - czy w okolicy
    // jest pył (0/1), y - wysokość wierzchu ściany pyłu (y świata),
    // z - pył przy kamerze (0-1), w - przesunięcie kłębów (płyną).
    uDust: { value: new THREE.Vector4(0, DUST_TOP, 0, 0) },

    // Kolor pyłu w świetle i w cieniu (sky/layers/Clouds.js).
    uDustColor: { value: new THREE.Color(0.8, 0.62, 0.4) },
    uDustShade: { value: new THREE.Color(0.45, 0.33, 0.2) },

    // Sztorm na dalekim morzu: x - ile piany (0-1), yz - kierunek wiatru.
    uSea: { value: new THREE.Vector3(0, 1, 0) },

    // Poziom morza wczytanego świata (world/seaLevel.js) - spód ściany pyłu.
    uSeaLevel: seaLevelUniform

};


// Pokrycie nieba (0-1) -> próg szumu chmur niskich: to samo co
// cloudThreshold w CLOUD_FIELD_GLSL (gra liczy kolumnę chmury przy
// graczu - Weather.cloudColumnAt).

export function cloudThreshold(cover) {

    const ramp = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

    return 0.19 + 0.62 * cover + 0.2 * ramp(0.8, 1.0, cover) - 0.2 * (1 - ramp(0.0, 0.12, cover));

}


// Gdzie są chmury niskie: wspólne dla nieba i cieni.

export const CLOUD_FIELD_GLSL = /* glsl */ `
    uniform sampler2D uWeatherMap;
    uniform sampler2D uCloudNoise;
    uniform float uWeatherScale;
    uniform vec4 uCloudDrift[2];
    uniform vec4 uCloudLevels;

    // Pokrycie nieba (0-1) -> próg szumu. Szum to suma dwóch wyrównanych
    // wzorów (0.62 i 0.38), więc środek zależności jest liniowy, a końce
    // dociągnięte tak, żeby 0 znaczyło "ani jednej chmury", a 1 - "bez dziur".
    float cloudThreshold(float cover) {
        return 0.19 + 0.62 * cover
            + 0.2 * smoothstep(0.8, 1.0, cover)
            - 0.2 * (1.0 - smoothstep(0.0, 0.12, cover));
    }

    // Zapas: > 0 - w punkcie p jest chmura niska (im więcej, tym głębiej
    // w chmurze). cover - kanał R mapy pogody w tym miejscu.
    float lowCloudMargin(vec2 p, float cover, float lod, out float rough) {
        // Ta sama próbka daje sylwetkę i nierówność wierzchołka.
        vec4 localNoise = textureLod(uCloudNoise, (p + uCloudDrift[0].xy) / ${CLOUD_TILES.low.toFixed(1)}, lod);
        float puffs = localNoise.r;
        float groups = textureLod(uCloudNoise, (p + uCloudDrift[0].zw) / ${CLOUD_TILES.group.toFixed(1)}, max(0.0, lod - 1.8)).g;
        rough = localNoise.a;
        return cloudThreshold(cover) - (0.62 * puffs + 0.38 * groups);
    }

    // Gęstość zasłony z ilości pyłu (0-1): lekki pył jest rzadki, od około
    // jednej trzeciej gęstnieje szybko - stąd ostre czoło ściany pyłu.
    float dustDensity(float dust) {
        return max(dust * dust * 0.6, smoothstep(0.22, 0.7, dust));
    }
`;


// Cień chmur na terenie: cloudShadowAt(pozycja w świecie) -> 0-1, przez
// tyle mnoży się światło słońca (albo księżyca).

export const CLOUD_SHADOW_GLSL = /* glsl */ `
    ${CLOUD_FIELD_GLSL}
    uniform vec3 uCloudShadow;

    float cloudShadowAt(vec3 worldPosition) {

        if (uCloudShadow.x <= 0.0) {
            return 1.0;
        }

        // Punkt, w którym promień do światła przecina chmury.
        vec2 p = worldPosition.xz + uCloudShadow.yz * (uCloudLevels.x + 24.0 - worldPosition.y);
        vec4 weather = texture2D(uWeatherMap, p * uWeatherScale);
        float puffs = texture2D(uCloudNoise, (p + uCloudDrift[0].xy) / ${CLOUD_TILES.low.toFixed(1)}).r;
        float groups = texture2D(uCloudNoise, (p + uCloudDrift[0].zw) / ${CLOUD_TILES.group.toFixed(1)}).g;
        float margin = cloudThreshold(weather.r) - (0.62 * puffs + 0.38 * groups);

        // Cienka chmura daje jaśniejszy cień niż gruba. Szczyty ponad
        // podstawą chmur (teren 346) - cień zanika: chmura jest obok albo
        // pod nimi, nie między nimi a słońcem.
        float shade = smoothstep(0.0, 0.05, margin) * (0.62 + 0.38 * weather.g)
            * (1.0 - smoothstep(uCloudLevels.x, uCloudLevels.x + 40.0, worldPosition.y));

        return 1.0 - uCloudShadow.x * shade;

    }

    // Mokra ziemia (od 1.12.0): 0-1 w danym miejscu - z mapy pogody,
    // która pamięta niedawny deszcz (moknie w pół minuty, schnie kilka).
    uniform sampler2D uWeatherRain;
    uniform float uWetness;

    float groundWetness(vec3 worldPosition) {

        if (uWetness <= 0.0) {
            return 0.0;
        }

        return texture2D(uWeatherRain, worldPosition.xz * uWeatherScale).b * uWetness;

    }

    // Kałuża (0 albo 1) na płaskim wierzchu bloku: plamy z szumu, tym
    // większe, im mokrzej; brzeg z pikseli wielkości pikseli tekstur.
    float puddleAt(vec3 worldPosition, float wet) {

        vec2 q = (floor(worldPosition.xz * 16.0) + 0.5) / 16.0;
        float spots = 0.6 * textureLod(uCloudNoise, q / 37.0, 0.0).a + 0.4 * textureLod(uCloudNoise, q / 9.0 + 0.31, 0.0).r;

        return step(1.22 - 0.5 * wet, spots);

    }

    // Grad na ziemi (od 1.13.0): białe ziarna na płaskich wierzchach
    // w okolicy miejsca, gdzie spadł - 0 albo 1 dla piksela tekstury.
    uniform vec3 uHailGround;

    float hailAt(vec3 worldPosition) {

        if (uHailGround.z <= 0.0) {
            return 0.0;
        }

        vec2 q = floor(worldPosition.xz * 16.0);
        float grain = fract(sin(dot(mod(q, 509.0), vec2(12.9898, 78.233))) * 43758.5453);
        float near = 1.0 - smoothstep(70.0, 150.0, length(worldPosition.xz - uHailGround.xy));

        return step(1.0 - 0.2 * uHailGround.z * near, grain);

    }

    // Odczyt taki sam jak w WeatherMap.snowAt. Temperatura i opad
    // zmieniają ilość śniegu w czasie, nawet gdy gracz tu nie patrzy.
    uniform sampler2D uWeatherSnow;
    uniform sampler2D uWeatherTreeSnow;
    uniform vec2 uSnowWind;
    uniform vec4 uSnow;
    uniform vec3 uSnowColor;
    uniform float uFrost;

    float snowLayerAt(vec3 worldPosition, sampler2D layers) {

        if (uSnow.x <= 0.0) {
            return 0.0;
        }

        if (uSnow.w >= 0.0) {
            return uSnow.w;
        }

        vec3 snow = texture2D(layers, worldPosition.xz * uWeatherScale).rgb;
        float h = min(2.0, uSnow.y * max(0.0, worldPosition.y - uSnow.z));
        return h < 1.0 ? mix(snow.r, snow.g, h) : mix(snow.g, snow.b, h - 1.0);
    }

    float snowCoverAt(vec3 worldPosition) {
        return snowLayerAt(worldPosition, uWeatherSnow);
    }

    float treeSnowAt(vec3 worldPosition) {
        return snowLayerAt(worldPosition, uWeatherTreeSnow);
    }

    // Czy piksel tekstury (1/16 bloku) leży pod śniegiem: płaty rosną
    // razem z pokrywą - od pojedynczych plam po zwartą biel.
    float snowPixel(vec3 worldPosition, float cover) {

        vec2 q = (floor(worldPosition.xz * 16.0) + 0.5) / 16.0;
        float patches = 0.5 * textureLod(uCloudNoise, q / 23.0, 0.0).a
            + 0.34 * textureLod(uCloudNoise, q / 5.3 + 0.37, 0.0).r
            + 0.16 * fract(sin(dot(mod(q * 16.0, 509.0), vec2(12.9898, 78.233))) * 43758.5453);

        return step(patches, cover * 1.08 - 0.04);

    }

    // Szron 0-1 w punkcie świata (mroźne, pogodne noce i ranki).
    float frostAt(vec3 worldPosition) {

        if (uFrost < -1.5) {
            return 0.0;
        }

        return uFrost >= 0.0 ? uFrost : texture2D(uWeatherSnow, worldPosition.xz * uWeatherScale).a;

    }

    // Opad nad danym miejscem (0-1) - daleki teren pod deszczem tonie
    // w szarej zasłonie. Bez deszczu w okolicy nic nie czyta.
    uniform vec4 uRainVeil;
    uniform vec3 uRainVeilColor;

    float rainAt(vec3 worldPosition) {

        if (uRainVeil.x < 0.5) {
            return 0.0;
        }

        return texture2D(uWeatherRain, worldPosition.xz * uWeatherScale).r;

    }

    // Pył nad danym miejscem (0-1) - daleki teren w burzy piaskowej tonie
    // w płowej zasłonie. Bez pyłu w okolicy nic nie czyta.
    uniform vec4 uDust;
    uniform vec3 uDustColor;
    uniform vec3 uDustShade;
    uniform vec3 uSea;

    float dustAt(vec3 worldPosition) {

        if (uDust.x < 0.5) {
            return 0.0;
        }

        return texture2D(uWeatherRain, worldPosition.xz * uWeatherScale).a;

    }
`;


// Shader chmur na niebie. Wymaga skyColor(kierunek) (skyShader.js).

export const CLOUD_LAYERS_GLSL = /* glsl */ `
    ${CLOUD_FIELD_GLSL}

    uniform vec3 uCloudCamera;      // kamera w świecie
    uniform vec3 uCloudLight;       // kierunek do światła (słońce albo księżyc)
    uniform vec3 uCloudLit;         // kolor chmury w pełnym świetle
    uniform vec3 uCloudShade;       // kolor chmury w cieniu (światło z nieba)
    uniform vec3 uCloudGlow;        // światło od spodu o wschodzie i zachodzie
    uniform vec3 uCloudLayerLit;    // ile światła dostają: niskie, średnie, wysokie
    uniform vec4 uCloudView;        // x droga pierzastych z wiatrem, y jakość, z kąt piksela, w widoczność
    uniform vec4 uCloudSegment;     // chmury niskie: xy odcinek (bloki w poziomie), z rodzaj rysowania
    uniform vec2 uCloudFlow;        // kierunek, z którego płyną (smugi pierzastych)
    uniform sampler2D uWeatherRain; // R opad, G burza, B mokra ziemia, A pył
    uniform vec4 uRainVeil;         // x czy pada w okolicy, y kierunek wiatru, z pochylenie
    uniform vec3 uRainVeilColor;    // kolor zasłony deszczu
    uniform vec4 uSkyOptics;        // x tęcza, y halo
    uniform vec4 uStorm;            // x burza w okolicy, y coś błyska
    uniform vec4 uCloudFlash[3];    // błyski: xy miejsce, z promień, w poziom
    uniform vec3 uCloudFlashColor;
    uniform vec4 uDust;             // x pył w okolicy, y wierzch ściany, z pył przy kamerze, w ruch kłębów
    uniform vec3 uDustColor;        // pył w świetle
    uniform vec3 uDustShade;        // pył w cieniu
    uniform float uSeaLevel;        // poziom morza świata

    const float CLOUD_CELL = ${CLOUD_CELL.toFixed(1)};
    const float CLOUD_REACH = ${CLOUD_REACH.toFixed(1)};

    // Środek oczka (w ramie płynącej z wiatrem), do którego należy p.
    // snap 1 - klocki, 0 - gładko (daleko, gdzie klocki są mniejsze niż piksel).
    vec2 cloudCell(vec2 p, vec2 drift, float cell, float snap) {
        vec2 q = (floor((p + drift) / cell) + 0.5) * cell - drift;
        return mix(p, q, snap);
    }

    // Wysokość kolumny chmury niskiej nad podstawą w punkcie p (0 - brak).
    float lowColumn(vec2 p, float lod, float snap) {

        vec2 c = cloudCell(p, uCloudDrift[0].xy, CLOUD_CELL, snap);
        vec4 weather = textureLod(uWeatherMap, c * uWeatherScale, 0.0);
        float rough;
        float margin = lowCloudMargin(c, weather.r, lod, rough);

        if (margin <= 0.0) {
            return 0.0;
        }

        // Wierzch: tym wyżej, im głębiej w chmurze; z bliska układa się
        // w tarasy po dwa oczka wysokości - jak chmura z klocków.
        float full = mix(${CLOUD_THICKNESS[0].toFixed(1)}, ${CLOUD_THICKNESS[1].toFixed(1)}, weather.g);
        float height = full * smoothstep(-0.02, 0.3, margin) * (0.8 + 0.4 * rough);
        float step2 = CLOUD_CELL * 2.0;

        return max(CLOUD_CELL, mix(height, ceil(height / step2) * step2, snap));

    }

    // Zanikanie z odległością (brzeg mapy pogody) i zamglenie.
    float cloudFade(float range) {
        return 1.0 - smoothstep(CLOUD_REACH * 0.7, CLOUD_REACH, range);
    }

    float cloudHaze(float range) {
        return 1.0 - exp(-range / 7000.0);
    }

    // Poświata błysków w miejscu p (x, z świata): chmura świeci wokół
    // wyładowania. Wołane tylko, gdy coś błyska (uStorm.y).
    float cloudFlash(vec2 p) {

        float glow = 0.0;

        for (int i = 0; i < 3; i++) {
            vec2 d = p - uCloudFlash[i].xy;
            glow += uCloudFlash[i].w * exp(-dot(d, d) / (uCloudFlash[i].z * uCloudFlash[i].z));
        }

        return glow;

    }

    // Mieszanie "z przodu na tył": front zasłania to, co za nim.
    void cloudOver(inout vec4 result, vec3 color, float alpha) {
        result.rgb += (1.0 - result.a) * alpha * color;
        result.a += (1.0 - result.a) * alpha;
    }

    // Kolor nieba za chmurami na promieniu rd - liczony najwyżej raz na
    // piksel i tylko wtedy, gdy coś na nim jest (większość pikseli
    // przebiegu bliskiego nie trafia w żadną chmurę).
    bool cloudSkyReady;
    vec3 cloudSkyValue = vec3(0.0);

    vec3 cloudSky(vec3 rd) {

        if (!cloudSkyReady) {
            cloudSkyValue = skyColor(normalize(vec3(rd.x, max(rd.y, 0.0), rd.z)));
            cloudSkyReady = true;
        }

        return cloudSkyValue;

    }

    // Chmury niskie na promieniu (ro, rd). Zwraca kolor i krycie; hitT -
    // odległość trafienia na promieniu (do głębi - zasłanianie terenu).
    // Liczy się tylko odcinek promienia od uCloudSegment.x do .y bloków
    // w poziomie (od 1.46.0: chmury przed dalekim terenem i przed bliskim
    // światem rysują się osobno - Clouds.renderLow).
    vec4 lowClouds(vec3 ro, vec3 rd, out float hitT) {

        hitT = 0.0;

        float base = uCloudLevels.x;
        float top = base + uCloudLevels.y;
        float tBase = (base - ro.y) / rd.y;
        float tTop = (top - ro.y) / rd.y;
        float tNear = max(min(tBase, tTop), 0.0);
        float tFar = max(tBase, tTop);
        float flat2 = length(rd.xz);

        if (tFar <= 0.0 || tNear * flat2 > CLOUD_REACH) {
            return vec4(0.0);
        }

        tFar = min(tFar, CLOUD_REACH / max(flat2, 1e-4));

        // Odcinek promienia tego przebiegu (bliskie albo dalekie chmury).
        // Kroki szukania zostają te same co dla całej warstwy - oba
        // przebiegi razem dają dokładnie to, co jeden.
        float segNear = uCloudSegment.x / max(flat2, 1e-4);
        float segFar = uCloudSegment.y / max(flat2, 1e-4);

        if (max(tNear, segNear) >= min(tFar, segFar)) {
            return vec4(0.0);
        }

        // Klocki widać z bliska; dalej są mniejsze od piksela i mieniłyby
        // się w ruchu, więc kształt przechodzi w gładki.
        float footprint = tNear * uCloudView.z;
        float snap = 1.0 - smoothstep(0.35, 1.2, footprint / CLOUD_CELL);
        float lod = max(0.0, log2(max(footprint / max(abs(rd.y), 0.12), 1e-3) / CLOUD_CELL));

        // Czyste niebo na całym odcinku promienia - nie ma czego szukać
        // (mapa pogody jest gładka, cztery próbki wystarczą).
        // (Tylko na odcinku tego przebiegu.)
        vec2 from = (ro.xz + rd.xz * max(tNear, segNear)) * uWeatherScale;
        vec2 to = (ro.xz + rd.xz * min(tFar, segFar)) * uWeatherScale;
        float cover = max(
            max(textureLod(uWeatherMap, from, 0.0).r, textureLod(uWeatherMap, mix(from, to, 0.33), 0.0).r),
            max(textureLod(uWeatherMap, mix(from, to, 0.67), 0.0).r, textureLod(uWeatherMap, to, 0.0).r));

        if (cover < 0.012) {
            return vec4(0.0);
        }

        // Szukanie pierwszej kolumny na promieniu: od wejścia w warstwę
        // do wyjścia, potem dokładniej między dwoma ostatnimi krokami.
        int steps = uCloudView.y > 0.5 ? 9 : 1;

        // Chmury płaskie (tańsze): liczy się tylko podstawa.
        if (steps == 1) {
            if (tBase <= 0.0) return vec4(0.0);
            tNear = tBase;
        }

        float t = tNear;
        float previous = tNear;
        float column = 0.0;
        bool hit = false;
        bool first = false;

        for (int i = 0; i < 9; i++) {

            if (i >= steps) break;

            // Kroki gęściej przy podstawie - tam jest większość chmur.
            float along = float(i) / float(max(steps - 1, 1));

            t = mix(tNear, tFar, ro.y < base ? along * along : along);

            // Poza odcinkiem tego przebiegu: dalej - koniec, bliżej - to
            // należy do drugiego przebiegu.
            if (t > segFar) break;

            if (t < segNear) {
                previous = t;
                continue;
            }

            vec3 p = ro + rd * t;

            column = lowColumn(p.xz, lod, snap);

            if (column > 0.0 && p.y - base <= column + 0.01) {
                hit = true;
                // Pierwszy krok w samej chmurze: wejście przez spód albo
                // wierzch warstwy.
                first = i == 0;
                break;
            }

            previous = t;

        }

        if (!hit) {
            return vec4(0.0);
        }

        // (Szukanie dokładniejsze nie cofa się przed początek odcinka.)
        previous = max(previous, segNear);

        float before = previous;

        if (!first) {

            float a = previous;
            float b = t;

            for (int i = 0; i < 5; i++) {

                float m = 0.5 * (a + b);
                vec3 p = ro + rd * m;
                float h = lowColumn(p.xz, lod, snap);

                if (h > 0.0 && p.y - base <= h + 0.01) {
                    b = m;
                    column = h;
                } else {
                    a = m;
                }

            }

            before = a;
            t = b;

        }

        vec3 p = ro + rd * t;
        float above = clamp(p.y - base, 0.0, column);

        // Która ściana klocka: spód (wejście przez podstawę), wierzch
        // albo bok - po tym, przez którą granicę oczka wszedł promień.
        float bottom = first && ro.y < base ? 1.0 : 0.0;
        vec3 normal = vec3(0.0, bottom > 0.5 ? -1.0 : 1.0, 0.0);

        if (!first) {

            vec2 outside = floor(((ro + rd * before).xz + uCloudDrift[0].xy) / CLOUD_CELL);
            vec2 inside = floor((p.xz + uCloudDrift[0].xy) / CLOUD_CELL);
            vec2 side = outside - inside;

            if (side != vec2(0.0)) {
                normal = abs(side.x) >= abs(side.y) ? vec3(sign(side.x), 0.0, 0.0) : vec3(0.0, 0.0, sign(side.y));
            }

        }

        // Dwie kolumny w stronę źródła światła dają zarazem cień i
        // prześwity na krawędzi. W trybie płaskim wystarczy bliższa.
        vec2 toLight = uCloudLight.xz / max(length(uCloudLight.xz), 1e-3);
        float rise = uCloudLight.y / max(length(uCloudLight.xz), 0.08);
        float nearHeight = lowColumn(p.xz + toLight * 24.0, lod, snap);
        float blocked = max(0.0, nearHeight - above - rise * 24.0);
        if (uCloudView.y > 0.5) {
            blocked += max(0.0, lowColumn(p.xz + toLight * 72.0, lod, snap) - above - rise * 72.0);
        }
        float light = exp(-blocked / 64.0);
        float thin = exp(-column / 52.0);
        float backlight = smoothstep(0.56, 1.0, dot(rd, uCloudLight));

        // Na bokach wiatr wyciąga wierzchołki. Duże, stopniowane
        // płaty cienia i drobny rysunek komórek z jednego odczytu.
        vec2 spot = cloudCell(p.xz, uCloudDrift[0].xy, CLOUD_CELL, snap) + uCloudDrift[0].xy;
        float level = mix(above, floor(above / CLOUD_CELL) * CLOUD_CELL, snap);
        vec4 curl = textureLod(uCloudNoise, (spot - uCloudFlow * (level * 0.85)) / 1024.0, lod);
        float billow = clamp((0.7 * curl.r + 0.3 * curl.a) * 1.3 - 0.15, 0.0, 1.0);
        billow = mix(billow, floor(billow * 5.0 + 0.5) * 0.2, snap * 0.75);
        float cap = smoothstep(0.0, 90.0, above);
        float facing = 0.45 + 0.22 * max(dot(normal, uCloudLight), 0.0) + 0.18 * cap;
        float direct = mix(facing * (0.62 + 0.55 * billow), 0.73 * thin, bottom) * (0.25 + 0.75 * light);
        float ambient = mix(0.6 + 0.29 * cap, 0.5 + 0.45 * exp(-column / 115.0), bottom)
            * (0.67 + 0.6 * billow);

        // Pod światło prześwieca cienki skraj kłębu. O świcie i zachodzie
        // łuna pada na spód, ale nawet wtedy środek pozostaje chłodny.
        float rim = mix(1.0 - smoothstep(0.0, 30.0, column - above), thin, bottom);
        rim *= (0.22 + 0.58 * backlight) * light;
        vec3 rimTint = mix(vec3(1.0), vec3(1.12, 0.95, 0.7), smoothstep(-0.2, 0.05, uSunDirection.y));
        vec3 color = uCloudShade * ambient
            + uCloudLit * uCloudLayerLit.x * (direct + rimTint * rim)
            + uCloudGlow * (0.22 + 0.78 * bottom) * (0.14 + 0.86 * max(light * thin, rim));

        // Chmura burzowa jest ciemna i sina - tym bardziej, im silniejsza
        // burza w tym miejscu (kanał G drugiej mapy pogody).
        if (uStorm.x > 0.5) {
            float storm = textureLod(uWeatherRain, p.xz * uWeatherScale, 0.0).g;
            color *= mix(vec3(1.0), vec3(0.4, 0.44, 0.55), smoothstep(0.0, 0.7, storm) * mix(0.85, 1.0, bottom));
        }

        // Błysk: podstawa świeci najmocniej (światło wychodzi dołem),
        // boki i wierzch słabiej.
        if (uStorm.y > 0.5) {
            color += uCloudFlashColor * cloudFlash(p.xz) * mix(0.7, 1.15, bottom);
        }

        float range = t * flat2;
        float alpha = mix(1.0, clamp(0.62 + column / 48.0, 0.0, 1.0), bottom) * cloudFade(range);

        hitT = t;

        color = mix(color, cloudSky(rd), cloudHaze(range));

        return vec4(color, alpha);

    }

    // Płaska warstwa na wysokości level: pokrycie z kanału mapy pogody.
    // Zwraca krycie; point - miejsce przecięcia.
    bool cloudPlane(vec3 ro, vec3 rd, float level, out vec2 point, out float range) {

        float t = (level - ro.y) / rd.y;

        point = ro.xz + rd.xz * t;
        range = t * length(rd.xz);

        return t > 0.0 && range < CLOUD_REACH;

    }

    // Chmury średnie: drobne kłębki albo jednolita zasłona.
    vec4 midClouds(vec3 ro, vec3 rd, vec3 sky) {

        vec2 point;
        float range;

        if (!cloudPlane(ro, rd, uCloudLevels.z, point, range)) {
            return vec4(0.0);
        }

        float footprint = range * uCloudView.z / max(abs(rd.y), 0.1);
        float snap = 1.0 - smoothstep(0.3, 1.0, footprint / 12.0);
        float lod = max(0.0, log2(max(footprint, 1e-3) / 6.0));
        vec2 c = cloudCell(point, uCloudDrift[1].xy, 12.0, snap);
        float cover = textureLod(uWeatherMap, c * uWeatherScale, 0.0).b;

        if (cover <= 0.01) {
            return vec4(0.0);
        }

        // Ławice z krótszych kłębków. Smugi po zawietrznej wyginają się
        // razem z całą ławicą, z tą samą prędkością i bez nowych próbek.
        vec2 d = c + uCloudDrift[1].xy;
        vec4 sheets = textureLod(uCloudNoise, d / 3072.0, max(0.0, lod - 2.0));
        vec2 curl = uCloudFlow * (sheets.r - 0.5) * 176.0;
        vec4 cells = textureLod(uCloudNoise, (d + curl) / 768.0, lod);
        float margin = cloudThreshold(cover) - (0.62 * cells.r + 0.38 * sheets.g);

        if (margin <= 0.0) {
            return vec4(0.0);
        }

        float dense = smoothstep(0.0, 0.3, margin);
        float alpha = (0.48 + 0.43 * dense) * cloudFade(range);

        // Widziane od spodu: cienkie brzegi jasne, środek szarzeje.
        float flank = (1.0 - dense) * (0.66 + 0.34 * cells.g);
        vec3 color = uCloudShade * mix(0.88, 0.61, dense)
            + uCloudLit * uCloudLayerLit.y * (0.1 + 0.78 * flank)
            + uCloudGlow * (0.24 + 0.66 * flank);

        // Błysk pod chmurami średnimi (kowadło burzy) - słabszy.
        if (uStorm.y > 0.5) {
            color += uCloudFlashColor * cloudFlash(point) * 0.4;
        }

        color = mix(color, sky, cloudHaze(range));

        return vec4(color, alpha);

    }

    // Chmury wysokie (pierzaste): cienkie smugi ułożone z wiatrem.
    vec4 highClouds(vec3 ro, vec3 rd, vec3 sky) {

        vec2 point;
        float range;

        if (!cloudPlane(ro, rd, uCloudLevels.w, point, range)) {
            return vec4(0.0);
        }

        float footprint = range * uCloudView.z / max(abs(rd.y), 0.1);
        float snap = 1.0 - smoothstep(0.3, 1.0, footprint / 12.0);
        float lod = max(0.0, log2(max(footprint, 1e-3) / 6.0));
        vec2 c = cloudCell(point, uCloudDrift[1].zw, 12.0, snap);
        float cover = textureLod(uWeatherMap, c * uWeatherScale, 0.0).a;

        if (cover <= 0.01) {
            return vec4(0.0);
        }

        // Każda grupa piór płynie z wysoką warstwą. Ten sam odczyt
        // wyznacza szerokie prześwity i odchylenie włókien wewnątrz grupy.
        vec2 d = c + uCloudDrift[1].zw;
        vec4 cluster = textureLod(uCloudNoise, d / 3072.0, max(0.0, lod - 2.0));
        float envelope = smoothstep(0.26, 0.73, cluster.g + (cover - 0.65) * 0.24);
        // Włókna mają oś obróconą względem świata. Używamy ich własnego
        // przesunięcia wzdłuż wiatru. Cztery fale domykają cały kafel.
        vec2 along = vec2(dot(c, uCloudFlow) + uCloudView.x, dot(c, vec2(-uCloudFlow.y, uCloudFlow.x)));
        along.y += 68.0 * (cluster.r - 0.5) + 17.0 * sin(along.x * (6.2831853 / 768.0) + cluster.g * 4.0);

        vec4 fibers = textureLod(uCloudNoise, along / 768.0, lod);
        float streaks = 0.84 * fibers.b + 0.16 * fibers.r;
        float margin = cloudThreshold(cover * 0.75) - streaks - 0.31 * (1.0 - envelope);

        if (margin <= 0.0) {
            return vec4(0.0);
        }

        float dense = smoothstep(0.0, 0.36, margin);
        float alpha = smoothstep(0.0, 0.07, margin) * (0.08 + 0.5 * dense) * envelope * cloudFade(range);
        vec3 color = uCloudShade * 0.48 + uCloudLit * uCloudLayerLit.z * (0.74 + 0.34 * dense)
            + uCloudGlow * 0.72;

        if (uStorm.y > 0.5) {
            color += uCloudFlashColor * cloudFlash(point) * 0.3;
        }

        color = mix(color, sky, cloudHaze(range) * 0.8);

        return vec4(color, alpha);

    }

    // Kurtyna deszczu: szara zasłona między ziemią a podstawą chmur tam,
    // gdzie pada. Z daleka widać ją jako smugi pod chmurą - i po tym,
    // gdzie stoi, widać, dokąd zmierza deszcz. Blisko gracza deszcz rysują
    // krople (rendering/RainStreaks.js), więc zasłona zaczyna się dalej.
    vec4 rainVeil(vec3 ro, vec3 rd, vec3 sky) {

        float flat2 = length(rd.xz);
        float reach = min((uCloudLevels.x - ro.y) / rd.y * flat2, CLOUD_REACH * 0.85);

        if (reach < 220.0) {
            return vec4(0.0);
        }

        // Pionowe smugi, pochylone z wiatrem (patrząc w poprzek wiatru).
        float azimuth = atan(rd.z, rd.x);
        float lean = uRainVeil.z * sin(azimuth - uRainVeil.y);
        vec2 grain = vec2(azimuth * 2.5464790 + rd.y * lean * 2.0, 0.37 + rd.y * 0.2);
        float streaks = textureLod(uCloudNoise, grain, 0.0).g;

        // Ile deszczu stoi na drodze promienia pod chmurami. Próbki co
        // kilkaset bloków, przesunięte inaczej w każdym kierunku - wąska
        // komórka burzowa nie wypada między nimi.
        vec2 step2 = rd.xz / max(flat2, 1e-4);
        float shift = textureLod(uCloudNoise, grain * 3.0, 0.0).a;
        float depth = 0.0;

        for (int i = 0; i < 14; i++) {
            float d = mix(140.0, reach, (float(i) + shift) / 14.0);
            depth += textureLod(uWeatherRain, (ro.xz + step2 * d) * uWeatherScale, 0.0).r;
        }

        depth *= (reach - 140.0) / 14.0;

        if (depth < 3.0) {
            return vec4(0.0);
        }

        // Stromo w górę zasłona jest cienka - zanika łagodnie (bez kręgu
        // nad głową).
        float alpha = (1.0 - exp(-depth / 380.0)) * (0.72 + 0.4 * streaks) * smoothstep(220.0, 800.0, reach);
        // Z wysokiej grani widać również niebo poniżej poziomu oczu.
        // Dolny kraniec kurtyny rozpływa się we mgle horyzontu.
        alpha *= smoothstep(0.0, 0.042, rd.y);
        vec3 color = mix(uRainVeilColor, sky, 0.1);

        // Deszcz rozprasza błysk: zasłona jaśnieje razem z chmurą.
        if (uStorm.y > 0.5) {
            color += uCloudFlashColor * cloudFlash(ro.xz + step2 * min(reach, 1400.0) * 0.6) * 0.5;
        }

        return vec4(color, clamp(alpha, 0.0, 0.94));

    }

    // Pył w powietrzu: płowa zasłona od ziemi do wysokości kilkuset
    // bloków tam, gdzie mapa pogody mówi, że jest pył. Lekki pył daje
    // żółtawą mgiełkę nad horyzontem, burza piaskowa - ŚCIANĘ z kłębiastym
    // wierzchem, którą widać z daleka, zanim nadejdzie (haboob).
    vec4 dustWall(vec3 ro, vec3 rd, vec3 sky) {

        float flat2 = max(length(rd.xz), 1e-4);
        float rise = rd.y / flat2;

        float top = uDust.y;

        // Tak daleko promień jest jeszcze poniżej wierzchu pyłu.
        float reach = min((top - ro.y) / max(rise, 1e-4), ${DUST_REACH.toFixed(1)});

        if (reach < 40.0) {
            return vec4(0.0);
        }

        vec2 step2 = rd.xz / flat2;
        float shift = textureLod(uCloudNoise, vec2(atan(rd.z, rd.x) * 7.3, rd.y * 3.1), 0.0).a;
        float clear = 1.0;
        float lit = 0.0;

        for (int i = 0; i < 12; i++) {

            // Próbki gęściej blisko kamery.
            float u = (float(i) + shift) / 12.0;
            float d = mix(25.0, reach, u * (0.35 + 0.65 * u));
            vec2 p = ro.xz + step2 * d;

            // Blisko kamery liczy się też pył wokół niej (mapa ma punkt co
            // ponad sto bloków, a pył z komendy jest tylko przy graczu).
            float dust = max(textureLod(uWeatherRain, p * uWeatherScale, 0.0).a, uDust.z * (1.0 - smoothstep(150.0, 700.0, d)));

            if (dust > 0.02) {

                // Kłęby: wierzch raz wyżej, raz niżej; gęstość nierówna.
                // Lekki pył trzyma się nisko, burza piaskowa sięga wysoko.
                vec4 puff = textureLod(uCloudNoise, p / 1536.0 + uDust.w, 0.0);
                float crown = mix(uSeaLevel, top, (0.45 + 0.55 * puff.r) * (0.25 + 0.75 * smoothstep(0.15, 0.5, dust)));
                float h = ro.y + rise * d;

                // (Waga próbki = długość jej odcinka promienia.)
                // (Lekki pył jest rzadki; od ok. 1/3 gęstnieje szybko -
                // stąd ostre czoło ściany.)
                float density = dustDensity(dust) * smoothstep(crown, mix(uSeaLevel, crown, 0.9), h) * (0.55 + 0.9 * puff.g)
                    * (0.35 + 1.3 * u) * (reach - 25.0) / 12.0;
                float cover = 1.0 - exp(-density / 80.0);

                // Liczy się to, co widać od strony kamery: u góry kłęby
                // łapią światło, u dołu ściana jest ciemna.
                lit += clear * cover * smoothstep(0.45, 1.0, (h - uSeaLevel) / max(crown - uSeaLevel, 1.0)) * (0.7 + 0.3 * puff.a);
                clear *= 1.0 - cover;

            }

        }

        float alpha = 1.0 - clear;

        if (alpha < 0.01) {
            return vec4(0.0);
        }

        vec3 color = mix(uDustShade, uDustColor, 0.05 + 0.9 * lit / alpha);

        return vec4(mix(color, sky, 0.05), min(alpha, 0.97));

    }

    // Tęcza (łuk 42 stopnie wokół miejsca naprzeciw słońca, siedem pasów
    // jak z klocków) i halo (pierścień 22 stopnie wokół światła).
    vec4 skyOptics(vec3 rd) {

        vec4 result = vec4(0.0);

        if (uSkyOptics.x > 0.01) {

            float angle = acos(clamp(dot(rd, -uSunDirection), -1.0, 1.0));
            float band = (angle - 0.698) / 0.07;

            if (band > 0.0 && band < 1.0) {

                // Od środka łuku: fiolet, na zewnątrz czerwień.
                float stripe = floor(band * 7.0);
                vec3 color = stripe < 0.5 ? vec3(0.56, 0.3, 0.9)
                    : stripe < 1.5 ? vec3(0.3, 0.34, 0.95)
                    : stripe < 2.5 ? vec3(0.2, 0.62, 0.95)
                    : stripe < 3.5 ? vec3(0.25, 0.85, 0.35)
                    : stripe < 4.5 ? vec3(0.98, 0.92, 0.25)
                    : stripe < 5.5 ? vec3(1.0, 0.6, 0.15)
                    : vec3(0.96, 0.22, 0.18);

                cloudOver(result, color, uSkyOptics.x * 0.42 * smoothstep(0.0, 0.05, rd.y) * (0.75 + 0.25 * sin(band * 3.14159)));

            }

        }

        if (uSkyOptics.y > 0.01) {

            float angle = acos(clamp(dot(rd, uCloudLight), -1.0, 1.0));
            float ring = exp(-pow((angle - 0.384) / 0.022, 2.0));

            cloudOver(result, uCloudLit + vec3(0.25), uSkyOptics.y * 0.3 * ring * smoothstep(0.0, 0.05, rd.y));

        }

        result.rgb /= max(result.a, 1e-4);

        return result;

    }

    // Odległość trafienia chmury niskiej na promieniu ostatniego
    // cloudLayers (-1: brak) - z niej głębia piksela (Clouds.js).
    float cloudHitT = -1.0;

    // Warstwy na promieniu z kamery w kierunku rd. Od 1.46.0 chmury rysują
    // się po terenie, z głębią - chmura niska zasłania teren, który jest
    // za nią, a teren przed nią zasłania ją (szczyty w chmurach). Rodzaj
    // rysowania - uCloudSegment.z:
    //   1 - dalekie (po dalekim terenie): w górę - pył, tęcza, halo, deszcz
    //       pod chmurami, chmury niskie, średnie i wysokie; w dół (kamera
    //       nad podstawą) - chmury niskie,
    //   2 - bliskie (po bliskim świecie): chmury niskie przy kamerze,
    //   0 - chmury średnie i wysokie pod kamerą (lot wysoko; po terenie,
    //       bez głębi - są zawsze nad nim).
    // Chmury niskie - tylko odcinek promienia uCloudSegment.xy (bloki
    // w poziomie): bliskie do zasięgu bliskich chunków, dalekie od niego.
    vec4 cloudLayers(vec3 rd) {

        vec3 ro = uCloudCamera;
        float mode = uCloudSegment.z;

        cloudHitT = -1.0;

        // Promień dokładnie poziomy nie przecina żadnej warstwy - odrobinę
        // go pochylamy (inaczej na wysokości oczu zostawała pusta kreska,
        // widoczna w chmurze).
        if (abs(rd.y) < 1e-4) {
            rd.y = rd.y < 0.0 ? -1e-4 : 1e-4;
        }

        bool up = rd.y > 0.0;

        cloudSkyReady = false;

        vec4 result = vec4(0.0);

        if (mode < 0.5) {

            if (up) {
                return vec4(0.0);
            }

            if (ro.y > uCloudLevels.w) { vec4 c = highClouds(ro, rd, cloudSky(rd)); cloudOver(result, c.rgb, c.a); }
            if (ro.y > uCloudLevels.z) { vec4 c = midClouds(ro, rd, cloudSky(rd)); cloudOver(result, c.rgb, c.a); }

        } else {

            // Kamera w środku chmury: biało dookoła (bliski teren tonie
            // w mgle chmury - uCloudFog w viewUniforms.js). Tylko tam,
            // gdzie odcinek zaczyna się przy kamerze.
            if (uCloudSegment.x <= 0.0 && ro.y > uCloudLevels.x) {

                float inside = lowColumn(ro.xz, 0.0, 1.0) - (ro.y - uCloudLevels.x);

                if (inside > 0.0) {
                    cloudOver(result, uCloudShade * 0.9 + uCloudLit * uCloudLayerLit.x * 0.25, clamp(inside / 20.0, 0.0, 0.94));
                }

            }

            // Najbliżej kamery (z chmurami dalekimi): pył (zasłania
            // wszystko za sobą), tęcza i halo, potem deszcz pod chmurami.
            if (mode < 1.5 && ro.y < uCloudLevels.x) {

                if (up) {

                    if (uDust.x > 0.5) {
                        vec4 dust = dustWall(ro, rd, cloudSky(rd));
                        cloudOver(result, dust.rgb, dust.a);
                    }

                    vec4 optics = skyOptics(rd);

                    cloudOver(result, optics.rgb, optics.a);

                    if (uRainVeil.x > 0.5) {
                        vec4 veil = rainVeil(ro, rd, cloudSky(rd));
                        cloudOver(result, veil.rgb, veil.a);
                    }

                }
                else if (uDust.x > 0.5 && rd.y > -0.3) {

                    // Pas nieba tuż pod poziomem oczu (z wysoka widać go
                    // między końcem dalekiego terenu a widnokręgiem): ściana
                    // pyłu sięga do samej ziemi, więc rysuje się i tam.
                    vec4 dust = dustWall(ro, rd, skyColor(normalize(vec3(rd.x, 0.0, rd.z))));
                    cloudOver(result, dust.rgb, dust.a);

                }

            }

            if (up ? ro.y < uCloudLevels.x + uCloudLevels.y : ro.y > uCloudLevels.x) {

                float t;
                vec4 c = lowClouds(ro, rd, t);

                if (c.a > 0.0) {
                    cloudOver(result, c.rgb, c.a);
                    cloudHitT = t;
                }

            }

            // Za chmurami niskimi: średnie i wysokie (nad kamerą).
            if (mode < 1.5 && up) {
                if (result.a < 0.99 && ro.y < uCloudLevels.z) { vec4 c = midClouds(ro, rd, cloudSky(rd)); cloudOver(result, c.rgb, c.a); }
                if (result.a < 0.99 && ro.y < uCloudLevels.w) { vec4 c = highClouds(ro, rd, cloudSky(rd)); cloudOver(result, c.rgb, c.a); }
            }

        }

        result.rgb /= max(result.a, 1e-4);
        result.a *= uCloudView.w;

        return result;

    }
`;
