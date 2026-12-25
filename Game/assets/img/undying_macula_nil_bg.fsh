varying vec2 v_texCoord;

uniform vec4 params; // gradientAlpha, particleAlpha, blackoutAlpha, fogAlpha
uniform vec2 paramsB; // whiteHoleProgress, particleSpeed

uniform vec2 iResolution;
uniform float iTime;

void main(void)
{
    // Undying Macula background shader - "nil" shader
    // This is just a passthrough
    gl_FragColor = texture2D(CC_Texture0, v_texCoord);
}
