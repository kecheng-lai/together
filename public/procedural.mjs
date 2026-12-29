/**
 * Default procedural photosphere.
 *
 * Physics it approximates (all per-fragment, so detail resolves on zoom):
 * - Granulation: evolving 3-D Worley cells enlarged for the current viewport
 *   with dark intergranular lanes. Contrast fades
 *   out once a granule is smaller than a pixel instead of aliasing.
 * - Meso/supergranulation: low-amplitude simplex modulation so the unresolved
 *   disc keeps some texture.
 * - Sunspots from `cycle.ts`: umbra (~3,900 K) and filamentary penumbra
 *   (~5,500 K), with faculae brightening near the limb.
 * - Wavelength-dependent limb darkening (linear law, approximate coefficients),
 *   which also reddens the limb.
 * - Rotation in the Carrington frame; spots drift differentially (cycle.ts).
 *
 * Surface convection, corona and eruptions share the seekable solar clock.
 * The magnetic field rotates with the photosphere at the selected date.
 */

import {
	AdditiveBlending,
	Color,
	Matrix3,
	Matrix4,
	PlaneGeometry,
	Vector3,
	Group,
	Mesh,
	ShaderMaterial,
	SphereGeometry,
	Vector4,
	             
} from './three.module.min.js';
import { blackbodyRGB, spinAngle } from './units.mjs';
import { CARRINGTON_PERIOD_HOURS, activity, spotsAt } from './cycle.mjs';
                                                                          

const MAX_SPOTS = 48;
const OBLIQUITY_DEG = 7.25;

/** Display-space (sRGB) colour of a blackbody, brightest channel = 1. */
function bbLinear(tempK        )        {
	const [r, g, b] = blackbodyRGB(tempK);
	return new Color(r, g, b);
}

// Ashima Arts 3-D simplex noise (MIT, https://github.com/ashima/webgl-noise)
// and Dave Hoskins' "hash without sine" (MIT).
const NOISE = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
	const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
	const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
	vec3 i = floor(v + dot(v, C.yyy));
	vec3 x0 = v - i + dot(i, C.xxx);
	vec3 g = step(x0.yzx, x0.xyz);
	vec3 l = 1.0 - g;
	vec3 i1 = min(g.xyz, l.zxy);
	vec3 i2 = max(g.xyz, l.zxy);
	vec3 x1 = x0 - i1 + C.xxx;
	vec3 x2 = x0 - i2 + C.yyy;
	vec3 x3 = x0 - D.yyy;
	i = mod289(i);
	vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
	float n_ = 0.142857142857;
	vec3 ns = n_ * D.wyz - D.xzx;
	vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
	vec4 x_ = floor(j * ns.z);
	vec4 y_ = floor(j - 7.0 * x_);
	vec4 x = x_ * ns.x + ns.yyyy;
	vec4 y = y_ * ns.x + ns.yyyy;
	vec4 h = 1.0 - abs(x) - abs(y);
	vec4 b0 = vec4(x.xy, y.xy);
	vec4 b1 = vec4(x.zw, y.zw);
	vec4 s0 = floor(b0) * 2.0 + 1.0;
	vec4 s1 = floor(b1) * 2.0 + 1.0;
	vec4 sh = -step(h, vec4(0.0));
	vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
	vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
	vec3 p0 = vec3(a0.xy, h.x);
	vec3 p1 = vec3(a0.zw, h.y);
	vec3 p2 = vec3(a1.xy, h.z);
	vec3 p3 = vec3(a1.zw, h.w);
	vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
	p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
	vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
	m = m * m;
	return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
