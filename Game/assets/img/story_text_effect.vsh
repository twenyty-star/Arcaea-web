attribute vec4 a_position;
attribute vec2 a_texCoord;
attribute vec4 a_color;

uniform vec4 u_textColor;
uniform int u_characterIndex;
uniform int u_isShadow;
uniform float effectCharacterStart[32];
uniform float effectCharacterEnd[32];
uniform int numCharacterRanges;

#ifdef GL_ES
varying lowp vec4 v_fragmentColor;
varying lowp vec4 v_textColor;
varying mediump vec2 v_texCoord;
varying lowp float v_effect_strength;
#else
varying vec4 v_fragmentColor;
varying vec4 v_textColor;
varying vec2 v_texCoord;
varying float v_effect_strength;
#endif


int clampInt(int x, int minVal, int maxVal) {
    return (x < minVal) ? minVal : ((x > maxVal) ? maxVal : x);
}

void main()
{
    gl_Position = CC_MVPMatrix * a_position;
    v_fragmentColor = a_color;
    v_texCoord = a_texCoord;
    int numOfRanges = clampInt(numCharacterRanges, 0, 32);
    v_textColor = a_color;
    v_effect_strength = 0.0;
    for(int i = 0; i < numOfRanges; ++i)
    {
        if(int(effectCharacterStart[i]) <= u_characterIndex && u_characterIndex < int(effectCharacterEnd[i]))
        {
            v_textColor = vec4(1.0, 0.0, 0.0, a_color.w);
            v_effect_strength = 1.0;
            break;
        }
    }
    
    vec2 beforePos = gl_Position.xy;

    gl_Position.y += cos((CC_Time[1] * 0.8) + (a_texCoord.x * 15.0)) * v_effect_strength * 4.0;
    gl_Position.x += sin((CC_Time[1] * 1.0) + (a_texCoord.y * 19.5)) * v_effect_strength * 2.0;
}