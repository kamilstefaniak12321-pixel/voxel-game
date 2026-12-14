#version 330
uniform sampler2D texture0, reflection;
uniform vec2 viewport;
uniform vec3 eye, haze, horizon, sun, waterTile;
uniform float time, sea, extent, daylight, sunset;
uniform int mirror;
in vec2 uv;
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
        vec3 lake=textureGrad(texture0,waterTile.xy+fract(st)*waterTile.z,
                             dFdx(st)*waterTile.z,dFdy(st)*waterTile.z).rgb;
        vec3 blue=lake*mix(vec3(.32,.54,.58),vec3(.91,.97,.99),facing+.2*wave);
        albedo=mix(blue,mirrored,fresnel)+wave*.043;
        vec3 n=normalize(vec3(.13*(w2-.5),1.,wave*.18));
        albedo+=vec3(1.,.91,.73)*pow(max(0.,dot(reflect(d,n),sun)),180.);
    } else {
        vec3 texel=vec3(1.);
        if(kind<255) {
            vec4 t=texture(texture0,uv);
            if(t.a<.32) discard;
            texel=t.rgb/max(.53,t.a);
        }
        vec2 p=position.xz+position.y*vec2(.31,-.34);
        p+=vec2(grain(position.xy*.25),grain(position.zy*.21))*2.3;
        float macro=grain(p*.045)*.11+grain(p*.23)*.055-.081;
        albedo=texel*light*(1.+macro);
        if(kind==255) {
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