vec3 hash33(vec3 p) {
	p = fract(p * vec3(0.1031, 0.1030, 0.0973));
	p += dot(p, p.yxz + 33.33);
	return fract((p.xxy + p.yxx) * p.zyx);
}
`;

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vBody;
varying vec3 vNormalView;
varying vec3 vViewPos;
void main() {
	vBody = normalize(position);
	vNormalView = normalize(normalMatrix * normal);
	vec4 mv = modelViewMatrix * vec4(position, 1.0);
	vViewPos = mv.xyz;
	gl_Position = projectionMatrix * mv;
	#include <logdepthbuf_vertex>
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
#define MAX_SPOTS ${MAX_SPOTS}
uniform float uTime;
uniform float uGranFreq;
uniform sampler2D uMap;
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Smooth periodic value noise over a 2-D domain. Feeding it (cos a, sin a) * f
// makes the pattern seamless around the solar limb.
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}

// Photosphere: the real SDO/AIA 304 image mapped onto the visible hemisphere.
// Source disc: centre (0.5, 0.5), radius 0.405; everything sampled here stays
// well inside that radius, so the caption at the bottom is never read.
// ---------------------------------------------------------------------------
float sdoSample(float ang, float k, float t, float px) {
  vec2 q = vec2(cos(ang), sin(ang)) * k;
  q = clamp(q, vec2(-0.999), vec2(0.999));
  float z = sqrt(max(0.0, 1.0 - dot(q, q)));
  vec3 n = vec3(q, z);

  // Slow spin about a gently nodding axis (solar-like, never fast).
  float roll = t * 0.0105 + 0.035 * sin(t * 0.021 + 1.0);
  float cr = cos(roll), sr = sin(roll);
  n.xy = mat2(cr, -sr, sr, cr) * n.xy;
  float nod = 0.060 * sin(t * 0.034 + 0.6) + 0.024 * sin(t * 0.017 + 2.1);
  float cn = cos(nod), sn = sin(nod);
  n = vec3(cn * n.x + sn * n.z, n.y, -sn * n.x + cn * n.z);

  // Two slow, broad warps make the plasma churn instead of merely spinning.
  vec2 wp = vec2(q.x * 2.35, q.y * 2.35);
  float w1 = vnoise(wp + vec2(0.00, t * 0.033));
  float w2 = vnoise(wp * 1.9 + vec2(5.2, -t * 0.027));
  vec2 churn = (vec2(w1, w2) - 0.5) * 2.0;
  vec2 sxy = n.xy + churn * 0.020 * (0.35 + 0.65 * smoothstep(0.20, 1.0, k));
  float sl = length(sxy);
  if (sl > 0.985) sxy *= 0.985 / sl;

  // SDO source mapping. The 0.405 radius is exact; 0.397 leaves a safe margin
  // from the source image's outer limb/caption.
  vec2 uv = vec2(0.5) + sxy * 0.397;
  vec3 tex = texture(uMap, uv).rgb;

  // The 304 Å false-colour image is red/orange. Use it only as structure.
  float s = clamp(0.62 * tex.r + 0.62 * tex.g + 0.08 * tex.b, 0.0, 1.0);
  return s;
}

uniform vec4 uSpots[MAX_SPOTS];
uniform float uUmbra[MAX_SPOTS];
uniform int uSpotCount;
uniform vec3 uPhotosphere;
uniform vec3 uPenumbraTint;
uniform vec3 uUmbraTint;
uniform vec3 uLaneTint;
uniform vec3 uLimb;
uniform float uExposure;
uniform float uHalpha;
uniform float uFar;
varying vec3 vBody;
varying vec3 vNormalView;
varying vec3 vViewPos;
${NOISE}

// F1, F2 distances to evolving cell centres, plus a per-cell random value
vec3 worley(vec3 p, float t) {
	vec3 c = floor(p);
	vec3 f = fract(p);
	float d1 = 8.0;
	float d2 = 8.0;
	float id = 0.0;
	for (int z = -1; z <= 1; z++)
	for (int y = -1; y <= 1; y++)
	for (int x = -1; x <= 1; x++) {
		vec3 g = vec3(float(x), float(y), float(z));
		vec3 h = hash33(c + g);
		vec3 o = 0.5 + 0.42 * sin(t * (0.5 + 0.5 * h.zxy) + 6.2831853 * h);
		vec3 r = g + o - f;
		float d = dot(r, r);
		if (d < d1) { d2 = d1; d1 = d; id = h.x; } else if (d < d2) { d2 = d; }
	}
	return vec3(sqrt(d1), sqrt(d2), id);
}

// False-colour ramp for the Hα look: dark red → orange → yellow-white
vec3 ramp(float x) {
	x = clamp(x, 0.0, 1.45);
	vec3 c0 = vec3(0.16, 0.03, 0.0);
	vec3 c1 = vec3(0.78, 0.24, 0.02);
	vec3 c2 = vec3(0.98, 0.52, 0.08);
	vec3 c3 = vec3(1.0, 0.8, 0.32);
	vec3 c4 = vec3(1.0, 0.97, 0.82);
	if (x < 0.45) return mix(c0, c1, x / 0.45);
	if (x < 0.85) return mix(c1, c2, (x - 0.45) / 0.4);
	if (x < 1.1) return mix(c2, c3, (x - 0.85) / 0.25);
	return mix(c3, c4, (x - 1.1) / 0.35);
}

void main() {
	#include <logdepthbuf_fragment>
	vec3 n = normalize(vBody);

	// ── Granulation ─────────────────────────────────────────────
	// Tangential flow twists neighbouring cells in opposite directions.
	vec3 turbulence = vec3(snoise(n*3.7 + uTime*.29),
	                       snoise(n*3.7 - uTime*.36 + 17.),
	                       snoise(n*4.8 + uTime*.23 + 34.));
	vec3 plasma = normalize(n + .078 * cross(n, turbulence));
	vec3 gp = plasma * uGranFreq;
	float footprint = length(fwidth(gp));
	float resolved = 1.0 - smoothstep(0.25, 0.9, footprint);
	float gran = 0.95;
	float lane = 0.0;
	if (resolved > 0.0) {
		// Domain warp makes granules irregular rather than Voronoi-polygonal
		vec3 warp = vec3(snoise(gp * 0.35), snoise(gp * 0.35 + 17.0), snoise(gp * 0.35 + 31.0)) * 0.35;
		vec3 w = worley(gp + warp, uTime * 1.75);
		// Narrow dark intergranular lanes; bright, domed granule centres with
		// cell-to-cell brightness spread (~±8%)
		float lanes = smoothstep(0.0, 0.14, w.y - w.x);
		float dome = 1.0 - 0.45 * w.x * w.x;
		float cell = mix(0.7, (0.96 + 0.16 * (w.z - 0.5)) * dome + 0.08, lanes);
		gran = mix(0.95, cell, resolved);
		lane = (1.0 - lanes) * resolved;
	}
	// Coarser rising plasma remains legible even on a 40 CSS pixel disc.
	vec3 drift = vec3(0.21, -0.15, 0.08) * uTime;
	float sup = snoise(plasma * 5.0 + drift);
	float meso = snoise(plasma * 12.0 + sup * .78 - drift);
	// Expanding hot cells cool back into the darker lanes.
	float pulse = snoise(plasma * 7. + vec3(.32,-.7,.58)*uTime);
	float rising = smoothstep(.12,.75,pulse + .28*meso);
	vec3 viewN=normalize(vNormalView);
  float signal=sdoSample(atan(viewN.y,viewN.x),min(.999,length(viewN.xy)),uTime*4.0,0.);
	float I = mix(.93, gran, .46) + .155 * meso + .115 * sup + .34 * (signal - .36);
	I += .19*rising + .058*pulse - .035;
	// Chromospheric fibril network (the "furry" Hα texture): ridged, warped noise
	vec3 fw = vec3(snoise(n * 7.0), snoise(n * 7.0 + 5.0), snoise(n * 7.0 + 9.0)) * 0.6;
	float fib = pow(1.0 - abs(snoise(n * 95.0 + fw * 3.0)), 5.0);
	float fib2 = pow(1.0 - abs(snoise(n * 38.0 - fw * 2.0 + 3.0)), 4.0);
	I += uHalpha * ((fib - 0.2) * 0.18 + (fib2 - 0.2) * 0.1);

	// ── Sunspots and faculae ────────────────────────────────────
	// Intergranular lanes are cooler (~300 K) downflows: redder as well as darker
	vec3 tint = mix(vec3(1.0), uLaneTint, .42 * lane);
	float facula = 0.0;
	for (int i = 0; i < MAX_SPOTS; i++) {
		if (i >= uSpotCount) break;
		vec4 s = uSpots[i];
		float d = acos(clamp(dot(n, s.xyz), -1.0, 1.0));
		float r = s.w;
		if (d > r * 3.5) continue;
		facula = max(facula, 1.0 - smoothstep(r * 1.2, r * 3.5, d));
		if (d > r * 1.1) continue;
		// Radial penumbral filaments: angle around the spot centre
		vec3 t1 = normalize(cross(s.xyz, abs(s.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
		vec3 t2 = cross(s.xyz, t1);
		float ang = atan(dot(n, t2), dot(n, t1));
		float fil = 0.5 + 0.5 * sin(ang * 70.0 + snoise(vec3(ang * 3.0, d / r * 4.0, float(i))) * 3.0);
		float ru = r * uUmbra[i];
		float pen = 1.0 - smoothstep(r * 0.82, r * 1.05, d);
		float umb = 1.0 - smoothstep(ru * 0.75, ru * 1.1, d);
		float penI = 0.66 + 0.16 * fil;
		I = mix(I, penI, pen);
		I = mix(I, 0.2, umb);
		tint = mix(tint, uPenumbraTint, pen);
		tint = mix(tint, uUmbraTint, umb);
	}

	// ── Limb darkening (per channel) + faculae near the limb ────
	float mu = clamp(dot(normalize(vNormalView), normalize(-vViewPos)), 0.0, 1.0);
	vec3 limb = 1.0 - uLimb * (1.0 - mu);
	I *= 1.0 + facula * 0.35 * pow(1.0 - mu, 2.0);

	// White light: shade in display space (as a photograph is presented)
	vec3 white = clamp(uPhotosphere * tint * I * limb * uExposure, 0.0, 1.0);
	// Hα style: brightness through an orange ramp, mild limb darkening and the
	// bright chromospheric rim seen in Hα images
	float x = I * (0.8 + 0.2 * mu) + 0.55 * pow(1.0 - mu, 5.0);
	vec3 halpha = ramp(x * uExposure);
	// Keep a luminous champagne rim and retain granulation in the highlights.
	vec3 display = mix(white, halpha, uHalpha);
	display = mix(display, vec3(1., .90, .64), .20);
	// The hottest patches roll into ivory, with a gentler glow at disc centre.
	float hot = smoothstep(.90, 1.2, I);
	display = mix(display, vec3(1., .995, .94), .42 * hot + .48 * pow(mu, 3.));
	float rim = 1.0 - smoothstep(.09, .41, mu);
	display = mix(display, vec3(1., .98, .84), .97 * rim);

	gl_FragColor = vec4(pow(display, vec3(2.2)), 1.0);
	#include <colorspace_fragment>
}
`;

