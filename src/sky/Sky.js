import * as THREE from 'three';

import { Celestial } from './Celestial.js';
import { SkyState } from './SkyColors.js';
import { skyUniforms } from './skyShader.js';
import { sampleSolarAtmosphere } from './SolarAtmosphere.js';
import { sampleNightIllumination } from './NightIllumination.js';
import { sampleLightingPalette } from './LightingPalette.js';

import { SkyDome } from './layers/SkyDome.js';
import { Moon } from './layers/Moon.js';
import { Sun } from './layers/Sun.js';
import { Stars } from './layers/Stars.js';
import { Galaxies } from './layers/Galaxies.js';
import { ShootingStars } from './layers/ShootingStars.js';
import { Planets } from './layers/Planets.js';
import { Clouds } from './layers/Clouds.js';

import { POTATO_STAR_SHARE, SHADOW_SUN_BOOST, SHADOW_AMBIENT } from '../config.js';

// Pył w powietrzu (od 1.15.0, Sky.dust):
//   sand - barwa piasku unoszonego wiatrem,
//   glow - o tyle jaśniejszy od horyzontu jest pył oświetlony z góry,
//   dim, tint - o ile słabnie światło słońca w burzy piaskowej i jak
//               żółknie,
//   soft, air - to samo dla rozproszonego światła nieba.
export const DUST_LIGHT = Object.freeze({
    sand: [1.0, 0.72, 0.4], glow: 1.12,
    dim: 0.62, tint: [1.0, 0.86, 0.66],
    soft: 0.22, air: [1.06, 0.93, 0.74]
});

// ------------------------------------------------------------
// NIEBO
//
// Trzy kroki co klatkę:
//   1. Celestial  - gdzie są słońce, księżyc i gwiazdy (z czasu świata),
//   2. SkyState   - kolory nieba i światła o tej porze (SkyColors.js),
//   3. warstwy    - każda warstwa nieba ustawia się według tego stanu.
//
// Niebo ma własną scenę i kamerę (obraca się razem z kamerą gracza,
// ale stoi w miejscu), rysowaną przed światem. Teren zawsze jest
// przed niebem, a niebo nie miesza się z mgłą ani z blokami.
//
// WARSTWY to osobne klasy w src/sky/layers/ z tymi samymi metodami:
//   object                          - obiekt three.js w scenie nieba
//   update(state, celestial, dt, pixelRatio)
//   dispose()
// Nowa rzecz na niebie (meteoryty, chmury, zorza...) = nowa warstwa
// dopisana do listy w konstruktorze. Kolejność rysowania ustala
// object.renderOrder.
//
// Niebo steruje też światłem świata: światło z całego nieba
// (ambient), słońce i księżyc (światła kierunkowe). Bloki dostają
// je bez przebudowy chunków - w meshach jest tylko poziom światła
// nieba 0-15, a jego jasność i kolor zmienia się tutaj.
// ------------------------------------------------------------

// Czy tej nocy jest deszcz meteorów - mniej więcej co siódma noc,
// zawsze te same noce (liczone z numeru nocy, nie losowane).
// Noc trwa od południa do południa, więc cała ma jeden numer.

export function isMeteorShowerNight(days) {

    const night = Math.floor(days + 0.5);

    if (night < 2) {
        return false;
    }

    const hash = Math.imul(night, 2654435761) >>> 0;

    return (hash >>> 8) % 7 === 3;

}


export class Sky {

    // worldScene - scena świata, do której trafiają światła

