#version 330
uniform sampler2D texture0, reflection;
uniform vec2 viewport;
uniform vec3 eye, haze, horizon, sun;
uniform vec3 atlas; // xy = początek wody, z = rozmiar pojedynczej tekstury
uniform float time, sea, extent, daylight, sunset;
uniform int mirror;
centroid in vec2 uv;
in vec3 position, light;
flat in int kind;
out vec4 finalColor;

float grain(vec2 p) {
    vec2 f=fract(p),i=floor(p);
    f=f*f*(3.-2.*f);
    vec4 k=vec4(0.,1.,157.,158.)+i.x+i.y*157.;
    vec4 h=fract(sin(mod(k,7137.))*43758.5453);
    return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}

// Próbkuj środek wybranego piksela bez rozmywania sąsiadów. Poziom
// szósty ma już jeden piksel na materiał. Mniejsze mapy mieszają kafle.
vec4 tile(vec2 at, vec2 continuousUV) {
    vec2 grid=continuousUV*vec2(textureSize(texture0,0));
    vec2 dx=dFdx(grid), dy=dFdy(grid);
    float width2=max(dot(dx,dx),dot(dy,dy));
    float lod=clamp(.5*log2(max(width2,1.))-.45,0.,6.);
    return textureLod(texture0,at,lod);
}

void main() {
    if(mirror==1 && (kind==128 || position.y < sea-.015)) discard;
    vec3 ray=position-eye;
    float dist=length(ray);
    vec3 d=normalize(ray);
    vec3 albedo;
    if(kind==128) {
        vec2 u=position.xz;
        vec2 drift=time*vec2(.33,-.18);
        float w1=grain(u*vec2(.73,2.4)+drift);
        float w2=grain(u*vec2(2.1,5.6)-drift*.64);
        float wave=(w1+w2)-1.;
        vec2 coord=gl_FragCoord.xy/viewport;
        coord.y=1.-coord.y;
        coord+=vec2(.005*(w2-.5),.016*wave);
        vec3 mirrored=texture(reflection,clamp(coord,.001,.999)).rgb;
        float facing=clamp(abs(d.y)+wave*.07,0.,1.);
        float fresnel=.14+.74*pow(1.-facing,3.8);
        vec2 st=u*.36+drift*.14;
        vec3 lake=tile(atlas.xy+fract(st)*atlas.z,st*atlas.z).rgb;
        vec3 blue=lake*mix(vec3(.32,.54,.58),vec3(.91,.97,.99),facing+.2*wave);
        albedo=mix(blue,mirrored,fresnel)+wave*.043;
        vec3 n=normalize(vec3(.13*(w2-.5),1.,wave*.18));
        albedo+=vec3(1.,.91,.73)*pow(max(0.,dot(reflect(d,n),sun)),180.);
    } else {
        vec3 texel=vec3(1.);
        if(kind<253) {
            vec4 t=tile(uv,uv);
            if(t.a<.32) discard;
            texel=t.rgb/max(.53,t.a);
        }
        vec2 p=position.xz+position.y*vec2(.31,-.34);
        p+=vec2(grain(position.xy*.25),grain(position.zy*.21))*2.3;
        float macro=grain(p*.045)*.11+grain(p*.23)*.055-.081;
        albedo=texel*light*(1.+macro);
        if(kind>=253) {
            // Jeden wzór na pole 4 × 4, niezależnie od szerokości ścian.
            // Przesunięcie w obrębie wzoru rozbija powtórzenia na klifach.
            vec2 face=kind==253 ? position.xz : vec2(kind==254 ? position.z : position.x,-position.y);
            vec2 st=face*.25;
            vec2 shift=floor(fract(mat2(.755,.315,.57,.829)*floor(st))*8.)*.125;
            vec4 patchColor=tile(uv+fract(st+shift)*atlas.z,st*atlas.z);
            // Odejmij średnią, żeby zachować barwę horyzontu z materials.json.
            vec4 mean=textureLod(texture0,uv+.5*atlas.z,6.);
            vec3 pattern=patchColor.rgb-mean.rgb*(patchColor.a/max(.001,mean.a));
            albedo*=1.+clamp(pattern*1.25,vec3(-.24),vec3(.24));
            float detail=grain(position.xy*.42)*.085+grain(position.yz*.7)*.07+grain(p*1.47)*.04-.097;
            float rock=(1.-smoothstep(.035,.12,abs(albedo.g-albedo.b)))*smoothstep(sea+45.,sea+120.,position.y);
            float fracture=abs(grain(p*.095+grain(p*.32)*.14)-.48);
            float strata=grain(vec2((position.x+position.z)*.052,position.y*.7+dot(p,vec2(.11,.12))));
            float cliff=(strata-.5)*.11+.10*smoothstep(.02,.4,fracture)-.095*(1.-smoothstep(.0,.08,fracture));
            albedo*=1.+detail+rock*(cliff-.054);
        }
        // Ciepłe światło na grzbietach i chłodne cienie w dolinie.
        albedo*=mix(vec3(.86,.95,1.065),vec3(1.075,1.024,.94),smoothstep(.10,.60,albedo.g));
        albedo*=.91+.105*smoothstep(.24,.57,grain(position.xz*.0045+time*.0018));
    }
    float altitude=smoothstep(sea+16.,sea+230.,position.y);
    vec3 air=mix(haze,horizon,.39*(1.-altitude));
    float fog=1.-exp(-dist*(.00088-.00042*altitude));
    fog=mix(fog,1.,smoothstep(extent*.72,extent*.985,dist));
    if(eye.y<sea && mirror==0) {
        air=vec3(.075,.35,.37);
        fog=1.-exp(-.094*dist);
    }
    vec3 rgb=mix(albedo,air,fog);
    rgb*=mix(vec3(.31,.45,.69),vec3(1.),daylight);
    rgb*=mix(vec3(1.),vec3(1.23,.84,.72),sunset);
    finalColor=vec4(rgb,1.);
}
