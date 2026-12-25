#ifdef GL_ES
precision highp float;
#endif

varying vec2 v_texCoord;

uniform vec2 params;
uniform vec2 iResolution;
uniform float iTime;

void main(void)
{
    // Undying Macula foreground shader - Void swallow variant
    // Unpack uniform params
    // =====================
    float voidProgress = params.x;
    
    // Fixed Settings
    // ==============
    float lengthInSeconds = 1.25;
    float desiredRadius = (iResolution.x + 250.0);
    vec4 borderColor = vec4(0.95, 0.18, 0.22, 1.0);
    vec4 backgroundColor = vec4(0.0, 0.0, 0.0, 1.0);
    vec4 orig = texture2D(CC_Texture0, v_texCoord);

    // Layer 1: Void Swallow
    // =====================
    vec2 center = iResolution.xy * 0.5;
    float radius = desiredRadius * voidProgress;
    float distortionFactor = 2.2;
        
    if (length(gl_FragCoord.xy - center) < radius) {
        // Fill the vortex
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }
        
    // Render the border distortion
    vec2 centerDelta = center - gl_FragCoord.xy;
    vec2 mappedCoord = gl_FragCoord.xy + centerDelta * (1.0 / (1.0 + (radius -  length(centerDelta)) / distortionFactor));
    gl_FragColor = texture2D(CC_Texture0, mappedCoord / iResolution.xy);
}
