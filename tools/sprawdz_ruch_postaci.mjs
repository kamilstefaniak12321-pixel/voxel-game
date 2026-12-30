// node tools/sprawdz_ruch_postaci.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(s, context, next) {
        return next(s === 'three' ? new URL('../lib/three/three.module.js', import.meta.url).href : s, context);
    },
    load(url, context, next) {
        return next(url, url.endsWith('.js') && /\/(src|assets|lib)\//.test(url)
            ? { ...context, format: 'module' } : context);
    }
});

const { PlayerAnimator } = await import('../src/player/PlayerAnimator.js');
const { ANIMATIONS: A } = await import('../src/player/animations.js');
const idle = { onGround: true, yaw: 0, pitch: 0 };
const walk = { ...idle, vz: -5 };
const run = { ...walk, sprinting: true, vz: -6.5 };
const sneak = { ...walk, crouching: true, vz: -1.5 };
function tick(a, state, n, fps = 60) {
    for (let i=0; i<n; i++) {
        const p = a.update(1/fps, state);
        for (const part of [p.pelvis,p.waist,p.head,p.legR,p.legL,p.armR,p.armL,a.motion]) {
            assert.ok(Object.values(part).every(x=>typeof x==='boolean' || Number.isFinite(x)));
        }
        assert.ok(Math.abs(p.armR.lift) <= .5 && Math.abs(p.armR.reach) <= .5);
        assert.equal(p.armR.swing, a.motion.armSwing);
        assert.equal(p.armR.bend, a.motion.armBend);
    }
    return a.motion;
}

// W tym samym momencie kroku wariant zmienia pracę barków i rozkład
// ciężaru, nigdy stronę podparcia ani szybkość kroków.
for (const state of [idle, run, sneak]) {
    const a = new PlayerAnimator();
    const samples = [];
    for(let i=0;i<10;i++) {
        const m = tick(a, {...state,stepPhase: Math.PI/2},60);
        assert.equal(m.step,1);
        samples.push(a.pose.armR.swing);
        if(state !== idle) assert.ok(a.pose.legR.swing > a.pose.legL.swing);
    }
    const change = Math.max(...samples)-Math.min(...samples);
    assert.ok(change>.05 && change<.4);
}
const transitions = [];
for (const fps of [30,60,120]) {
    const a = new PlayerAnimator();
    tick(a,run,fps,fps);
    const m=tick(a,sneak,fps/10,fps);
    assert.ok(m.brake>.5 && m.brake<1);
    assert.ok(m.run>.34 && m.run<.5 && m.crouch>.6 && m.crouch<.76);
    assert.ok(a.upperCrouch < m.crouch && a.upperRun > m.run);
    transitions.push([m.brake,m.run,m.crouch,a.upperCrouch]);
    tick(a,sneak,fps,fps);
    assert.ok(m.brake<.01 && m.crouch>.99 && m.run<.001);
    tick(a,idle,fps,fps);
    assert.ok(m.move<.001 && m.crouch<.001 && m.bob<.001);
    tick(a,walk,1,fps);
    assert.ok(m.accel>0 && m.move<.5);
    tick(a,{...walk,walking:false},fps,fps);
    assert.ok(m.move<.001, 'ślizg bez pracy nóg');
}
for (const t of transitions) for(const [i,x] of t.entries()) assert.ok(Math.abs(x-transitions[0][i]) < .05);

for (const duration of [.25,.60]) {
    const a = new PlayerAnimator();
    a.swing(duration);
    a.update(duration*A.swing.lift,walk);
    assert.equal(a.motion.swing,1);
    const bent = a.pose.armR.bend;
    a.update(duration*(A.swing.strike-A.swing.lift),walk);
    assert.ok(a.motion.strike>.999 && bent>a.pose.armR.bend);
    const saved=JSON.stringify(a.pose);
    a.update(.4,{...sneak,frozen:true});
    assert.equal(JSON.stringify(a.pose),saved);
    a.update(duration*(1-A.swing.strike),walk);
    assert.ok(a.motion.swing<1e-6 && a.motion.strike<1e-6);
    a.swing(duration);
    a.update(.4*duration,walk);
    const previous=a.motion.swing;
    a.swing(duration);
    a.update(0,walk);
    assert.equal(a.motion.swing,previous);
}

const a = new PlayerAnimator();
tick(a, { ...walk, stepPhase:Math.PI*1.5 }, 60);
assert.ok(a.pose.legL.swing>a.pose.legR.swing);
tick(a, { ...walk, vz:5, stepPhase:Math.PI*1.5 }, 60);
assert.ok(a.pose.legL.swing<a.pose.legR.swing);
tick(a,{...idle,vx:5},60);
assert.ok(Math.abs(a.bodyYaw)<.75);
tick(a,{...idle,yaw:Math.PI-.02},60);
const yaw=a.bodyYaw;
tick(a,{...idle,yaw:-Math.PI+.02},1);
assert.ok(Math.cos(a.bodyYaw-yaw)>.99);
tick(a,{...idle,onGround:false,vy:9},24);
assert.ok(a.motion.air>.99 && a.motion.bob<.001);
tick(a,{...idle,landed:12},1);
const start=a.motion.land;
tick(a,idle,3);
assert.ok(start<a.motion.land && a.motion.land>.6);
tick(a,idle,20);
assert.equal(a.motion.land,0);
for (const mode of ['idle','walk','run','crouch','sneak','jump','swing','fly','swim','tread']) {
    a.preview={mode,time:0};
    a.timeScale=.5;
    tick(a,idle,190);
}
console.log('OK: rytm stóp, warianty, hamowanie 30/60/120 Hz, cios, obrót, skok, podglądy');
