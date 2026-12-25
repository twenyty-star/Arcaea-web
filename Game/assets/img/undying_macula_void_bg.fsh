#ifdef GL_ES
precision highp float;
#endif

varying vec2 v_texCoord;

uniform vec4 params; // gradientAlpha, particleAlpha, blackoutAlpha, fogAlpha
uniform vec3 paramsB; // whiteHoleProgress, particleSpeed

uniform vec2 iResolution;
uniform float iTime;

void main(void) {
    // Undying Macula BG - Phase 2 (Void/Black Hole)
    vec4 orig = texture2D(CC_Texture0, v_texCoord);
    
    // Fade Dark Gradient On Bottom
    // ============================
    float gradientAlpha = params.x;
    vec2 uv = gl_FragCoord.xy / iResolution.xy;
    
    vec3 gradient = vec3(clamp(uv.y, 1.0 - gradientAlpha, 1.0));
    vec3 gradientComposited = orig.rgb * gradient;

    // Black Out
    // =========
    float blackOutAlpha = params.z;
    vec3 blackOutColor = mix(gradientComposited, vec3(0.0), blackOutAlpha);
        
    // Composite
    // =========
    gl_FragColor = vec4(blackOutColor, 1.0);
}
