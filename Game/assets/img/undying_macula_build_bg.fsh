#ifdef GL_ES
precision highp float;
#endif

varying vec2 v_texCoord;
uniform vec2 iResolution;
uniform float iTime;
uniform sampler2D particleTexture;

uniform vec4 params; // gradientAlpha, particleAlpha, blackoutAlpha, particleAngle
uniform vec4 paramsB; // whiteHoleProgress, particleSpeed, particleTime, particlePlaneMultiplier

#define SCREEN_BLEND_COLOR(col1, col2) (1.0 - (1.0 - col1) * (1.0 - col2))
#define PI 3.14159
#define KEY_SPACE 32

// Blending Helpers
// ================
vec3 screenBlendingModeColor(vec3 px1, vec3 px2, float px2Alpha) {
    return vec3(SCREEN_BLEND_COLOR(px1.r, px2.r * px2Alpha), SCREEN_BLEND_COLOR(px1.g, px2.g * px2Alpha), SCREEN_BLEND_COLOR(px1.b, px2.b * px2Alpha));
}

vec3 alphaBlend(vec3 under, vec3 over, float overAlpha, vec3 transparencyColor) {
    // treat solid black as transparent
    if (over.r == transparencyColor.r && over.g == transparencyColor.g && over.b == transparencyColor.b) {
        return under;
    }
    return mix(under, over, overAlpha);
}

// Perspective-Correct Texture Sampling Helpers
// Borrowed from https://www.shadertoy.com/view/ftKSzR
// ===================================================
vec3 transform_camera(vec3 p) {
    // transform a point in view space
    return (p + vec3(0.0, 0.0, 1.0)) - vec3(0.5,0.5,0.0);
}

vec3 transform_perspective(vec3 p) {
    // apply a perspective transform to the point
    return vec3(
                0.5 + p.x / p.z,
                0.5 + p.y / p.z,
                1.0 / p.z);
}

bool side(vec2 p, vec2 a, vec2 b) {
    // which side of the line a,b are we on?
    vec2 d0 = p - a;
    vec2 d1 = b - a;
    return d0.x*d1.y - d0.y*d1.x > 0.0;
}

float area(vec2 a, vec2 b, vec2 c) {
    // signed area of <a,b,c>
    return 0.5 * length(cross(vec3(b-a,0.0),vec3(c-a,0.0)));
}

vec3 triangle_uv(vec2 pix,                      // compute uv coordinates from screen pixel coords
                 vec3 p0, vec3 p1, vec3 p2,     // triangle vertices positions ...
                 vec2 t0, vec2 t1, vec2 t2) {   // ... and texture coordinates
    vec3 s0 = transform_perspective(transform_camera(p0));
    vec3 s1 = transform_perspective(transform_camera(p1));
    vec3 s2 = transform_perspective(transform_camera(p2));

    // pixel in triangle?
    if (side(pix,s0.xy,s1.xy) && side(pix,s1.xy,s2.xy) && side(pix,s2.xy,s0.xy)) {
        // compute barycentric coordinates for interpolation
        vec3 bar = vec3(
                        area(pix,s1.xy,s2.xy) / area(s0.xy,s1.xy,s2.xy),
                        area(pix,s2.xy,s0.xy) / area(s0.xy,s1.xy,s2.xy),
                        area(pix,s0.xy,s1.xy) / area(s0.xy,s1.xy,s2.xy));
        
        // corrected perspective
        // Correct barycentric interpolators first so they can be reused for other attributes
        //
        // Note: Thanks to @tom_forsyth for suggesting this, correcting the interpolators
        //       allows to use them for all quantities to interpolate beyond just the uv coords.
        //       This is very useful in a more general renderer.
        //
        // Note: The computations below could be simplified but I kept the same form as
        //       for the texture coordinates above, so that one can easily see that
        //       the exact same computation is performed, simply using unit barycentric
        //       coordinates for the three vertices: (1,0,0), (0,1,0), (0,0,1)
        //
        vec3  b0_invz     = vec3(1.0,0.0,0.0) * s0.z; // (1,0,0)/z0
        vec3  b1_invz     = vec3(0.0,1.0,0.0) * s1.z;
        vec3  b2_invz     = vec3(0.0,0.0,1.0) * s2.z;
        vec3  bar_invz    = (b0_invz*bar.x + b1_invz*bar.y + b2_invz*bar.z);
        float inv_z       = dot(bar,vec3(s0.z,s1.z,s2.z)); // interpolates 1/z
        vec3  bar_correct = bar_invz / inv_z;
        // now use bar_correct to interpolate any per-vertex attributes
        // here we interpolate the texture coordinates
        vec2  tuv         = (t0*bar_correct.x + t1*bar_correct.y + t2*bar_correct.z);
        return vec3(tuv,1.0);
   }
   return vec3(0.0);
}

