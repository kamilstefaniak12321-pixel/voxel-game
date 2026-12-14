#version 330
uniform vec3 forward, rightRay, upRay, zenith, horizon, sun;
uniform vec2 viewport;
uniform float time, daylight, sunset;
out vec4 finalColor;

float hash(vec2 p) {
    vec3 a = fract(p.xyx * vec3(0.1031,0.1030,0.0973));
    a += dot(a,a.yzx + 33.33);
    return fract((a.x + a.y)*a.z);
}
float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
float vapor(vec2 p) {
    float v=0., a=.53;
    for(int i=0;i<6;i++) {
        v+=a*noise(p);
        p=mat2(1.63,1.26,-1.26,1.63)*p+7.86;
        a*=.5;
    }
    return v;
}
void main() {
    vec2 q=gl_FragCoord.xy/viewport*2.-1.;
    vec3 d=normalize(forward+rightRay*q.x+upRay*q.y);
    float h=max(0.,d.y);
    float l=max(0.,dot(d,sun));
    vec3 sky=mix(horizon,vec3(.55,.74,.87),smoothstep(-.05,.26,h));
    sky=mix(sky,zenith,smoothstep(.04,.9,h));
    sky+=vec3(1.,.79,.52)*(.22*pow(l,6.)+.53*pow(l,100.)+.75*smoothstep(.99978,.99992,l));
    if(h>.025) {
        vec2 plane=d.xz/(h+.025)*1.6+time*vec2(.007,-.001);
        plane=(floor(plane*80.)+.5)/80.;
        float density=vapor(plane);
        float blend=smoothstep(.495,.63,density)*smoothstep(.028,.155,h);
        vec3 cloud=mix(vec3(.71,.76,.80),vec3(1.,.99,.935),
                       smoothstep(-.09,.17,density-vapor(plane+.10*sun.xz)+.1));
        sky=mix(sky,cloud,blend*.91);
    }
    vec3 dusk=mix(vec3(1.,.51,.27),vec3(.39,.34,.52),smoothstep(.0,.48,h));
    sky=mix(sky,dusk,.69*sunset);
    vec3 night=mix(vec3(.13,.21,.32),vec3(.014,.028,.097),smoothstep(0.,.75,h));
    vec2 grid=d.xz/(h+.16)*225.;
    float star=smoothstep(.991,1.,hash(floor(grid)))*(1.-smoothstep(.03,.31,length(fract(grid)-.5)));
    night+=star*smoothstep(.07,.55,h)+vec3(.68,.77,.89)*smoothstep(.99972,.9999,l);
    finalColor=vec4(mix(night,sky,daylight),1.);
}
