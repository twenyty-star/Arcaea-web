#ifdef GL_ES
precision highp float;
#endif

varying vec4 v_fragmentColor;
varying vec2 v_texCoord;

uniform vec4 params;
uniform vec4 params2;

float rand(float n){return fract(sin(n) * 43758.5453123);}

void main(void)
{
    // don't both unpacking these?

    float glitch_intensity = params.x;
    float desat_intensity = params2.x * 1.25;
    float aberration_intensity = 0.5 * params2.y;

    vec2 samplePoint = v_texCoord;   
    vec2 direction = glitch_intensity * vec2(aberration_intensity * 0.001,0.0);

    float glitch_lineMod = params.z;

    {
        float glitchTime = CC_Time[1];
        if(params.w > 0.01)
        {
            glitchTime = glitchTime - mod(glitchTime, params.w);
        }
        // glitch
        float modValueX = 0.00137 + rand((glitchTime) - mod(glitchTime, 0.0153));
        float yPoint = (samplePoint.y - mod(samplePoint.y, modValueX));
        float adjustedPointX = mod(rand(yPoint), glitch_lineMod);
        samplePoint.x += glitch_intensity * (adjustedPointX * 3.0);
    }

    vec4 orig = texture2D(CC_Texture0, samplePoint + direction);
    
    {
        // aberration
        float aberrationAmount = 0.01 * aberration_intensity;
        vec2 aberrated = vec2(1.0, 0.0) * aberrationAmount;
        vec4 left = texture2D(CC_Texture0, samplePoint - aberrated);
        vec4 right = texture2D(CC_Texture0, samplePoint + aberrated);
        orig.r = left.r;
        orig.b = right.b;
    }

    {
        // desat
        float L = 0.3*orig.r + 0.6*orig.g + 0.1*orig.b;
        orig.r += desat_intensity * (L - orig.r);
        orig.g += desat_intensity * (L - orig.g);
        orig.b += desat_intensity * (L - orig.b);
    }

    gl_FragColor = vec4(orig.rgb,1.0);
}
