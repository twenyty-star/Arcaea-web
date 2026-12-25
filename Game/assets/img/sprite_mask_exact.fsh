#ifdef GL_ES
precision highp float;
#endif

varying vec4 v_fragmentColor;
varying vec2 v_texCoord;

uniform sampler2D u_exactmask;
uniform sampler2D u_glowmask;
uniform float u_targetTime;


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

vec4 alphaBlend(vec4 color, vec4 background)
{
    float alpha = color.a;
    float oneminusalpha = 1.0 - alpha;

    vec4 result = vec4(
        ((color.r * alpha) + (oneminusalpha * (background.r * background.a))),
        ((color.g * alpha) + (oneminusalpha * (background.g * background.a))),
        ((color.b * alpha) + (oneminusalpha * (background.b * background.a))),
        max(alpha, background.a)
    );
    return result;
}

void main()
{
    vec4 color = texture2D(CC_Texture0, v_texCoord);
    if(color.a > 0.97)
    {
        float uvAmountPerSecond = -0.005;
        float timeUvXOffset = (CC_Time[1] - u_targetTime) * uvAmountPerSecond;
        vec2 maskGlowUvOffset = vec2(0.1 + timeUvXOffset, 0.1);

        vec4 maskSample = texture2D(u_exactmask, v_texCoord + maskGlowUvOffset);
        color.a = color.a * maskSample.r;

        vec4 glowSample = texture2D(u_glowmask, v_texCoord + maskGlowUvOffset);

        float timeAdj = CC_Time[1] * 0.25;
        float noiseSample = noise((v_texCoord + vec2(timeAdj, -timeAdj)) * 5.5);
        glowSample += glowSample * (noiseSample * noiseSample * 0.35);

        color = alphaBlend(glowSample, color);
    }
    gl_FragColor = v_fragmentColor * color;
}