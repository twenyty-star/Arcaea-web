#ifdef GL_ES
precision highp float;
#endif

varying vec2 v_texCoord;

uniform vec2 params;
uniform vec2 iResolution;
uniform float iTime;

float rand(float n){return fract(sin(n) * 43758.5453123);}

void main(void)
{
    // Undying Macula foreground shader
    // Unpack uniform params
    // =====================
    float voidProgress = params.x;
    float glitchIntensity = params.y;
    
    // Layer 0: Foreground Glitch Effects
    // Stolen from Arghena GLSL (gate.fsh)
    // ===================================
    vec4 orig = texture2D(CC_Texture0, v_texCoord);
    vec2 samplePoint = v_texCoord;
    vec2 direction = vec2(0,0);
    direction = glitchIntensity * vec2(0.001,0);
    float modValueX = 0.00137 + rand(CC_Time[1] - mod(CC_Time[1], 0.053));
    float yPoint = (samplePoint.y - mod(samplePoint.y, modValueX));
    float adjustedPointX = mod(rand(yPoint), 0.0137);
    samplePoint.x += glitchIntensity * (adjustedPointX * 3.0);
    gl_FragColor = texture2D(CC_Texture0, samplePoint);
}
