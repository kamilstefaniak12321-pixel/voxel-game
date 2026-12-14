#version 330
in vec3 vertexPosition;
in vec2 vertexTexCoord;
in vec4 vertexColor;
uniform mat4 mvp;
uniform float time;
centroid out vec2 uv;
out vec3 position, light;
flat out int kind;
void main() {
    position=vertexPosition;
    kind=int(vertexColor.a*255.+.5);
    uv=vertexTexCoord;
    if(kind==60 && uv.y>1.) {
        uv.y-=2.;
        float wind=sin(position.x*.83+position.z*.45+time*1.95);
        position.x+=wind*.055;
        position.z+=wind*.022;
    }
    light=vertexColor.rgb*1.35;
    gl_Position=mvp*vec4(position,1.);
}
