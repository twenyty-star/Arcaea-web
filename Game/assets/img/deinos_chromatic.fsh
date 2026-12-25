#ifdef GL_ES
precision highp float;
#endif

varying vec2 v_texCoord;

uniform vec4 params;
uniform float iTime;

void main(void) {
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

    gl_FragColor = vec4(orig.rgb,1.0);

}