// Limb effects on a camera-facing quad through the Sun's centre (the sphere
// occludes its inner part). Coordinates are in solar radii.
const CORONA_EXTENT = 4;
const CORONA_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uRadius;
varying vec2 vP;
void main() {
	vP = position.xy / uRadius;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	#include <logdepthbuf_vertex>
}
`;
const CORONA_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uTime;
uniform float uDay;
uniform mat3 uToBody;
uniform float uLimbR;
uniform vec3 uEruption; // 9-second phase (-1 at rest), position angle, exposure
uniform vec4 uLoops; // two (angle, age) pairs
float t=0.,phase=0.;
vec2 orbit=vec2(1.,0.);
float n(vec2 p){
    uvec2 i=uvec2(ivec2(floor(p)));
    uint h=i.x*1597334677u+i.y*3812015801u;
    uvec4 a=h+uvec4(0u,1597334677u,3812015801u,1114383182u);
    a=(a^(a>>16))*2246822519u;
    vec2 f=fract(p); f=f*f*(3.-2.*f);
    vec2 v=mix(vec2(a.xz),vec2(a.yw),f.x);
    return mix(v.x,v.y,f.y)*(2./4294967296.)-1.;
}
float fb(vec2 p){
    mat2 m=mat2(1.67,1.27,-1.27,1.67);
    float f=n(p);p=m*p;
    f+=.56*n(p);p=m*p;
    f+=.32*n(p);p=m*p;
    return f+.19*n(p);
}
float sq(float x){return x*x;}
float flow(vec2 p,float speed){
    return mix(n(p-vec2(speed*phase,0)),n(p+vec2(speed*(1.-phase),0)),smoothstep(0.,1.,phase));
}
// Inverse field coordinates in each emitting sheet, from lift to drainage.
vec2 arch(vec2 p,float seed,float twist){
    vec2 q=vec2(p.x-.25*p.y,p.y*.745);
    float r=length(q);
    if(abs(r-.365)>.31)return vec2(0.);
    float s=atan(max(.001,q.y+.018),-q.x);
    float a=s+seed;
    float d=r-.365-.057*sin(s*2.+twist)-.013*sin(s*5.-twist*.7);
    d-=.009*sin(6.*s+twist+t)*sin(s);
    float w=.024+.042*sin(s)*(.78+.31*cos(s*3.+twist));
    float edge=abs(d)/(w*3.1+.014);
    if(edge>=1.)return vec2(0);
    d+=.012*fb(vec2(a*3.,d*13.)+.14*orbit);
    vec2 curl=vec2(a*10.,d*38.)-.18*orbit;
    d+=.003*n(curl)+.0014*n(curl*3.1);
    float b=d/w;
    float lane=n(vec2(a*1.4,d*66.));
    float pulse=flow(vec2(a*2.8,d*18.),2.);
    float halo=(1.-smoothstep(.79,1.,edge))*exp2(-.51*b*b+lane+.85*pulse);

    float fine=flow(vec2(a*4.,d*186.),4.);
    float hair=flow(vec2(a*12.,d*480.),8.);
    float frost=n(vec2(a*58.,d*685.)+.22*orbit);
    float mass=exp2(-1.7*b*b+2.5*lane+2.25*fine+1.95*hair+2.35*pulse+.96*frost);
    return vec2(mass,halo);
}
// Soft distant arcade needs only the broad density bands.
vec2 distant(vec2 p){
    vec2 q=vec2(p.x-.25*p.y,p.y*.745);
    float r=length(q);
    if(abs(r-.36)>.255)return vec2(0);
    float s=atan(max(.001,q.y+.018),-q.x);
    float d=r-.365-.057*sin(2.*s+2.2)-.013*sin(5.*s-1.54);
    d+=.013*n(vec2(s*6.,d*29.)+.15*orbit);
    float b=d/(.028+.032*sin(s));
    float f=exp2(-.64*b*b+n(vec2(s*2.+17.,d*65.))+.8*n(vec2(s*4.,d*21.)+.24*orbit));
    return vec2(f*f,f);
}

uniform float uActivity;
varying vec2 vP;
${NOISE}

// A bundle of arches in local tangent/height coordinates. The feet stay
// anchored while the crown opens, sheds a plume and drains down the legs.
vec3 eruption(vec2 a, float h) {
  float age=uEruption.x;
  if(age<0. || h>1.95) return vec3(0.);
  vec2 axis=vec2(cos(uEruption.y),sin(uEruption.y));
  if(dot(a,axis)<.76) return vec3(0.);
  float rise=smoothstep(.0,.53,age);
  float split=smoothstep(.43,.70,age);
  float drain=smoothstep(.58,.96,age);
  float height=(.08+.69*rise)*(1.-.89*drain);
  float x=dot(a,vec2(axis.y,-axis.x));
  float u=(x-.21*h-.058*h*sin(5.*h-age*6.))/(.23+.095*rise);
  float v=h/height;
  float spread=smoothstep(0.,.17,age)*(1.-smoothstep(.69,1.,age));
  float arc=0.,aura=0.;
  for(int j=0;j<4;j++){
    float i=float(j);
    vec2 p=vec2(u*(1.+i*.095)+.026*i, v*(1.+i*.135));
    float s=atan(p.y+.0001,p.x);
    float path=length(p)-1.+.07*sin(4.*s+age*8.+i)+.023*sin(11.*s-age*13.);
    float along=s*4.+i*7.-age*15.;
    path+=.048*fb(vec2(along,path*6.));
    float cut=smoothstep(.0,.21,abs(u+.09*i-.12)+.21-.84*smoothstep(.41+.035*i,.71,age));
    float threads=.56+.44*n(vec2(along*1.9,path*68.));
    float strand=exp(-sq(path/.041))*threads*threads;
    float rain=.52+.48*n(vec2(12.*u,16.*h+age*48.));
    arc+=cut*strand*mix(1.,rain,.4+.6*drain);
    aura+=cut*exp(-sq(path/.13))*threads;
  }
  float loop=spread*(.84*arc+.18*aura);
  // Detached crown expands and fades as the two lower legs retract.
  float front=.69+1.98*(age-.46);
  float curl=h-front+.31*u*u+.063*fb(vec2(4.*u,h*7.-age*12.));
  float cloud=exp(-sq(curl/(.10+.28*split))-sq(u/.88));
  float gas=.54+.39*fb(vec2(u*4.,curl*12.));
  float plume=cloud*max(gas,0.)*split*(1.-smoothstep(.63,.99,age))*(1.-smoothstep(1.58,1.95,h));
  float foot=exp(-sq((abs(u)-1.)/.25)-h*8.)*spread;
  return vec3(1.,.52,.16)*(loop+.78*plume+.56*foot)
       + vec3(1.,.88,.60)*uEruption.z*(.34*loop+.19*plume);
}

void main() {
	#include <logdepthbuf_fragment>
	float r = length(vP);
	float h = r - uLimbR;
	if (h < -0.01) discard;
	h = max(h, 0.0);
	vec2 a = vP / r;
  // Sample the same tilted, rotating sphere as the photosphere. Compress
  // depth for the finest strands to keep rapid seeks from strobing.
  vec3 body = uToBody * vec3(a,0.);
  if(r>=float(${CORONA_EXTENT})) discard;
  // Advect strands out along curved field lines. Neighbouring streams
  // have independent launch speeds, with cooler material falling inward.
  float field=snoise(body*3.1+vec3(0.,0.,uTime*.106));
  float speed=.43+.15*field;
  float bend=.11*field+.054*snoise(body*6.+vec3(0.,0.,h*1.35-uTime*.32));
  vec2 dir=normalize(a+vec2(-a.y,a.x)*bend*h);
  vec3 ad=uToBody*vec3(dir,0.);
  float stream=smoothstep(-.52,.61,snoise(ad*5.+vec3(0.,0.,h*1.9-uTime*.62)));
  float front=snoise(vec3(dir*14.,h*1.55/speed-uTime*1.32+field*1.7+ad.z*3.));
  float fine=snoise(vec3(dir*47.,h*4.8-uTime*1.82+field+ad.z*5.));
  float back=snoise(vec3(dir*29.,h*5.+uTime*1.46+ad.z*4.));
  float filament=clamp(.53+.36*fine+.28*front+.12*back,0.,1.3);
  float loops=0.;
  if(h<.54){
    for(int j=0;j<2;j++){
      float i=float(j);
      vec2 site=j==0?uLoops.xy:uLoops.zw;
      phase=site.y;
      t=6.283185*phase;
      orbit=vec2(cos(t),sin(t));
      vec2 v=vec2(cos(site.x),sin(site.x));
      if(dot(v,a)>.91){
        float growth=smoothstep(0.,.39,phase)*(1.-smoothstep(.68,1.,phase));
        float lift=.22+growth*(.41+.08*sin(t*1.5+i));
        vec2 pos=vec2(dot(vP,vec2(v.y,-v.x))/.50,(h+.025)/lift);
        vec2 rear=distant(pos*vec2(1.09,1.33)+vec2(.046,0));
        vec2 mid=arch(pos,0.,-.6);
        vec2 front=arch(pos*vec2(.89,1.15)-vec2(.04,0),21.,1.95);
        float emit=.062*rear.x+.26*mid.x;
        float glow=.032*(rear.y+mid.y+front.y);
        loops+=min(1.,.46*sqrt(emit+.24*front.x)+2.*glow)*smoothstep(.27,.61,lift);
      }
    }
  }


	// Warm light falls off quickly outside the white rim.
	float halo = .68 * exp(-h / .078) + .28 * exp(-h / .47);
	// Spicule fringe: a thin, jagged bright edge
	float fringe = (1.0 - smoothstep(0.0, 0.025, h)) * (0.55 + 0.45 * snoise(vec3(dir * 140.0, uTime * 0.4 + ad.z*6.)));
	// Prominences: a few sites around the limb, more and taller near solar maximum
  float site = smoothstep(0.5 - 0.2 * uActivity, 0.85, snoise(ad*2.2+vec3(0.,0.,uDay * 0.03 + uTime * .12)));
	float flame = snoise(ad*9.+vec3(0.,0.,h * 6.0 - uTime * 0.05)) * 0.65 + snoise(vec3(dir * 28.0, h * 16.0 + uTime * 0.08+ad.z*4.)) * 0.35;
	float height = 0.06 + 0.1 * uActivity;
	float prom = site * exp(-h / height) * smoothstep(0.0, 0.6, flame) * 3.5;
	// Coronal streamers: faint radial rays falling off with height
  float fan=snoise(vec3(a*34.,body.z*4.+h*.45-uTime*.22));
	float rays = pow(max(0.,0.5 + 0.5 * snoise(ad*7.)), 3.0) * 0.6 + pow(max(0.,0.5 + 0.5 * fan), 6.0) * 0.5;
	float corona = rays * 0.8 / pow(1.0 + h * 1.6, 2.0);

	float fade = 1.0 - smoothstep(float(${CORONA_EXTENT}) * 0.6, float(${CORONA_EXTENT}), r);
	vec3 tint = mix(vec3(1., .92, .72), vec3(1., .61, .29), smoothstep(0., .38, h));
	float light = halo * (.72 + .36 * filament) + .17 * fringe;
	float jet = pow(max(0.,.53+.55*front),2.) * (.22+stream);
	float rain = smoothstep(.24,.85,back)*(1.-stream)*exp(-h*2.);
	light += (.25 * corona + .14 * exp(-h)) * (.32 + stream) * filament;
	light += .49*exp(-h*1.34)*jet*(.32+filament) + .16*rain;
	vec3 arcs = vec3(1., .61, .24) * (.72 * loops + .14 * prom);
	vec3 radiation=tint*light+arcs+eruption(a,h);
  // The directional part of the old static gold bloom follows the field.
  radiation+=vec3(1.,.66,.34)*exp(-sq(r/2.04))*max(0.,.11+.13*fan+.09*front+.05*field);
	gl_FragColor = vec4(radiation * (1.+.15*uEruption.z), fade);

}
`;