    constructor(worldScene) {

        this.celestial = new Celestial();

        this.state = new SkyState();

        this.solarAtmosphere = false;
        // Game/Menu ustawiają zapisany wybór. Samodzielny Sky zostaje
        // bazą porównawczą, także dla dotychczasowych narzędzi i testów.
        this.lightingLook = 'baseline';
        this.cloudCover = 0;
        // Grube chmury deszczowe i burzowe (0-1, weather/Weather.js):
        // świat ciemnieje bardziej niż pod zwykłym zachmurzeniem.
        this.cloudDepth = 0;
        // Pył w powietrzu (0-1, weather/Weather.js): niebo i mgiełka idą
        // w barwę piasku, słońce przygasa.
        this.dust = 0;
        this.atmosphere = null;
        this.sunLightDirection = new THREE.Vector3(0, 1, 0);
        this.dustZenith = new THREE.Color();


        // WARIANT NIEBA - zmiany wyglądu względem zwykłego nieba.
        // Kolor światła na blokach liczy się z kolorów nieba, więc
        // wariant zabarwia też świat. Teraz ustawiają go komendy
        // (/niebo, /ksiezyc); w przyszłości np. losowy wariant zachodu
        // na każdy dzień albo krwawy księżyc.
        //   sunsetColor  - kolor łuny wschodu/zachodu (THREE.Color albo null)
        //   moonColor    - kolor księżyca (THREE.Color albo null)
        //   meteorShower - deszcz meteorów: null = sam wybiera noce
        //                  (isMeteorShowerNight), true/false = wymuszony
        //   eclipse      - zaćmienie wymuszone komendą /zacmienie:
        //                  { cycle, latitude } (patrz Celestial.js) albo null

        this.variant = {
            sunsetColor: null,
            moonColor: null,
            meteorShower: null,
            eclipse: null
        };


        this.scene = new THREE.Scene();

        this.camera = new THREE.PerspectiveCamera(75, 1, 0.5, 1000);


        // Gdzie jest widoczny horyzont: y kierunku (0 = dokładnie
        // poziomo, ujemne = niżej). Z dalekim terenem i z wysoka brzeg
        // terenu jest trochę pod linią poziomu - ustawia to Game.
        // Słońce i księżyc chowają się dopiero pod nim.

        this.horizonDip = 0;

        // Kosmos (0-1): kamera wysoko nad ziemią - czarne niebo,
        // gwiazdy i planety (ustawia src/space/SpaceView.js).

        this.space = 0;


        this.shootingStars = new ShootingStars();

        this.galaxies = new Galaxies();

        this.stars = new Stars();

        this.planets = new Planets();

        this.layers = [
            new SkyDome(),
            new Moon(),
            this.planets,
            new Sun(),
            this.galaxies,
            this.stars,
            this.shootingStars
        ];

        for (const layer of this.layers) {
            this.scene.add(layer.object);
        }

        // Chmury (własna scena - rysują się nad terenem i pod kamerą).

        this.clouds = new Clouds();


        // Światło dla bloków. Każda scena, w której coś oświetla niebo
        // (świat, daleki teren), dostaje własny komplet świateł.

        this.lightSets = [];

        this.attachLights(worldScene);

    }


    // Dodaje do sceny światło nieba: otoczenie, słońce i księżyc
    // (ustawiane co klatkę w update).

    attachLights(scene) {

        const set = {
            ambient: new THREE.AmbientLight(),
            diffuse: new THREE.HemisphereLight(0xffffff, 0xffffff, 0),
            sun: new THREE.DirectionalLight(),
            moon: new THREE.DirectionalLight()
        };

        scene.add(set.ambient, set.diffuse, set.sun, set.moon);

        this.lightSets.push(set);

        return set;

    }


    // Tryb ziemniaka: bez Drogi Mlecznej i galaktyk, mniej gwiazd.

    setLowDetail(on) {

        this.galaxies.enabled = !on;

        this.stars.setLowDetail(on, POTATO_STAR_SHARE);

    }


    // Przelicza tylko położenie ciał niebieskich i stan nieba
    // (bez warstw i świateł) - np. dla komend, które zmieniły czas
    // i od razu chcą podać, jak wygląda niebo.

