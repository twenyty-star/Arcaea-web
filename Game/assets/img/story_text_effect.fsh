#ifdef GL_ES
precision highp float;
#endif

varying vec4 v_fragmentColor; 
varying vec2 v_texCoord;
varying float v_effect_strength;

uniform vec4 u_effectColor;
uniform vec4 u_textColor;
uniform int u_characterIndex;
uniform int u_isShadow;
 

// https://thebookofshaders.com/11/
// 2D Random
float random (in float x) {
    return fract(sin(dot(vec2(x,x),
                         vec2(12.9898,78.233)))
                 * 43758.5453123);
}
float random (in float x, in float y) {
    return fract(sin(dot(vec2(x,y),
                         vec2(12.9898,78.233)))
                 * 43758.5453123);
}
float random (in vec2 st) {
    return fract(sin(dot(st.xy,
                         vec2(12.9898,78.233)))
                 * 43758.5453123);
}

// 2D Noise based on Morgan McGuire @morgan3d
// https://www.shadertoy.com/view/4dS3Wd
float noise (in vec2 st) {
    vec2 i = floor(st);
    vec2 f = fract(st);

    // Four corners in 2D of a tile
    float a = random(i);
    float b = random(i + vec2(1.0, 0.0));
    float c = random(i + vec2(0.0, 1.0));
    float d = random(i + vec2(1.0, 1.0));

    // Smooth Interpolation

    // Cubic Hermine Curve.  Same as SmoothStep()
    vec2 u = f*f*(3.0-2.0*f);
    // u = smoothstep(0.,1.,f);

    // Mix 4 coorners percentages
    return mix(a, b, u.x) +
            (c - a)* u.y * (1.0 - u.x) +
            (d - b) * u.x * u.y;
}

vec4 effect_color_end = vec4(0.8, 0.49, 0.98, 1.0);
vec4 effect_color_start = vec4(0.64, 0.392, 0.78, 1.0);

float timeRange = 5.0;

void main()
{
    vec2 uv;
    if(u_isShadow != 1 && v_effect_strength > 0.1){
        float effectStart = mod(random(float(u_characterIndex)), timeRange);
        float effectEnd = effectStart + 0.05;
        float modResult = mod(CC_Time[1], timeRange);

        if(effectStart < modResult && modResult < effectEnd)
        {
            float xPosRandom = random(gl_FragCoord.x, gl_FragCoord.x);
            uv = v_texCoord + vec2(0.0, xPosRandom * 0.025);
        }
        else
        {
            uv = v_texCoord;
        }
    }
    else{
        uv = v_texCoord;
    }

    vec4 sample = texture2D(CC_Texture0, uv);
    float fontAlpha = sample.a; 
    float outlineAlpha = 3.0; 
    if ((fontAlpha + outlineAlpha) > 0.0){
        vec4 color = u_textColor * fontAlpha + u_effectColor * (1.0 - fontAlpha);
        vec4 targetColor;
        
        if(u_isShadow != 1 && v_effect_strength > 0.1){
            float timeAdj = CC_Time[1] * 0.01;
            float noiseResult = noise((uv + vec2(timeAdj, timeAdj)) * 10.0);
            targetColor = mix(effect_color_start, effect_color_end, noiseResult) * vec4(1.0, 1.0, 1.0, color.a * v_fragmentColor.a);
        }
        else{
            targetColor = v_fragmentColor * vec4( color.rgb,max(fontAlpha,outlineAlpha)*color.a);
        }
        
        gl_FragColor = targetColor;
    }
    else {
        discard;
    }
}
