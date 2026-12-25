#ifdef GL_ES
precision highp float;
#endif

varying vec2 v_texCoord;

uniform vec4 params;
uniform vec2 iResolution;
uniform float iTime;

float dist(vec2 p0, vec2 pf) { return sqrt((pf.x - p0.x) * (pf.x - p0.x) + (pf.y - p0.y) * (pf.y - p0.y)); }

void main(void)
{
    float vignetteIntensity = params.x; // the smaller the number the bigger the opening
    
    float aberration_intensity = params.w;
    vec2 aberration_direction = vec2(sin(iTime * 0.001 * 60.0), 0.0);
    vec2 samplePoint = v_texCoord;
    vec4 orig = texture2D(CC_Texture0, samplePoint);
    
    // aberration
    float aberrationAmount = 0.01 * aberration_intensity;
    vec2 aberrated = aberration_direction * aberrationAmount;
    vec4 left = texture2D(CC_Texture0, samplePoint - aberrated);
    vec4 right = texture2D(CC_Texture0, samplePoint + aberrated);
    orig.r = left.r;
    orig.b = right.b;

    float radius = 0.5;
    if (iResolution.x / iResolution.y > 16.0/9.0) {
        // superwide
        radius = 0.7;
    }
    
    float distance = dist(iResolution.xy * 0.5, v_texCoord * iResolution.xy);
    distance = distance - (iResolution.y * radius);
    if (distance < 0.0) {
        distance = 0.0;
    }
    float d = distance * 0.3 * vignetteIntensity;
    gl_FragColor = mix(orig, vec4(0.0, 0.0, 0.0, 1.0), d);
}