    refresh(days) {

        this.celestial.update(days, this.variant.eclipse);

        this.state.meteorShower =
            this.variant.meteorShower ?? isMeteorShowerNight(days);

        this.state.space = this.space;

        this.state.update(this.celestial, this.variant);

        const natural = this.lightingLook === 'natural';
        this.state.solarAtmosphere = natural || this.solarAtmosphere;
        // Tarcza pozostaje na pozycji astronomicznej. Światło częściowo
        // widocznej tarczy biegnie ze środka jej odsłoniętego fragmentu.
        this.sunLightDirection ??= new THREE.Vector3();
        this.sunLightDirection.copy(this.celestial.sunDirection);

        this.atmosphere = natural
            ? sampleLightingPalette(this.celestial.sunHeight, {
                sunEast: this.celestial.sunDirection.x,
                cloudCover: this.cloudCover * (1 - this.space),
                eclipse: this.state.eclipse,
                moonHeight: this.celestial.moonHeight,
                moonIllumination: this.celestial.moonIllumination,
                moonTint: this.variant.moonColor?.toArray()
            })
            : this.solarAtmosphere
                ? sampleSolarAtmosphere(this.celestial.sunHeight, this.state.eclipse)
                : null;

        if (this.atmosphere) {
            const state = this.state;
            const sample = this.atmosphere;

            if (natural && this.cloudDepth > 0) {

                // Pod grubą chmurą deszczową jest ciemniej niż pod
                // zwykłym zachmurzeniem.

                const depth = this.cloudDepth * (1 - this.space);
                const dim = 1 - 0.45 * depth;
                const veil = 1 - 0.3 * depth;

                sample.direct = sample.direct.map((c) => c * dim);
                sample.sky = sample.sky.map((c) => c * dim);
                sample.ground = sample.ground.map((c) => c * dim);
                sample.visual.zenith = sample.visual.zenith.map((c) => c * veil);
                sample.visual.horizon = sample.visual.horizon.map((c) => c * veil);

            }
            const dusty = natural ? Math.min(1, Math.max(0, this.dust)) * (1 - this.space) : 0;

            if (dusty > 0) {

                // W pyle światło słońca słabnie i żółknie, a to, co dochodzi,
                // jest rozproszone (ciepła poświata zewsząd).

                const dim = 1 - DUST_LIGHT.dim * dusty;
                const soft = 1 - DUST_LIGHT.soft * dusty;

                sample.direct = sample.direct.map((c, i) => c * dim * (1 + (DUST_LIGHT.tint[i] - 1) * dusty));
                sample.sky = sample.sky.map((c, i) => c * soft * (1 + (DUST_LIGHT.air[i] - 1) * dusty));
                sample.ground = sample.ground.map((c, i) => c * soft * (1 + (DUST_LIGHT.air[i] - 1) * dusty));

            }

            const intensity = Math.max(...sample.direct);
            state.sunLightIntensity = intensity;
            state.sunLightColor.setRGB(...sample.direct).multiplyScalar(1 / Math.max(intensity, 1e-8));

            const horizontal = Math.hypot(this.sunLightDirection.x, this.sunLightDirection.z);
            if (horizontal > 1e-10) {
                const scale = Math.sqrt(Math.max(0, 1 - sample.lightHeight ** 2)) / horizontal;
                this.sunLightDirection.x *= scale;
                this.sunLightDirection.z *= scale;
            }
            this.sunLightDirection.y = sample.lightHeight;

            // Księżyc i słabe tło nocne są osobnymi źródłami. Nie dodajemy
            // starej krzywej zmierzchu do zmierzchu obliczonego przez atmosferę.
            if (!natural) {
                sample.night = sampleNightIllumination(this.celestial.sunHeight, state.moonAmbientLight.toArray());
                sample.sky = sample.sky.map((c, i) => c + sample.night.sky[i]);
                sample.ground = sample.ground.map((c, i) => c + sample.night.ground[i]);
            }

            // Kula planety używa jednego koloru otoczenia zamiast półkul.
            state.ambientColor.setRGB(...sample.sky.map((c, i) => (c + sample.ground[i]) * 0.5));
            state.ambientIntensity = 1;

            if (natural) {
                const moonIntensity = Math.max(...sample.moon);
                state.moonLightIntensity = moonIntensity;
                state.moonLightColor.setRGB(...sample.moon).multiplyScalar(1 / Math.max(moonIntensity, 1e-8));
                state.moonAmbientLight.setRGB(...sample.moonSky);
                state.nightDesaturation = 0;
                state.nightTint.setRGB(1, 1, 1);

                state.zenith.setRGB(...sample.visual.zenith);
                state.horizon.setRGB(...sample.visual.horizon);
                state.sunset = sample.visual.sunset;
                // /niebo ma pierwszeństwo również w palecie naturalnej.
                if (!this.variant.sunsetColor) {
                    state.sunsetColor.setRGB(...sample.visual.sunsetColor);
                    state.sunsetHigh.setRGB(...sample.visual.sunsetHigh);
                }
                state.sunHalo.setRGB(...sample.visual.sunHalo);
                if (this.space === 0) state.sunDiscColor.setRGB(...sample.sunDiscColor);
                state.moonBrightness *= sample.cloudTransmission;
                state.starVisibility *= 1 - sample.cloudCover;
                state.galaxyVisibility *= 1 - sample.cloudCover;
                state.meteorsPerMinute *= 1 - sample.cloudCover;
                state.corona *= sample.cloudTransmission;
                state.eclipseGlow *= 1 - sample.cloudCover;
            } else if (sample.discVisibility > 0 && this.space === 0) {
                state.sunDiscColor.setRGB(...sample.transmission).multiplyScalar(1 / sample.transmission[0]);
            }
        }

        // Pył: kolor piasku w świetle tej pory dnia (z jasności horyzontu
        // przed zabarwieniem) - ten sam dla nieba, mgiełki, ściany pyłu
        // i ziaren piasku. Lekki pył żółci tylko horyzont, burza piaskowa
        // zamyka całe niebo.

        const horizon = this.state.horizon;
        const glow = Math.max(0.012, 0.2126 * horizon.r + 0.7152 * horizon.g + 0.0722 * horizon.b) * DUST_LIGHT.glow;

        this.state.dustColor.setRGB(DUST_LIGHT.sand[0] * glow, DUST_LIGHT.sand[1] * glow, DUST_LIGHT.sand[2] * glow);

        const dust = Math.min(1, Math.max(0, this.dust)) * (1 - this.space);

        this.state.dust = dust;

        if (dust > 0.001) {

            const state = this.state;

            state.horizon.lerp(state.dustColor, Math.min(1, dust * 1.7));
            state.zenith.lerp(this.dustZenith.copy(state.dustColor).multiplyScalar(0.8), Math.min(1, 0.45 * dust + 0.75 * dust * dust));
            state.sunHalo.multiplyScalar(1 - 0.6 * dust);
            state.starVisibility *= 1 - dust;
            state.galaxyVisibility *= 1 - dust;

        }

    }


