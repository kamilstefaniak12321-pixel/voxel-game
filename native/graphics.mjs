import { GlfwWindow, glfw } from '@node-3d/glfw';
import { webgl as gl } from '@node-3d/webgl';
import { createCanvas, ImageData } from '@napi-rs/canvas';

function pixels(image, flip) {
    const {width:w, height:h} = image;
    let ctx = image.getContext?.('2d');
    if (!ctx) {
        ctx = createCanvas(w,h).getContext('2d');
        ctx.drawImage(image,0,0);
    }
    const data = ctx.getImageData(0,0,w,h).data;
    if (flip && !image.isNativeBitmap) reverseRows(data,w,h);
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
}

function reverseRows(data,w,h) {
    const stride = w*4;
    const row = new Uint8Array(stride);
    for(let i=0;i<Math.floor(h/2);++i) {
        const a=i*stride, b=(h-1-i)*stride;
        row.set(data.subarray(a,a+stride));
        data.copyWithin(a,b,b+stride);
        data.set(row,b);
    }
}

// Three r160 przesyła obrazy Canvas2D i flagi pakowania WebGL.
// Sterownik OpenGL przyjmuje bufor RGBA i GLSL dla profilu desktopowego.
function desktopGL() {
    gl.init();
    gl.useWebGL2();
    const extension = gl.getExtension;
    gl.getExtension = key => extension(key) ?? null;
    const { shaderSource, texImage2D, texSubImage2D, pixelStorei } = gl;
    let flip = false;
    gl.shaderSource = (shader,src) => shaderSource(shader,src
        .replace(/^#version 300 es/m,'#version 410 core')
        .replace(/\bpacked\b/g,'packedValue'));
    // Wariant WebGL2 podaje początek i długość w elementach źródła.
    // Wiązanie OpenGL przyjmuje wyłącznie cały widok wskazanego bufora.
    const subData = gl.bufferSubData;
    gl.bufferSubData = (target,offset,data,start=0,count=0) =>
        subData(target,offset,start || count ? data.subarray(start, count ? start+count : undefined) : data);
    gl.pixelStorei = (key,n) => {
        if (key === gl.UNPACK_FLIP_Y_WEBGL) { flip = !!n; return; }
        if (key === gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL || key === gl.UNPACK_COLORSPACE_CONVERSION_WEBGL) return;
        return pixelStorei(key,n);
    };
    gl.texImage2D = (...args) => {
        if (args.length === 6) {
            const [t,l,i,f,k,img] = args;
            return texImage2D(t,l,i,img.width,img.height,0,f,k,pixels(img,flip));
        }
        return texImage2D(...args);
    };
    gl.texSubImage2D = (...args) => {
        if (args.length === 7) {
            const [t,l,x,y,f,k,img] = args;
            return texSubImage2D(t,l,x,y,img.width,img.height,f,k,pixels(img,flip));
        }
        return texSubImage2D(...args);
    };
}

export async function graphics({width=1280,height=720,hidden=false}={}) {
    const win = new GlfwWindow({width,height,title:'Various Roots', major:4,minor:2,vsync:hidden?0:1,
        onBeforeWindow:()=>glfw.windowHint(glfw.VISIBLE,glfw.FALSE)});
    desktopGL();
    console.log(win.version,gl.getParameter(gl.RENDERER));
    globalThis.innerWidth = width;
    globalThis.innerHeight = height;
    const canvas = Object.assign(new EventTarget(),{width,height,style:{},setAttribute(){},getContext:()=>gl});
    const THREE = await import('three');
    const renderer = new THREE.WebGLRenderer({canvas,context:gl,antialias:false});
    // Przy braku rozszerzenia gra korzysta z kompilacji synchronicznej.
    if (!renderer.extensions.has('KHR_parallel_shader_compile')) renderer.compileAsync = undefined;
    renderer.info.autoReset = false;
    renderer.setSize(width,height,false);
    return {gl,win,renderer,glfw,THREE};
}

export function screenshot(w,h) {
    const data = new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
    reverseRows(data,w,h);
    for(let p=3;p<data.length;p+=4) data[p]=255;
    const canvas = createCanvas(w,h);
    canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data.buffer),w,h),0,0);
    return canvas.toBuffer('image/png');
}