export const createProceduralSun                    = ({ radius, style = 'halpha' }) => {
	const base = bbLinear(5772);
	const photo = base.clone().multiplyScalar(1 / Math.max(base.r, base.g, base.b));
	/** Colour of a cooler region relative to the photosphere, brightest channel = 1 */
	const rel = (tempK        ) => {
		const c = bbLinear(tempK);
		const v = new Color(c.r / base.r, c.g / base.g, c.b / base.b);
		return v.multiplyScalar(1 / Math.max(v.r, v.g, v.b));
	};

	const spots                      = { value: Array.from({ length: MAX_SPOTS }, () => new Vector4()) };
	const umbra                     = { value: new Array(MAX_SPOTS).fill(0.4) };
	const uniforms = {
		uTime: { value: 0 },
		// ~1,400 km granule spacing over a 695,700 km radius
		uGranFreq: { value: 500 },
		uSpots: spots,
		uUmbra: umbra,
		uSpotCount: { value: 0 },
		uPhotosphere: { value: photo },
		uPenumbraTint: { value: rel(5500) },
		uUmbraTint: { value: rel(3900) },
		uLaneTint: { value: rel(4600) },
		// Linear limb-darkening coefficients ~650 / 550 / 450 nm (approximate)
		uLimb: { value: new Color(0.5, 0.6, 0.74) },
		uExposure: { value: 1.04 },
		// 1 = Hα-style false colour (default look), 0 = white light
		uHalpha: { value: style === 'halpha' ? 1 : 0 },
		// 0 = close view, 1 = far view (host-driven); fades the false colour to white light
		uFar: { value: 0 }
	};

	const material = new ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, toneMapped: false });
	const geometry = new SphereGeometry(radius, 128, 64);
	const mesh = new Mesh(geometry, material);
	const root = new Group();
	const tilt = new Group();
	tilt.rotation.z = -(OBLIQUITY_DEG * Math.PI) / 180;
	tilt.add(mesh);
	root.add(tilt);

	const coronaUniforms = {
		uToBody: { value: new Matrix3() },
		uEruption: { value: new Vector3(-1,0,0) },
		uLoops: { value: new Vector4(0,0,0,0) },
		uRadius: { value: radius },
		uTime: { value: 0 },
		uDay: { value: 0 },
		uLimbR: { value: 1 },
		uActivity: { value: 0.5 }
	};
	const coronaMat = new ShaderMaterial({
		uniforms: coronaUniforms,
		vertexShader: CORONA_VERT,
		fragmentShader: CORONA_FRAG,
		transparent: true,
		blending: AdditiveBlending,
		depthWrite: false,
		toneMapped: false
	});
	const coronaGeo = new PlaneGeometry(2 * CORONA_EXTENT * radius, 2 * CORONA_EXTENT * radius);
	const corona = new Mesh(coronaGeo, coronaMat);
	corona.frustumCulled = false;
	root.add(corona);
	const camPos = new Vector3();
	const sunPos = new Vector3();
	const rotation = new Matrix4();

	let lastSpotYear = Number.NaN;
	const update = ({ year, elapsed, camera, event, loops, far = 0 }) => {
		uniforms.uFar.value = far;
		mesh.rotation.y = spinAngle(CARRINGTON_PERIOD_HOURS, year);
		uniforms.uTime.value = elapsed * 0.58;
		coronaUniforms.uEruption.value.set(event?.phase??-1,event?.angle??0,event?.flash??0);
		if(loops)coronaUniforms.uLoops.value.set(loops[0].angle,loops[0].phase,loops[1].angle,loops[1].phase);

		// Face the camera; the host only translates the Sun, so world rotation is the camera's
		corona.quaternion.copy(camera.quaternion);
		mesh.updateWorldMatrix(true,false);
		corona.updateWorldMatrix(true,false);
		rotation.copy(mesh.matrixWorld).invert().multiply(corona.matrixWorld);
		coronaUniforms.uToBody.value.setFromMatrix4(rotation);
		camera.getWorldPosition(camPos);
		root.getWorldPosition(sunPos);
		const D = Math.max(camPos.distanceTo(sunPos), radius * 1.0001);
		// Silhouette radius in the centre plane, in solar radii
		coronaUniforms.uLimbR.value = D / Math.sqrt(D * D - radius * radius);
		coronaUniforms.uTime.value = elapsed;
		coronaUniforms.uDay.value = (year - 2000) * 365.25;
		coronaUniforms.uActivity.value = activity(year);
		// Recompute spots every ~0.2 simulated days
		if (!(Math.abs(year - lastSpotYear) < 0.2 / 365.25)) {
			lastSpotYear = year;
			const list = spotsAt(year, MAX_SPOTS);
			list.forEach((s, i) => {
				spots.value[i].set(s.dir[0], s.dir[1], s.dir[2], s.radius);
				umbra.value[i] = s.umbra;
			});
			uniforms.uSpotCount.value = list.length;
		}
	};

	return {
		object: root,
		update,
		dispose() {
			geometry.dispose();
			material.dispose();
			coronaGeo.dispose();
			coronaMat.dispose();
		}
	}                     ;
};