    // days       - czas świata (WorldTime.days)
    // dt         - czas klatki w sekundach (migotanie gwiazd itp.)
    // pixelRatio - gęstość pikseli ekranu (rozmiar gwiazd)

    update(days, dt, pixelRatio = 1) {

        const celestial = this.celestial;
        const state = this.state;

        this.refresh(days);

        // W kosmosie nic nie chowa się za horyzontem - zasłania to
        // dopiero kula Ziemi (src/space/Globe.js).

        state.horizonDip = Math.min(this.horizonDip, -3 * this.space);


        // Wspólne wartości dla kopuły i mgły na blokach.

        skyUniforms.uSkyZenith.value.copy(state.zenith);
        skyUniforms.uAtmosphericLight.value = this.atmosphere ? 1 : 0;
        skyUniforms.uSkyHorizon.value.copy(state.horizon);
        skyUniforms.uSunsetColor.value.copy(state.sunsetColor);
        skyUniforms.uSunsetHigh.value.copy(state.sunsetHigh);
        skyUniforms.uSunset.value = state.sunset;
        skyUniforms.uSunDirection.value.copy(celestial.sunDirection);
        skyUniforms.uSunHalo.value.copy(state.sunHalo);
        skyUniforms.uEclipseGlow.value = state.eclipseGlow;
        skyUniforms.uEclipseGlowColor.value.copy(state.eclipseGlowColor);
        skyUniforms.uNightDesaturation.value = state.nightDesaturation;
        skyUniforms.uNightTint.value.copy(state.nightTint);
        skyUniforms.uSpace.value = this.space;
        skyUniforms.uHorizonDip.value = Math.max(-0.95, Math.min(0, this.horizonDip));


        // Światła świata.

        for (const set of this.lightSets) {

            set.ambient.color.copy(state.ambientColor);
            set.ambient.intensity = this.atmosphere ? 0 : state.ambientIntensity;
            set.diffuse.intensity = this.atmosphere ? 1 : 0;
            if (this.atmosphere) {
                set.diffuse.color.setRGB(...this.atmosphere.sky);
                set.diffuse.groundColor.setRGB(...this.atmosphere.ground);
            }

            set.sun.position.copy(this.sunLightDirection).multiplyScalar(100);
            set.sun.color.copy(state.sunLightColor);
            set.sun.intensity = state.sunLightIntensity;

            set.moon.position.copy(celestial.moonDirection).multiplyScalar(100);
            set.moon.color.copy(state.moonLightColor);
            set.moon.intensity = state.moonLightIntensity;

        }


        for (const layer of this.layers) {
            layer.update(state, celestial, dt, pixelRatio);
        }

        this.clouds?.update(state, celestial);

    }


