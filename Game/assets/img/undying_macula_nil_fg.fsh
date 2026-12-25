varying vec2 v_texCoord;

uniform vec2 params;
uniform vec2 iResolution;
uniform float iTime;

void main(void)
{
    // Undying Macula foreground shader - "nil" shader
    // This is just a passthrough
    gl_FragColor = texture2D(CC_Texture0, v_texCoord);
}
