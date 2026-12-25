#ifdef GL_ES
precision mediump float;
#endif

varying vec4 v_fragmentColor;
varying vec2 v_texCoord;
uniform vec4 u_effectColor;
uniform vec4 u_textColor;
uniform vec2 u_resolution;
uniform float u_progress;

float rand(float n){return fract(sin(n) * 43758.5453123);}

float noise(float p){
	float fl = floor(p);
    float fc = fract(p);
	return mix(rand(fl), rand(fl + 1.0), fc);
}

//CC_Texture0
void main()
{
    vec2 uv = v_texCoord;
	vec2 screenPos = (gl_FragCoord.xy / u_resolution);

    const float distanceBetween = 0.1;
    const float distanceBetweenhalf = distanceBetween * 0.5;
    const float waveFreq = 50.0;
    const float waveFreq2 = 70.0;
    const float waveIntensityMax = 0.05;

    float y = screenPos.y;

    float ySin1 = sin(y * waveFreq) * waveIntensityMax;
    float ySin2 = sin(y * waveFreq2) * waveIntensityMax;

    float ySin = (ySin1 * 0.5) + (ySin2 * 0.5);

    float targetX = u_progress + ySin + (((y * 2.0) - 1.0));

    float dist = distance(min(targetX, screenPos.x), targetX);

    // From ccLabelOutline_frag
    vec4 sample = texture2D(CC_Texture0, v_texCoord);
    float fontAlpha = sample.a; 
    float outlineAlpha = sample.r; 
    if ((fontAlpha + outlineAlpha) > 0.0){
        vec4 color = u_textColor * fontAlpha + u_effectColor * (1.0 - fontAlpha);
        sample = v_fragmentColor * vec4( color.rgb,max(fontAlpha,outlineAlpha)*color.a);
    }
    else {
        sample = vec4(0.0, 0.0, 0.0, 0.0);
    }

    float rawSampleA = sample.a;

    if(dist < 0.05 && rawSampleA > 0.001){
        float withinDist = distance(dist, 0.025) / 0.025;

        float barA = 1.0 - (pow(withinDist, 0.65));
        vec4 barResult = vec4(1.0, 1.0, 1.0, 1.0) * barA;
        if(dist < 0.025){
            sample *= (1.0 - barA);
            sample += barResult;
        }
        else{
            sample = barResult;
        }
    }
    else{
        sample *= 0.0;
    }

    gl_FragColor = sample * v_fragmentColor;
}