    // Z cieniami słońca (Game, amount = siła cieni 0-1) słońce i księżyc
    // świecą mocniej, a światło z całego nieba słabiej - plamy słońca
    // i cienie są wyraźniejsze. Po update (które ustawia zwykłe wartości).

    applyShadowContrast(amount) {

        if (amount <= 0 || this.atmosphere) {
            return;
        }

        const direct = 1 + (SHADOW_SUN_BOOST - 1) * amount;
        const ambient = 1 + (SHADOW_AMBIENT - 1) * amount;

        for (const set of this.lightSets) {

            set.sun.intensity *= direct;
            set.moon.intensity *= direct;
            set.ambient.intensity *= ambient;

        }

    }


    // Rysuje niebo widziane z kamery gracza (bez czyszczenia ekranu
    // przed i bez rysowania świata - to robi Game.render).

    render(renderer, camera) {

        const skyCamera = this.camera;

        camera.getWorldQuaternion(skyCamera.quaternion);

        if (
            skyCamera.fov !== camera.fov ||
            skyCamera.aspect !== camera.aspect
        ) {

            skyCamera.fov = camera.fov;
            skyCamera.aspect = camera.aspect;

            skyCamera.updateProjectionMatrix();

        }


        renderer.render(this.scene, skyCamera);

        // (Chmury rysują się po terenie, z głębią - renderLowClouds.)

    }


    // Chmury średnie i wysokie pod kamerą (lot ponad nimi) - po narysowaniu
    // świata. Są wyżej niż teren, więc zasłaniają go w całości.

    renderCloudsBelow(renderer, camera) {

        if (this.clouds && camera.position.y > this.clouds.uniforms.uCloudLevels.value.z) {
            this.clouds.renderBelow(renderer, this.camera, camera);
        }

    }


    // Chmury z głębią (od 1.46.0, Game.renderLowClouds): far - po dalekim
    // terenie (z jego kamerą depthCamera), inaczej po bliskim świecie;
    // from, to - odcinek promienia chmur niskich w blokach w poziomie.
    // Kamera nieba ma już obrót kamery gracza (render wyżej).

    renderLowClouds(renderer, camera, depthCamera, far, from, to) {

        this.clouds?.renderLow(renderer, this.camera, camera, depthCamera, far, from, to);

    }


    dispose() {

        for (const layer of this.layers) {
            layer.dispose();
        }

        this.clouds?.dispose();

        for (const set of this.lightSets) {

            set.ambient.removeFromParent();
            set.diffuse.removeFromParent();
            set.sun.removeFromParent();
            set.moon.removeFromParent();

        }

    }

}
