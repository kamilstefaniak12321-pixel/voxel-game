// Ruch w pikselach skórki i stopniach. Stride to droga na dwa kroki
// w podglądzie /animacja. W grze moment podparcia podaje BootTrail.
export const ANIMATIONS = {
    idle: { breathPeriod: 3.65, elbow: 7, knee: 4, armSpread: 3 },
    walk: { stride: 2.36, leg: 28, knee: 32, arm: 24, elbow: 16, twist: 6, lean: 3, sway: 1.5 },
    run: { stride: 3.06, leg: 38, knee: 58, arm: 37, elbow: 55, twist: 9, lean: 13, sway: 2.1 },
    crouch: { stride: 1.24, leg: 13, knee: 12, bend: 122, arm: 12, elbow: 31, twist: 4, lean: 32, sway: 2.5 },
    jump: { lift: 26, knee: 47, spread: 19, fallSpread: 27 },
    land: { duration: .31, rise: .064, minSpeed: 3.4, fullSpeed: 16 },
    swing: { duration: .28, lift: .34, strike: .56, arm: 75, elbow: 35, twist: 12 },
    eat: { arm: 61, elbow: 108, spread: -11, chew: 4, chewSpeed: 15 },
    swim: { period: 1.5, stride: 2, lean: 57, trail: 45, arm: 78, kick: 21 },
    turn: { headMax: 58, strafeMax: 42, follow: 11 },
    // Szybkość odpowiedzi w 1/s. Nogi zmieniają rytm przed tułowiem.
    blend: { move: 14, run: 9, crouch: 11, air: 13, swim: 7, follow: 6, shoulders: 7 }
};

export function createPose() {
    const limb = () => ({ swing: 0, spread: 0, twist: 0, bend: 0, lift: 0, reach: 0 });
    return {
        drop: 0, grounded: 0, wrist: 0,
        pelvis: { lean: 0, twist: 0, sway: 0, x: 0, z: 0 },
        waist: { lean: 0, twist: 0, sway: 0 },
        head: { pitch: 0, yaw: 0, roll: 0 },
        armR: limb(), armL: limb(), legR: limb(), legL: limb()
    };
}
