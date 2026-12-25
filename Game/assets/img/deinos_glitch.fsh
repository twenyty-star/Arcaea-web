#ifdef GL_ES
precision highp float;
#endif

#define AMOUNT params.z

varying vec2 v_texCoord;

uniform vec4 params;
uniform vec2 iResolution;
uniform float iTime;
uniform sampler2D blueNoise;

vec3 hash3(vec3 p) {
    vec3 q = vec3( dot(p,vec3(127.1,311.7,219.4)),
                   dot(p,vec3(269.5,183.3,226.3)),
                   dot(p,vec3(419.2,371.9,395.5)) );

    return fract(sin(q)*43758.5453);
}

float sampleBlueNoise(vec2 coord) {
    float v = texture2D(blueNoise, coord).r;
    return fract(v + fract(iTime * 0.61803398875));
}

vec2 applyHNoise(vec2 uv, float t, float intensity) {
    float noise = hash3(vec3(uv.yy, iTime)).x;
    uv.x += 0.04 * intensity * (noise - 0.5);
    return uv;
}

vec3 blurtint(float t) {
    return 3.0 * clamp(1.0 - abs(3.0 * t - vec3(0.75, 0.0, 0.0)), 0.0, 1.0);
}

float cubicEaseOut(float x) {
    return 1.0 - pow(1.0 - x, 3.0);
}

void main(void) {
    float glitchIntensity = params.z;
    
    // CHART SAFETY BOUNDARIES
    // =======================
    float safeRadius = 0.5;
    vec2 absPos = v_texCoord * iResolution;
    vec2 middle = iResolution.xy * 0.5;
    vec2 focusDirection = middle - absPos;
    float dist = length(focusDirection) / length(middle) - safeRadius;
    if (dist < 0.0) { dist = 0.0; }
    if (glitchIntensity > 0.0) {
        dist = max(dist, 0.03); // center needs to have minimal intensity
        dist = cubicEaseOut(dist);
    }

    vec2 uv = v_texCoord;
    vec4 dry = texture2D(CC_Texture0, v_texCoord);
    
    float dither = sampleBlueNoise(uv * iResolution.xy);
    int NUM_SAMPLES = 4;
    
    float tintmix = smoothstep(0.0, 0.1, AMOUNT);
    vec3 sum = vec3(0.0, 0.0, 0.0);
    vec2 uvt;
    
    for (int i = 0; i < NUM_SAMPLES; i++) {
        float t = (float(i) + dither) / float(NUM_SAMPLES);
        uvt = applyHNoise(uv, t, glitchIntensity * dist);
        vec3 tint = vec3(1.0, 1.0, 1.0);
        //vec3 tint = mix(vec3(1.0, 1.0, 1.0), blurtint(t), tintmix);
        vec3 tex = texture2D(CC_Texture0, uvt).rgb;
        sum += tex * tint;
    }
    
    vec3 beforeVec = dry.rgb;
    vec3 afterVec = sum / float(NUM_SAMPLES);
    
    float aberration_intensity = params.w;
    vec2 aberration_direction = vec2(sin(iTime * 0.001 * 60.0), 0.0);
    vec2 samplePoint = uvt;
    //vec4 orig = texture2D(CC_Texture0, samplePoint);
    
    // aberration
    float aberrationAmount = 0.01 * aberration_intensity;
    vec2 aberrated = aberration_direction * aberrationAmount;
    vec4 left = texture2D(CC_Texture0, samplePoint - aberrated);
    vec4 right = texture2D(CC_Texture0, samplePoint + aberrated);
    afterVec.r = left.r;
    afterVec.b = right.b;

    gl_FragColor = vec4(afterVec, 1.0);
}
