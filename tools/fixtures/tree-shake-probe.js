// Measure the actual vertex shader in blocks. Transform feedback sees
// sub-pixel motion even when the edge of a leaf is hidden by another leaf.
import { clearTreeShake, playTreeShake, TREE_SHAKE_GLSL, treeShakeUniforms, updateTreeShake } from '../../src/rendering/TreeShake.js';

export function probeTreeShake() {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) throw Error('Brak WebGL2 do pomiaru ugięcia drzewa');
    const shader = (type, source) => {
        const stage = gl.createShader(type);
        gl.shaderSource(stage, source);
        gl.compileShader(stage);
        if (!gl.getShaderParameter(stage, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(stage));
        return stage;
    };
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, `#version 300 es
        precision highp float;
        uniform vec4 samplePoint;
        uniform bool sampleLeaf;
        out vec3 offset;
        ${TREE_SHAKE_GLSL}
        void main(){
            offset = treeShakeOffset(samplePoint.xyz, samplePoint.w, sampleLeaf);
            gl_Position = vec4(0.,0.,0.,1.);
        }`));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `#version 300 es
        precision highp float;
        out vec4 color;
        void main(){ color = vec4(1.0); }`));
    gl.transformFeedbackVaryings(program, ['offset'], gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.enable(gl.RASTERIZER_DISCARD);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, buffer);
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, 12, gl.STREAM_READ);
    const slot = name => gl.getUniformLocation(program, name);
    const sample = (x, y, leaf = false, treeCode = 0.2) => {
        gl.uniform1i(slot('uTreeShakeCount'), treeShakeUniforms.uTreeShakeCount.value);
        gl.uniform4fv(slot('uTreeShakeRoot[0]'), treeShakeUniforms.uTreeShakeRoot.value);
        gl.uniform4fv(slot('uTreeShakeExtent[0]'), treeShakeUniforms.uTreeShakeExtent.value);
        gl.uniform2fv(slot('uTreeShakeWave[0]'), treeShakeUniforms.uTreeShakeWave.value);
        gl.uniform4f(slot('samplePoint'), x, y, -10, treeCode);
        gl.uniform1i(slot('sampleLeaf'), leaf ? 1 : 0);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buffer);
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS, 0, 1);
        gl.endTransformFeedback();
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
        gl.bindBuffer(gl.COPY_READ_BUFFER, buffer);
        const result = new Float32Array(3);
        gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, result);
        gl.bindBuffer(gl.COPY_READ_BUFFER, null);
        if (gl.getError() !== gl.NO_ERROR) throw Error('Błąd odczytu ruchu korony w WebGL2');
        return result[0];
    };
    const hit = {x:10, y:80, z:-10, dx:1, dz:0, species:'birch', width:1, height:12, radius:3};
    try {
        clearTreeShake();
        playTreeShake(hit);
        updateTreeShake(0.035);
        const earlyTrunk = sample(10, 92), delayed = sample(10, 92, true);
        updateTreeShake(0.085);
        const root = sample(10, 80), middle = sample(10, 86), peak = sample(10, 92);
        const neighbor = sample(14, 92, true), stone = sample(10, 86, false, 0);
        updateTreeShake(0.055);
        const crownPeak = sample(10, 92, true);
        updateTreeShake(1);
        const settled = sample(10, 92, true);
        playTreeShake({...hit, species:'oak', width:2});
        updateTreeShake(0.12);
        const oak = sample(10, 92);
        const metrics = {earlyTrunk, delayed, root, middle, peak, crownPeak, neighbor, stone, settled, oak};
        if (Math.abs(peak - 0.06) > 0.00001 || Math.abs(crownPeak - peak) > 0.00001 ||
            Math.abs(middle - peak / 4) > 0.00001 || !(earlyTrunk > 0 && oak > 0 && oak < middle) ||
            [delayed, root, neighbor, stone, settled].some(value => value !== 0)) {
            throw Error('Nieprawidłowy impuls drzewa: ' + JSON.stringify(metrics));
        }
        return metrics;
    } finally {
        clearTreeShake();
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
}
