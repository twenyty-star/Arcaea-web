#ifdef GL_ES
precision highp float;
#endif

varying vec2 v_texCoord;

uniform vec2 params;
uniform vec2 iResolution;
uniform float iTime;

void main(void) {
    // Undying Macula FG - Phase 2.5 - Fade Out
    vec4 orig = texture2D(CC_Texture0, v_texCoord);
    
    // Black Out
    // =========
    float blackOutAlpha = params.x;
    gl_FragColor = mix(orig, vec4(0.0), blackOutAlpha);
}