void main(void) {
    // Undying Macula BG - Phase 1 (Build)
    vec4 orig = texture2D(CC_Texture0, v_texCoord);
    
    // Fade Dark Gradient On Bottom
    // ============================
    float gradientAlpha = params.x;
    vec2 uv = gl_FragCoord.xy / iResolution.xy;
    
    vec3 gradient = vec3(clamp(uv.y, 1.0 - gradientAlpha, 1.0));
    vec3 gradientComposited = orig.rgb * gradient;

    // Particle Perspective Layers
    // ===========================
    float particleAlpha = params.y;
    float particleSpeed = paramsB.y;
    float particleTime = paramsB.z;
    float particleAngle = params.w;
    float particlePlaneMultiplier = paramsB.w;
    vec4 particleColorA = vec4(0.0);
    vec4 particleColorB = vec4(0.0);
    float texOffset = mod(particleTime * 0.07, 2048.0);
    float texOffsetB = mod(200.0 + particleTime * 0.05, 2048.0);
    float windowLength = (1.25 / 11.0) / particleSpeed;

    // Vertex coordinates
    float leftBoundary = ((particlePlaneMultiplier - 1.0) / 2.0) * -1.0;
    float rightBoundary = (particlePlaneMultiplier - 1.0) / 2.0 + 1.0;
    vec3 p0 = vec3(leftBoundary, 0.0, 0.0);
    vec3 p1 = vec3(leftBoundary, particlePlaneMultiplier * cos(particleAngle), particlePlaneMultiplier * sin(particleAngle));
    vec3 p2 = vec3(rightBoundary, 0.0, 0.0);
    vec3 p3 = vec3(rightBoundary, particlePlaneMultiplier * cos(particleAngle), particlePlaneMultiplier * sin(particleAngle));

    // Texture coordinates the vertices match up with
    vec2 t0 = vec2(0.0, 0.0);
    vec2 t1 = vec2(0.0, windowLength);
    vec2 t2 = vec2(1.0, 0.0);
    vec2 t3 = vec2(1.0, windowLength);

    // Render the triangles
    // Particle Layer 1 - Triangle 1
    vec4 gradientMask = vec4(vec3(2.5 * abs(1.0 - uv.y)), 1.0);
    vec3 tuv = triangle_uv(uv, p0, p1, p2, t0, t1, t2);
    if (tuv.z > 0.5) {
        tuv.y -= texOffset;
        particleColorA = texture2D(particleTexture, tuv.xy, 0.0) * gradientMask;
    }
    // Particle Layer 1 - Triangle 2
    vec3 tuv2 = triangle_uv(uv, p3, p2, p1, t3, t2, t1);
    if (tuv2.z > 0.5) {
        tuv2.y -= texOffset;
        particleColorA = texture2D(particleTexture, tuv2.xy, 0.0) * gradientMask;
    }
    
    // Particle Layer 2 - Triangle 1
    vec3 tuv3 = triangle_uv(uv, p0, p1, p2, t0, t1, t2);
    if (tuv3.z > 0.5) {
        tuv3.y -= texOffsetB;
        particleColorB = texture2D(particleTexture, tuv3.xy, 0.0) * gradientMask;
    }
    // Particle Layer 2 - Triangle 2
    vec3 tuv4 = triangle_uv(uv, p3, p2, p1, t3, t2, t1);
    if (tuv4.z > 0.5) {
        tuv4.y -= texOffsetB;
        particleColorB = texture2D(particleTexture, tuv4.xy, 0.0) * gradientMask;
    }

    // Composite
    // =========
    vec3 particleLayerAComposited = screenBlendingModeColor(gradientComposited, particleColorA.rgb, particleAlpha);
    vec3 particleLayerBComposited = screenBlendingModeColor(particleLayerAComposited, particleColorB.rgb, particleAlpha);
    gl_FragColor = vec4(particleLayerBComposited, 1.0);
}
