/* engine: renderer, photographic sky, image based light, materials, mesh packs */
const T = THREE, ENG = {};
{
const loader = new T.TextureLoader();
ENG.base = '';
ENG.tex = (n, srgb, rx, ry) => { const t = loader.load(ENG.base + n); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.encoding = T.sRGBEncoding; if (rx) t.repeat.set(rx, ry || rx); return t };
ENG.init = (canvas, lowEnd, test) => {
  const r = ENG.r = new T.WebGLRenderer({ canvas, antialias: !test, powerPreference: 'high-performance' });
  r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.setPixelRatio(Math.min(devicePixelRatio || 1, lowEnd ? 1.25 : 1.75));
  const s = ENG.s = new T.Scene(); s.fog = new T.FogExp2(0xffffff, .0036);
  const sun = ENG.sun = new T.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(test ? 1024 : 2048, test ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 260 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; s.add(sun, sun.target); const fill = ENG.fill = new T.HemisphereLight(0xffffff, 0x8a8074, 1); s.add(fill);
  // sky
  const u = ENG.sky = { a: { value: null }, b: { value: null }, night: { value: 0 }, top: { value: new T.Color() }, hor: { value: new T.Color() }, gain: { value: 1 }, sunD: { value: new T.Vector3(0, 1, 0) }, sunC: { value: new T.Color() }, gnd: { value: new T.Color() }, env: { value: 0 }, rain: { value: 0 } };
  u.a.value = ENG.tex('sky_day.jpg', true); u.b.value = ENG.tex('sky_night.jpg', true); for (const k of ['a', 'b']) { const t = u[k].value; t.wrapT = T.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter }
  const mk = env => new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, toneMapped: !env, uniforms: env ? { ...u, env: { value: 1 } } : u,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D a,b;uniform float night,gain,env,rain;uniform vec3 top,hor,sunD,sunC,gnd;varying vec3 d;
    void main(){vec3 n=normalize(d);float el=asin(clamp(n.y,-1.,1.))/1.5708;vec2 uv=vec2(atan(n.z,n.x)/6.28319+.5,clamp(el,.004,.996));
    vec3 c=texture2D(a,uv).rgb;float l=dot(c,vec3(.3,.5,.2));c=mix(c,vec3(l)*.8,rain*.85);
    vec3 g=mix(hor,top,pow(clamp(n.y,0.,1.),.45));c*=g*gain;
    vec3 nn=texture2D(b,uv).rgb;c=mix(c,nn*nn*vec3(.10,.14,.24)+g*gain*(.16+l*.55),night);
    float s=max(dot(n,sunD),0.);c+=sunC*(pow(s,900.)*14.+pow(s,60.)*.35+pow(s,8.)*.10)*(1.-rain);
    if(n.y<0.)c=mix(hor*gain*.55,gnd,smoothstep(0.,env>.5?.12:.05,-n.y));
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <encodings_fragment>
    }` });
  ENG.dome = new T.Mesh(new T.SphereGeometry(900, 48, 32), mk(false)); ENG.dome.frustumCulled = false; ENG.dome.renderOrder = -10; s.add(ENG.dome);
  const es = ENG.es = new T.Scene(); es.add(new T.Mesh(new T.SphereGeometry(50, 32, 24), mk(true)));
  ENG.pm = new T.PMREMGenerator(r);
};
ENG.updateEnv = () => { const o = ENG.rt; ENG.rt = ENG.pm.fromScene(ENG.es, .0, .1, 100); ENG.s.environment = ENG.rt.texture; if (o) o.dispose() };
/* time of day keys: t, top, horizon, gain, sun colour, sun power, elevation, azimuth, night, exposure, fog, fogDensity, ground */
const K = [
 [0,   '#6fa6e0', '#eef3f6', 2.3, '#fff1dc', 3.3, 52, 35, 0,   .82, '#c2d0da', .0030, '#6d675f'],
 [.38, '#86a9d6', '#ffe6c4', 2.1,  '#ffdca6', 3.2, 27, 52, 0,   .84, '#dccbb0', .0036, '#6d6256'],
 [.56, '#7b86bd', '#ffc496', 1.65,  '#ffa35c', 2.5, 10, 63, .06, .92,'#cfa084', .0044, '#4a3d38'],
 [.70, '#3f4683', '#c98f98', 1.0,  '#ffb09a', .4, 3,  68, .42, 1.12,'#6a5c74', .0046, '#26222b'],
 [.82, '#161f45', '#584a6e', .55,  '#8fa4d8', .13, 48, -60,.85, 1.22,'#231f33', .0050, '#14131a'],
 [1,   '#0d1430', '#453c5c', .5,  '#8fa4d8', .12, 55, -60,.95, 1.25,'#1b1a2a', .0050, '#101016']];
const A = new T.Color(), B = new T.Color();
ENG.time = (t, rain) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], f = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), n = k => a[k] + (b[k] - a[k]) * f, c = k => A.set(a[k]).convertSRGBToLinear().lerp(B.set(b[k]).convertSRGBToLinear(), f), u = ENG.sky;
  u.top.value.copy(c(1)); u.hor.value.copy(c(2)); u.gain.value = n(3) * (rain ? .72 : 1); u.night.value = n(8); u.rain.value = rain ? 1 : 0; u.gnd.value.copy(c(12)); const e = n(6) * Math.PI / 180, z = n(7) * Math.PI / 180; u.sunD.value.set(Math.cos(e) * Math.sin(z), Math.sin(e), Math.cos(e) * Math.cos(z)); u.sunC.value.copy(c(4)).multiplyScalar(n(5) / 3.6);
  ENG.fill.color.copy(c(2)).lerp(A.set(1, .86, .72), .45); ENG.fill.intensity = 1.15 * (1 - n(8)) + 1.5 * n(8); ENG.fill.groundColor.setRGB(.5, .43, .36); ENG.sun.color.copy(c(4)); ENG.sun.intensity = n(5) * (rain ? .22 : 1); ENG.r.toneMappingExposure = n(9); ENG.s.fog.color.copy(c(10)); if (rain) ENG.s.fog.color.lerp(A.set(.35, .38, .42).multiplyScalar(1 - n(8) * .85), .6); ENG.s.fog.density = n(11) * (rain ? 1.9 : 1); return ENG.night = n(8) };
ENG.follow = p => { const d = ENG.sky.sunD.value, k = 68 / 2048 * 4; const x = Math.round(p.x / k) * k, z = Math.round(p.z / k) * k; ENG.sun.target.position.set(x, 0, z); ENG.sun.position.set(x + d.x * 110, d.y * 110, z + d.z * 110) };
ENG.pack = async n => { const b64 = atob((await (await fetch(ENG.base + n)).json())[0]), by = new Uint8Array(b64.length); for (let i = 0; i < by.length; i++) by[i] = b64.charCodeAt(i); const q = by.buffer, hl = new Uint32Array(q, 0, 1)[0], H = JSON.parse(new TextDecoder().decode(new Uint8Array(q, 4, hl))), o = 4 + hl, R = {}, lin = Array.from({ length: 256 }, (_, i) => Math.round(255 * Math.pow(i / 255, 2.2)));
  for (const [name, mat, nv, ni, big, p, nn, uv, c, ix] of H) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(q, o + p, nv * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(q, o + nn, nv * 4), 4, true)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(q, o + uv, nv * 2), 2)); const cc = new Uint8Array(q, o + c, nv * 4), c2 = new Uint8Array(nv * 3); for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) c2[i * 3 + k] = lin[cc[i * 4 + k]]; g.setAttribute('color', new T.BufferAttribute(c2, 3, true)); g.setIndex(new T.BufferAttribute(big ? new Uint32Array(q, o + ix, ni) : new Uint16Array(q, o + ix, ni), 1)); (R[name] = R[name] || {})[mat] = g } return R };
ENG.mats = () => { const S = (o) => new T.MeshStandardMaterial({ vertexColors: true, ...o }), P = o => new T.MeshPhysicalMaterial({ vertexColors: true, ...o }), sg = ENG.tex('signs.jpg', true), v2 = (a, b = a) => new T.Vector2(a, b);
  return ENG.m = {
    carpaint: S({ map: ENG.tex('car.jpg', true), roughnessMap: ENG.tex('car_rm.jpg'), metalnessMap: ENG.tex('car_rm.jpg'), roughness: 1, metalness: 1, envMapIntensity: 1.25 }),
    paint: P({ roughness: .38, metalness: .25, clearcoat: 1, clearcoatRoughness: .06 }), helmet: P({ roughness: .4, metalness: .1, clearcoat: 1, clearcoatRoughness: .05 }),
    detail: S({ roughness: .75 }), plastic: S({ roughness: .5 }), rubber: S({ roughness: .92 }), chrome: S({ roughness: .2, metalness: 1 }), alloy: S({ roughness: .42, metalness: .8 }), seat: S({ roughness: .55 }), glass: S({ roughness: .05, metalness: .9, envMapIntensity: 1.3 }), visor: S({ color: 0x15171b, roughness: .04, metalness: .6, envMapIntensity: 1.4 }), trim: S({ roughness: .5 }), mirror: S({ roughness: .03, metalness: 1 }), screen: S({ roughness: .1 }),
    wheel: S({ map: ENG.tex('wheel.jpg', true), roughness: .34, metalness: .75 }), head: S({ emissive: 0xffefcf, emissiveIntensity: .25, roughness: .1 }), tail: S({ emissive: 0xff1408, emissiveIntensity: .35, roughness: .15 }), amber: S({ emissive: 0xff7a10, emissiveIntensity: .1, roughness: .2 }), sign: S({ map: sg, emissiveMap: sg, emissive: 0xffffff, emissiveIntensity: 0, roughness: .45 }),
    person: S({ roughness: .88 }), cloth: S({ roughness: .92 }), skin: S({ roughness: .72 }), vest: S({ map: ENG.tex('vest.png', true), alphaTest: .5, roughness: .75 }) } };
const patch = (m, vs, fs) => { m.onBeforeCompile = s => { s.uniforms.uM = ENG.uM; s.uniforms.uW = ENG.uW; s.uniforms.uT = ENG.uT; if (vs) vs(s); if (fs) fs(s) }; return m };
ENG.uM = { value: null }; ENG.uW = { value: 0 }; ENG.uT = { value: 0 };
ENG.cityMats = () => { const S = o => new T.MeshStandardMaterial({ vertexColors: true, ...o }), m = ENG.m, X = ENG.tex; ENG.uM.value = X('macro.jpg');
  const lampy = (c, i) => S({ emissive: c, emissiveIntensity: i, roughness: .4 });
  m.road = patch(S({ map: X('road.jpg', true), normalMap: X('road_n.jpg'), roughnessMap: X('road_r.jpg'), roughness: 1.05, normalScale: new T.Vector2(.8, .8) }), null, s => {
    s.fragmentShader = 'uniform sampler2D uM;uniform float uW;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat mc=texture2D(uM,vUv*.13).r,mc2=texture2D(uM,vUv*.031+.3).g;diffuseColor.rgb*=mix(.62,1.12,mc)*mix(.8,1.2,mc2)*(1.-uW*.45);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor*mix(.8,1.1,mc),mix(.06,.42,smoothstep(.45,.62,mc)),uW);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,geometryNormal,uW*(1.-smoothstep(.45,.62,mc))));') });
  m.pave = patch(S({ map: X('pave.jpg', true), normalMap: X('pave_n.jpg'), roughness: .85 }), null, s => { s.fragmentShader = 'uniform sampler2D uM;uniform float uW;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=mix(.68,1.1,texture2D(uM,vUv*.09).r)*(1.-uW*.35);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor*=1.-uW*.65;') });
  m.conc = S({ map: X('conc.jpg', true), normalMap: X('conc_n.jpg'), roughness: .88 }); m.grass = S({ map: X('grass.jpg', true), roughness: .95 });
  m.paint_ = S({ map: X('paint.png', true), transparent: true, depthWrite: false, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.shade = new T.MeshBasicMaterial({ map: X('shade.png'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  m.shop = S({ map: X('shop.jpg', true), normalMap: X('shop_n.jpg'), roughnessMap: X('shop_r.jpg'), emissiveMap: X('shop_e.jpg', true), emissive: 0xffffff, emissiveIntensity: 0, roughness: 1, normalScale: new T.Vector2(1.2, 1.2) });
  for (const k of ['glass', 'condo', 'office']) m['tw_' + k] = S({ map: X('tw_' + k + '.jpg', true), roughnessMap: X('tw_' + k + '_r.jpg'), emissiveMap: X('tw_' + k + '_e.jpg', true), emissive: 0xffffff, emissiveIntensity: 0, roughness: 1, metalness: k === 'glass' ? .55 : 0, normalMap: k === 'condo' ? X('tw_condo_n.jpg') : null });
  m.steel = S({ roughness: .5, metalness: .25 }); m.white = S({ roughness: .45 }); m.fabric = S({ roughness: .9 }); m.gold = S({ roughness: .28, metalness: .85 }); m.tile = S({ map: X('tile.jpg', true), normalMap: X('tile_n.jpg'), roughness: .42 }); m.wood = S({ map: X('conc.jpg', true), roughness: .75 }); m.paint2 = S({ roughness: .4 }); m.water = S({ roughness: .04, metalness: .2 });
  m.bark = S({ map: X('bark.jpg', true), roughness: .95 });
  const leafy = (n, a) => patch(S({ map: X(n, true), alphaTest: a, side: T.DoubleSide, roughness: .7 }), s => { s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.4;\n#else\nfloat ph=0.;\n#endif\ntransformed.x+=sin(uT*1.3+ph+position.y*.8)*.05*max(0.,position.y-2.)*.4;transformed.z+=cos(uT*1.7+ph+position.x)*.035;') }, s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 geometryNormal=normal;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.05;') });
  m.leaf = leafy('leaf.png', .42); m.palmleaf = leafy('palm.png', .4); m.plant = S({ roughness: .7, side: T.DoubleSide });
  m.lamp = lampy(0xfff0d4, .2); m.bulb = lampy(0xffd9a0, .4); m.greenlit = lampy(0x18a56c, .1); m.water.color.setRGB(1, 1, 1);
  m.blob = new T.MeshBasicMaterial({ map: X('blob.png'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  m.pool = new T.MeshBasicMaterial({ map: X('pool.png'), color: 0xffcf94, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0, fog: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }) };
ENG.lights = n => { const m = ENG.m; m.shop.emissiveIntensity = n * 1.7; for (const k of ['glass', 'condo', 'office']) m['tw_' + k].emissiveIntensity = n * (k === 'glass' ? 1.1 : 1.7); m.sign.emissiveIntensity = n * 1.25; m.lamp.emissiveIntensity = .15 + n * 9; m.bulb.emissiveIntensity = .3 + n * 5; m.greenlit.emissiveIntensity = n * 1.3; m.head.emissiveIntensity = .5 + n * 9; m.tail.emissiveIntensity = .5 + n * 2.6; m.pool.opacity = n };
const NOSH = new Set(['face', 'head', 'tail', 'visor', 'trim', 'screen', 'amber', 'shade', 'paint_', 'road', 'pave', 'lamp', 'bulb', 'blob', 'grass', 'mirror', 'greenlit']);
ENG.noShadow = NOSH;
ENG.node = (pk, tint = {}, own = {}) => { const g = new T.Group(); for (const k in pk) { let m = own[k] || ENG.m[k]; if (tint[k]) { m = m.clone(); m.color.set(tint[k]).convertSRGBToLinear() } const o = new T.Mesh(pk[k], m); o.castShadow = !NOSH.has(k); o.receiveShadow = k !== 'shade'; o.name = k; g.add(o) } return g };
/* instanced set of one packed model */
ENG.Inst = class { constructor(pk, max, o = {}) { this.ms = []; this.n = 0; for (const k in pk) { const M = new T.InstancedMesh(pk[k], ENG.m[k], max); M.frustumCulled = false; M.castShadow = o.shadow !== false && !NOSH.has(k); M.receiveShadow = true; M.instanceMatrix.setUsage(T.DynamicDrawUsage); M.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); M.tint = !o.tint || o.tint.includes(k); M.count = 0; ENG.s.add(M); this.ms.push(M) } }
  begin() { this.n = 0 } add(m16, r, g, b) { const i = this.n++; for (const M of this.ms) { if (i >= M.instanceMatrix.count) { this.n--; return } M.instanceMatrix.array.set(m16, i * 16); if (M.tint) { const a = M.instanceColor.array; a[i * 3] = r; a[i * 3 + 1] = g; a[i * 3 + 2] = b } } }
  end() { for (const M of this.ms) { M.count = this.n; M.visible = this.n > 0; if (this.n) { M.instanceMatrix.updateRange.count = this.n * 16; M.instanceMatrix.needsUpdate = true; if (M.tint) { M.instanceColor.updateRange.count = this.n * 3; M.instanceColor.needsUpdate = true } } } } };
}
