// Balloon sculptures: every balloon is one quad, shaded as a sphere in WebGL2. No libraries.
// Elements with data-form say which sculpture stands there; the same balloons fly between them.
const Balloons = (() => {
  let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;       // also set when a device is too slow to animate
  const canvas = document.createElement('canvas');
  canvas.className = 'air';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl || new URLSearchParams(location.search).has('nogl')) { document.documentElement.classList.add('no-gl'); return { setPalette() {}, setWord() {}, start() {} }; }

  canvas.addEventListener('webglcontextlost', () => { canvas.remove(); document.documentElement.classList.add('no-gl'); });
  const small = innerWidth < 760;
  const LEAF = small ? 46 : 76, ROSE = small ? 18 : 28, G = small ? 190 : 330, N = G + LEAF + ROSE, BITS = 48, MAX = N * 2;
  const VS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D T; uniform vec2 V; uniform float S;
out vec2 q; flat out int id;
void main(){
  id = gl_InstanceID;
  vec2 c = vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4, gl_VertexID==2||gl_VertexID==4||gl_VertexID==5)*2.-1.;
  vec4 p = texelFetch(T, ivec2(id,0), 0);
  float e = S > .5 ? 1.75 : 1.4;
  q = c*e;
  vec2 o = p.xy + vec2(c.x,-c.y)*e*p.w;
  if (S > .5) o += vec2(p.w*.5, p.w*.75);
  gl_Position = vec4(o.x/V.x*2.-1., 1.-o.y/V.y*2., 0., 1.);
}`;
  const FS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D T; uniform float S;
in vec2 q; flat in int id; out vec4 O;
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
float box(vec3 R, vec3 L, vec3 X, vec2 s, float f){
  vec3 Y = cross(L,X); float k = dot(R,L); if (k <= 0.) return 0.;
  vec2 p = abs(vec2(dot(R,X),dot(R,Y))/k) - s;
  return (1.-smoothstep(-f,f,p.x))*(1.-smoothstep(-f,f,p.y));
}
const vec3 K = vec3(-.46,.68,.57);
vec3 env(vec3 R, float f){
  vec3 c = mix(vec3(.34,.22,.24), vec3(.10,.06,.08), smoothstep(-.9,-.02,R.y)); c = mix(c, vec3(.92,.86,.86), smoothstep(-.06,.75,R.y));
  vec3 X = normalize(cross(vec3(0,1,0),K));
  c += vec3(1.,.97,.93)*3.6*box(R,K,X,vec2(.30,.42),f);
  vec3 L2 = normalize(vec3(.9,.15,.25));
  c += vec3(1.,.9,.93)*1.1*box(R,L2,normalize(cross(vec3(0,1,0),L2)),vec2(.13,.75),f*1.6);
  return c;
}
void main(){
  vec4 p = texelFetch(T, ivec2(id,0), 0);
  if (S > .5) { float d = length(q)/1.75; float a = pow(1.-min(d,1.),2.)*.17*smoothstep(2.,14.,p.w); O = vec4(vec3(.16,.05,.14)*a, a); return; }
  if (p.w < .4) discard;
  vec4 m = texelFetch(T, ivec2(id,1), 0), n1 = texelFetch(T, ivec2(id,2), 0), n2 = texelFetch(T, ivec2(id,3), 0);
  float ca = cos(n2.z), sa = sin(n2.z);
  vec2 u = (m.a > 1.5 && m.a < 2.5 ? mat2(ca,sa,-sa,ca) : mat2(ca,-sa,sa,ca))*q;
  vec2 s = vec2(u.x/(.97+.08*u.y), u.y/1.06);
  float d = dot(s,s), w = fwidth(d), dy = fwidth(u.y);
  vec3 base = lin(m.rgb);
  if (m.a > 1.5) {
    float cov; vec3 nn, tone; float lift = 0.;
    if (m.a < 2.5) {                                    // eucalyptus leaf
      float y = clamp(u.y,-1.,1.), wd = .46*pow(max(1.-y*y,0.),.7)*(1.-.18*y);
      cov = (1.-smoothstep(-dy, dy, abs(u.x)-wd))*step(abs(u.y), 1.);
      float stem = 1.-smoothstep(.02-dy,.02+dy, max(abs(u.x)-.012, max(-u.y-1.12,u.y+.8)));
      cov = max(cov, stem);
      float side = u.x/max(wd,.05);
      nn = normalize(vec3(side*.55 + sign(u.x)*.22, -.25*y, 1.));
      tone = base*(1.+.35*(1.-smoothstep(.0,.05,abs(u.x))) - .12*smoothstep(.4,1.,abs(sin((u.y*2.+abs(u.x)*1.6)*9.)))*step(.04,abs(u.x)));
      lift = .16*(1.-side*side);
    } else {                                            // open rose: layered petals
      float rr = length(u), th = atan(u.y,u.x); cov = 0.; tone = base; nn = vec3(0,0,1);
      for (int l=0;l<4;l++) {
        float R = 1.-float(l)*.235, np = 5.-floor(float(l)*.5), ph = th*np*.5 + float(l)*1.9;
        float e = R*(.80+.20*pow(abs(cos(ph)),.6)), in1 = 1.-smoothstep(e-dy*1.2,e+dy*.4,rr);
        float t = clamp(rr/e,0.,1.);
        vec3 c = base*(.62+.5*t*t)*mix(vec3(1.,.66,.70),vec3(1.),t);
        c *= .86+.14*abs(cos(ph));
        tone = mix(tone, c, in1); cov = max(cov,in1);
        nn = mix(nn, normalize(vec3(u/rr*(t*.7-.25),1.)), in1); lift += in1*.12;
      }
    }
    if (cov < .02) discard;
    nn.xy = mat2(ca,sa,-sa,ca)*nn.xy;
    vec3 PP = vec3(p.x,-p.y,p.z); float ao = 1.;
    for (int i=0;i<6;i++){ float j = i<4 ? n1[i] : n2[i-4]; if (j < 0.) continue; vec4 b = texelFetch(T, ivec2(int(j),0), 0);
      vec3 D = vec3(b.x,-b.y,b.z)-(PP+vec3(q*p.w,p.w*lift)); float L = length(D)+.001; ao *= 1.-clamp(b.w*b.w/(L*L)*.62*smoothstep(1.7,.9,L/b.w),0.,.75); }
    vec3 c = tone*(.42*ao + .85*max(0.,dot(nn,K)*.8+.2)*mix(1.,ao,.6)) + .05*box(vec3(2.*nn.xy*nn.z,2.*nn.z*nn.z-1.),K,normalize(cross(vec3(0,1,0),K)),vec2(.5),.4);
    O = vec4(pow(clamp(c,0.,1.),vec3(.4545))*cov, cov); gl_FragDepth = .5-(p.z+lift*p.w)/6000.; return;
  }
  if (d > 1.) {
    vec2 k = u - vec2(0.,-1.06);                       // the knot
    float t = max(abs(k.x) - (.035 - k.y*.55), max(k.y-.04, -k.y-.15));
    float a = (1.-smoothstep(-.01,.02,t))*n2.w;
    if (a < .02) discard;
    O = vec4(pow(base*(.55+.5*k.x/.1),vec3(.4545))*a, a); gl_FragDepth = .5 - p.z/6000.; return;
  }
  float al = 1.-smoothstep(1.-w*1.3, 1., d);
  vec3 n = vec3(s, sqrt(1.-d));
  n.xy = mat2(ca,sa,-sa,ca)*n.xy;
  vec3 P = vec3(p.x,-p.y,p.z) + n*p.w, R = vec3(2.*n.z*n.x, 2.*n.z*n.y, 2.*n.z*n.z-1.);
  float ao = 1., sh = 1., hit = 0.; vec3 bleed = vec3(0), seen = vec3(0);
  for (int i=0;i<6;i++){
    float j = i<4 ? n1[i] : n2[i-4];
    if (j < 0.) continue;
    vec4 b = texelFetch(T, ivec2(int(j),0), 0); vec3 bc = lin(texelFetch(T, ivec2(int(j),1), 0).rgb);
    vec3 D = vec3(b.x,-b.y,b.z)-P; float L = length(D)+.001;
    float o = clamp((dot(n,D/L)*.85+.15)*b.w*b.w/(L*L), 0., .92);
    ao *= 1.-o; bleed += bc*o;
    float kb = dot(D,K); if (kb > 0.) sh *= mix(1., smoothstep(-.35,.45,(sqrt(max(L*L-kb*kb,0.))-b.w)/b.w), .8);
    float rb = dot(D,R); if (rb > 0.) { float h = (1.-smoothstep(.86,1.04, sqrt(max(L*L-rb*rb,0.))/b.w))*(1.-hit); hit += h; seen += h*bc*(.35+.5*smoothstep(-1.,1.,-D.y/L+.4)); }
  }
  float f = m.a;                                        // 0 latex, 1 chrome
  float nl = max(0., dot(n,K)*.72+.28), rim = 1.-n.z;
  vec3 amb = mix(vec3(.20,.13,.17), vec3(.47,.45,.47), n.y*.5+.5);
  vec3 dif = base*(amb*ao + vec3(.92,.89,.86)*nl*sh*mix(1.,ao,.35)) + base*bleed*.38;
  dif += base*base*rim*rim*.55*ao;
  vec3 e = mix(env(R, mix(.10,.035,f)), seen, hit*.9);
  float occ = mix(ao, 1., .35);
  float F = .045 + .5*pow(rim,4.);
  vec3 lat = dif*(1.-F*.6) + e*F*occ + vec3(1.,.98,.95)*.10*box(R,K,normalize(cross(vec3(0,1,0),K)),vec2(.5,.62),.35)*sh;
  vec3 chr = e*mix(base*1.35, vec3(1.), max(pow(rim,4.)*.6, smoothstep(1.2,3.,e.g)*.75))*occ + base*.12*(amb*ao+nl*sh);
  vec3 c = mix(lat, chr, f);
  c = c/(1.+max(max(c.r,c.g),c.b)*.12)*1.08;
  O = vec4(pow(clamp(c,0.,1.), vec3(.4545))*al, al);
  gl_FragDepth = .5 - (p.z + n.z*p.w)/6000.;
}`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
  const uV = gl.getUniformLocation(prog, 'V'), uS = gl.getUniformLocation(prog, 'S');
  gl.bindVertexArray(gl.createVertexArray());
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, MAX, 4, 0, gl.RGBA, gl.FLOAT, null);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const data = new Float32Array(MAX * 16);

  // ---- colour: main, second, light, metal, accent
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  let palette = ['#6a3270', '#cf8398', '#f4e8e1', '#e6bf74', '#c2a3c6'].map(hex);

  // ---- sculptures: each returns [{x,y,z,r,c,a}] in pixels inside its element
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const GREEN = ['#7f9481', '#5f7a66', '#fbd9d3'].map(hex);
  const paletteOf = c => c < 5 ? palette[c] : GREEN[c - 5], finish = c => c === 3 ? 1 : c < 5 ? 0 : c < 7 ? 2 : 3;
  const tint = () => { const k = rnd(); return k < .27 ? 0 : k < .5 ? 1 : k < .72 ? 2 : k < .86 ? 3 : 4; };
  const relax = (a, n = 30, gap = .9) => {
    a.forEach(p => { p.hx = p.x; p.hy = p.y; p.hz = p.z; });
    for (let k = 0; k < n; k++) for (let i = 0; i < a.length; i++) { const p = a[i];
      for (let j = i + 1; j < a.length; j++) { const o = a[j], m = (p.r + o.r) * gap, x = o.x - p.x, y = o.y - p.y; if (x > m || x < -m || y > m || y < -m) continue;
        const z = o.z - p.z, d = Math.hypot(x, y, z) || 1; if (d < m) { const f = (m - d) / d / (p.r + o.r); p.x -= x * f * o.r; p.y -= y * f * o.r; p.z -= z * f * o.r; o.x += x * f * p.r; o.y += y * f * p.r; o.z += z * f * p.r; } }
      p.x += (p.hx - p.x) * .04; p.y += (p.hy - p.y) * .04; p.z += (p.hz - p.z) * .06; }
    return a;
  };
  const spline = (pts, t) => { const n = pts.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, g = k => pts[Math.max(0, Math.min(n, k))], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
  // an organic garland along a path of [x, y, thickness]
  const garland = (pts, count, u) => { const a = [], len = [0]; let L = 0, q = spline(pts, 0);
    for (let i = 1; i <= 80; i++) { const p = spline(pts, i / 80); L += Math.hypot(p[0] - q[0], p[1] - q[1]) * (.35 + p[2] / u); len.push(L); q = p; }
    for (let i = 0; i < count; i++) { const want = (i + .5) / count * L; let k = 0; while (k < 79 && len[k + 1] < want) k++; const p = spline(pts, (k + (want - len[k]) / (len[k + 1] - len[k])) / 80);
      const s = rnd(), big = s < .13, r = u * (big ? .62 + rnd() * .22 : s < .55 ? .34 + rnd() * .14 : .15 + rnd() * .11) * (.55 + .45 * p[2] / u), th = rnd() * 6.28, m = p[2] * Math.sqrt(rnd()) * (big ? .45 : .95);
      a.push({ x: p[0] + Math.cos(th) * m, y: p[1] + Math.sin(th) * m, z: (big ? -.1 : .35) * p[2] + (rnd() - .3) * p[2] * .9, r, c: tint(), a: rnd() * 6.28, k: 0 }); }
    relax(a); const m = Math.round(count * .2);
    for (let i = 0; i < m; i++) { const t = (i + rnd()) / m, p = spline(pts, t), e = spline(pts, Math.min(1, t + .01)), dx = e[0] - p[0], dy = e[1] - p[1], d = Math.hypot(dx, dy) || 1, side = rnd() < .5 ? -1 : 1, nx = -dy / d * side, ny = dx / d * side, bloom = i % 3 === 0, out = bloom ? .1 + rnd() * .75 : 1.0 + rnd() * .3;
      const k = .6 + .4 * p[2] / u;
      if (bloom) a.push({ x: p[0] + nx * p[2] * out, y: p[1] + ny * p[2] * out, z: p[2] * 1.25, r: u * (.4 + rnd() * .2) * k, c: 7, a: rnd() * 6.28, k: 0 });
      else for (let j = 0; j < 2; j++) { const an = Math.atan2(-ny, nx) + Math.PI / 2 + (rnd() - .5) * 1.3; a.push({ x: p[0] + nx * p[2] * out + (rnd() - .5) * u * .5, y: p[1] + ny * p[2] * out + (rnd() - .5) * u * .5, z: -p[2] * .1 + rnd() * p[2] * .5, r: u * (.5 + rnd() * .28) * k, c: 5 + (rnd() < .5), a: an, k: 0 }); } }
    return a; };
  const column = (x, top, bottom, r, turn) => { const a = [], rows = Math.max(4, Math.round((bottom - top - r * 4.2) / (r * 1.42))), step = (bottom - top - r * 4.2) / rows;
    for (let i = 0; i < rows; i++) for (let k = 0; k < 4; k++) { const th = k * Math.PI / 2 + (i % 2) * Math.PI / 4 + .2, w = i < 2 ? 1.34 - i * .16 : 1, tw = ((k * 2 + (i % 2) - i * turn) % 8 + 8) % 8;
      a.push({ x: x + Math.cos(th) * r * .98 * w, y: bottom - r - i * step, z: Math.sin(th) * r * .98 * w, r: r * w * (.96 + rnd() * .06), c: tw < 2 ? 2 : tw < 4 ? 1 : 0, a: rnd() * 6, k: 0 }); }
    for (let k = 0; k < 8; k++) { const th = k * .785; a.push({ x: x + Math.cos(th) * r * 1.3, y: top + r * 3.9, z: Math.sin(th) * r * 1.3, r: r * .5, c: 3, a: 0, k: 0 }); }
    a.push({ x, y: top + r * 2.05, z: 0, r: r * 2.05, c: 2, a: 0, k: 0 });
    return a; };
  let word = 'OPEN';
  const forms = {
    cascade(w, h) { const m = w < 760, u = m ? w * .115 : Math.min(w, h * 1.6) * .062;
      return garland(m ? [[w * .34, h * .60, u * .7], [w * .62, h * .515, u * 1.0], [w * .92, h * .60, u * 1.35], [w * .93, h * .76, u * 1.6], [w * .66, h * .89, u * 1.7], [w * .2, h * .985, u * 1.7], [-w * .05, h * 1.0, u * 1.5]]
        : [[w * .69, h * .27, u * .5], [w * .715, h * .16, u * .8], [w * .80, h * .115, u * 1.1], [w * .90, h * .20, u * 1.35], [w * .955, h * .44, u * 1.45], [w * .90, h * .70, u * 1.75], [w * .74, h * .90, u * 2.0], [w * .55, h * 1.0, u * 1.6], [w * .42, h * 1.02, u * .9]], G, u); },
    entrance(w, h) { const m = w < 760, r = m ? w * .062 : Math.min(w * .027, h * .05), x = m ? w * .03 : w * .12, u = r * 1.9, n = G - 40;
      const top = h * .165, a = [...column(x, h * .34, h * .985, r, 1), ...column(w - x, h * .34, h * .985, r, -1)].slice(0, G - 60);
      return [...a, ...garland([[x - r, h * .40, u * .7], [x + r * .2, h * .24, u], [w * .3, top, u * 1.05], [w * .5, top - u * .5, u * .9], [w * .7, top, u * 1.05], [w - x - r * .2, h * .24, u], [w - x + r, h * .40, u * .7]], G - a.length, u)]; },
    word(w, h) { const t = document.createElement('canvas'), W = 420, H = Math.max(40, Math.round(W * h / w)), x = t.getContext('2d', { willReadFrequently: true }); t.width = W; t.height = H;
      let f = H * 1.05; const font = () => { x.font = `900 ${f}px "Arial Black","Lato",Arial,sans-serif`; }; font(); const s = word || ' '; const mw = x.measureText(s).width; if (mw > W * .9) { f *= W * .9 / mw; font(); }
      x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#000'; const b = x.measureText(s); x.lineWidth = f * .07; x.lineJoin = 'round'; x.strokeText(s, W / 2, H / 2 + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2); x.fillText(s, W / 2, H / 2 + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2);
      const px = x.getImageData(0, 0, W, H).data, F = new Float32Array(W * H), k = w / W, a = [];
      for (let i = 0; i < F.length; i++) F[i] = px[i * 4 + 3] > 120 ? 1e3 : 0;
      for (let y = 1; y < H; y++) for (let i = 1; i < W - 1; i++) { const o = y * W + i; F[o] = Math.min(F[o], F[o - 1] + 1, F[o - W] + 1, F[o - W - 1] + 1.41, F[o - W + 1] + 1.41); }
      for (let y = H - 2; y >= 0; y--) for (let i = W - 2; i > 0; i--) { const o = y * W + i; F[o] = Math.min(F[o], F[o + 1] + 1, F[o + W] + 1, F[o + W + 1] + 1.41, F[o + W - 1] + 1.41); }
      const cap = f * .13;
      for (let n = 0; n < G - 4; n++) { let best = 0, at = 0; for (let i = 0; i < F.length; i++) { const v = Math.min(F[i], cap) + ((i * 7919) % 97) / 260; if (v > best) { best = v; at = i; } }
        const r = Math.min(F[at], cap) * (.86 + rnd() * .14); if (r < f * .014) break; const cx = at % W, cy = (at / W) | 0, R = Math.ceil(r + cap + 2);
        for (let y = Math.max(0, cy - R); y < Math.min(H, cy + R); y++) for (let i = Math.max(0, cx - R); i < Math.min(W, cx + R); i++) { const v = Math.hypot(i - cx, y - cy) - r * .86; if (v < F[y * W + i]) F[y * W + i] = v; }
        a.push({ x: cx * k, y: cy * k, z: (rnd() - .5) * cap * k + (cap - r) * k * 1.1, r: Math.max(r * k * 1.16, 2.5), c: tint(), a: rnd() * 6, k: 0 }); }
      return a; },
    sizes(w, h) { const m = w < 760, out = []; const c = (x, y, n, u) => { for (let i = 0; i < n; i++) { const s = rnd(), th = rnd() * 6.28, d = u * (n < 20 ? 1.1 : 2.1) * Math.sqrt(rnd()); out.push({ x: x + Math.cos(th) * d, y: y + Math.sin(th) * d * .8, z: rnd() * u * 1.6, r: u * (s < .2 ? .8 : s < .6 ? .5 : .26), c: tint(), a: rnd() * 6, k: 0 }); } };
      const u = m ? w * .052 : Math.min(w * .03, h * .3); const f = m ? [.17, .5, .83] : [.13, .47, .82]; c(w * f[0], h * .74, 14, u * .72); c(w * f[1], h * .62, 40, u * .95); c(w * f[2], h * .48, 96, u * 1.18); return relax(out, 40); },
    swag(w, h) { const m = w < 760, u = m ? w * .085 : w * .036; return garland([[-w * .04, h * .15, u * 1.9], [w * .1, h * .5, u * 1.5], [w * .32, h * .72, u * .95], [w * .55, h * .6, u * .85], [w * .8, h * .42, u * 1.35], [w * 1.04, h * .02, u * 2.1]], m ? 150 : 260, u); }
  };

  // ---- the balloons
  const B = Array.from({ length: N }, (_, i) => ({ i, x: 0, y: 0, z: 0, r: 0, vx: 0, vy: 0, vz: 0, vr: 0, col: [1, 1, 1], f: 0, a: rnd() * 6, k: 0, kind: i < G ? 0 : i < G + LEAF ? 1 : 2, t: null, wait: 0, ph: rnd() * 6.28, soft: 1 }));
  const bits = [];
  let spots = [], now = -1, W = 0, H = 0, DPR = 1, lastY = scrollY, mouse = null, clock = 0, slow = 0, born = false, busy = 0, raf = 0;
  const order = B.slice();

  const build = () => {
    W = innerWidth; H = innerHeight; canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    spots = [...document.querySelectorAll('[data-form]')].map((el, i) => { seed = 11 + i * 97; const b = el.getBoundingClientRect(); return { el, w: b.width, h: b.height, pts: null, form: el.dataset.form }; });
    if (now >= 0) aim(now, true);
  };
  const points = s => s.pts || (seed = 4242, s.pts = forms[s.form](s.w, s.h));
  // send the balloons to sculpture k
  const aim = (k, still) => { const from = now; now = k; const p = points(spots[k]), s = spots[k].el.getBoundingClientRect();
    const by = [[], [], []]; p.forEach(t => by[t.c < 5 ? 0 : t.c < 7 ? 1 : 2].push(t));
    B.forEach((b, i) => { const t = by[b.kind][i - [0, G, G + LEAF][b.kind]]; b.t = t || null; if (b.y < -300) b.y = -80 - rnd() * 260; if (b.y > H + 300) b.y = H + 80 + rnd() * 260;
      if (still) { b.wait = 0; return; }
      if (from < 0) { b.x = s.left + (t ? t.x : 0); b.y = s.top + (t ? t.y : 0) + 30; b.z = t ? t.z : 0; b.r = 0; b.wait = b.kind ? 1.25 + rnd() * .5 : .1 + i / G * 1.05 + rnd() * .12; b.soft = 1; }
      else { const dx = b.x - W / 2, dy = b.y - H / 2, d = Math.hypot(dx, dy) || 1, f = 500 + rnd() * 900; b.vx += dx / d * f + (rnd() - .5) * 700; b.vy += dy / d * f * .7 - 300 - rnd() * 500; b.vz += (rnd() - .3) * 500; b.wait = .16 + rnd() * .38; b.soft = .12;
        if (b.r < 1 && t) { b.x = s.left + t.x + (rnd() - .5) * 200; b.y = H + 60 + rnd() * 200; b.z = t.z; } } });
    busy = 4; };
  const pick = () => { let best = -1, score = .12; spots.forEach((s, i) => { const b = s.el.getBoundingClientRect(), v = Math.max(0, Math.min(H, b.bottom) - Math.max(0, b.top)) / Math.min(H, b.height); if (v > score + (i === now ? -.18 : 0)) { score = v; best = i; } }); return best; };

  const pop = (b, big) => { const c = b.col; for (let i = 0; i < 14; i++) { const a = rnd() * 6.28, v = 160 + rnd() * 420; bits.push({ x: b.x + Math.cos(a) * b.r * .6, y: b.y + Math.sin(a) * b.r * .6, z: b.z + b.r, r: 2 + rnd() * 5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, vz: 0, col: i % 3 ? c : palette[3], f: i % 3 ? 0 : 1, a: 0, k: 0, life: 1.3, i: -1 }); }
    while (bits.length > BITS) bits.shift();
    B.forEach(o => { if (o === b) return; const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy) || 1, R = b.r * 5; if (d < R) { const f = (1 - d / R) * 650; o.vx += dx / d * f; o.vy += dy / d * f; } });
    b.r = 0; b.vr = 0; b.wait = 1; busy = 3; };

  const step = dt => { const s = spots[now], box = s && s.el.getBoundingClientRect(), dy = scrollY - lastY; lastY = scrollY; let move = 0;
    for (const b of B) { b.y -= dy * (b.t ? .9 + b.ph * .012 : .6);
      if (b.wait > 0) { b.wait -= dt; b.vx *= 1 - 1.6 * dt; b.vy *= 1 - 1.6 * dt; b.vz *= 1 - 2 * dt; b.vy -= 60 * dt; }
      else { const t = b.t; b.soft = Math.min(1, b.soft + dt * 1.1); const K = 95 * b.soft, D = 2 * Math.sqrt(K) * .62;
        const tx = t ? box.left + t.x + Math.sin(clock * .7 + b.ph) * 2 : b.x, ty = t ? box.top + t.y + Math.sin(clock * .9 + b.ph * 1.7) * 2.6 : b.y - 30, tz = t ? t.z : 0;
        b.vx += ((tx - b.x) * K - b.vx * D) * dt; b.vy += ((ty - b.y) * K - b.vy * D) * dt; b.vz += ((tz - b.z) * K - b.vz * D) * dt;
        b.vr += (((t ? t.r : 0) - b.r) * 120 - b.vr * 11) * dt; }
      if (mouse) { const dx = b.x - mouse.x, dyy = b.y - mouse.y, d = Math.hypot(dx, dyy) || 1, R = small ? 90 : 150; if (d < R) { const f = (1 - d / R) * 5200 * dt; b.vx += dx / d * f; b.vy += dyy / d * f; b.vz += f * .3; busy = Math.max(busy, 1); } }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r = Math.max(0, b.r + b.vr * dt);
      const sp = Math.hypot(b.vx, b.vy); move = Math.max(move, sp); const loose = Math.min(1, sp / 420);
      b.k += (loose - b.k) * Math.min(1, dt * 5); const ta = loose > .25 ? Math.max(-.7, Math.min(.7, b.vx * -.0012)) : (b.t ? b.t.a : 0); b.a += (ta - b.a) * Math.min(1, dt * 2.4);
      const c = paletteOf(b.t ? b.t.c : [0, 5, 7][b.kind]); for (let i = 0; i < 3; i++) b.col[i] += (c[i] - b.col[i]) * Math.min(1, dt * 5); b.f = b.kind ? b.kind + 1 : b.f + ((b.t && b.t.c === 3 ? 1 : 0) - b.f) * Math.min(1, dt * 5); }
    for (const b of bits) { b.life -= dt; b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt - dy; b.r *= 1 - .6 * dt; }
    while (bits.length && bits[0].life <= 0) bits.shift();
    return move; };

  const paint = list => { const L = list.filter(b => b.r > .5 && b.y > -b.r * 2.5 && b.y < H + b.r * 2 && b.x > -b.r * 2 && b.x < W + b.r * 2).sort((a, b) => a.z - b.z).slice(-MAX), n = L.length;
    for (let i = 0; i < n; i++) { const b = L[i], o = i * 4; data[o] = b.x; data[o + 1] = b.y; data[o + 2] = b.z; data[o + 3] = b.r;
      const c = MAX * 4 + o; data[c] = b.col[0]; data[c + 1] = b.col[1]; data[c + 2] = b.col[2]; data[c + 3] = b.f;
      const near = [-1, -1, -1, -1, -1, -1], dist = [1e9, 1e9, 1e9, 1e9, 1e9, 1e9];
      for (let j = 0; j < n; j++) { if (j === i) continue; const q = L[j]; if (q.f > 1.5) continue; const x = q.x - b.x, y = q.y - b.y, m = b.r + q.r * 2; if (x > m || x < -m || y > m || y < -m) continue; const d = Math.hypot(x, y, q.z - b.z) / q.r - (q.z - b.z) / q.r * .35;
        if (d < dist[5]) { let k = 5; while (k > 0 && dist[k - 1] > d) { dist[k] = dist[k - 1]; near[k] = near[k - 1]; k--; } dist[k] = d; near[k] = j; } }
      const e = MAX * 8 + o, g = MAX * 12 + o; data[e] = near[0]; data[e + 1] = near[1]; data[e + 2] = near[2]; data[e + 3] = near[3]; data[g] = near[4]; data[g + 1] = near[5]; data[g + 2] = b.a; data[g + 3] = b.k; }
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!n) return;
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAX, 4, gl.RGBA, gl.FLOAT, data);
    gl.uniform2f(uV, W, H); gl.disable(gl.DEPTH_TEST); gl.uniform1f(uS, 1); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
    gl.enable(gl.DEPTH_TEST); gl.uniform1f(uS, 0); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n); };

  // reduced motion: every sculpture simply stands finished in its place
  const still = () => { const all = []; for (const s of spots) { const b = s.el.getBoundingClientRect(); if (b.bottom < -200 || b.top > H + 200) continue; for (const t of points(s)) all.push({ x: b.left + t.x, y: b.top + t.y, z: t.z, r: t.r, col: paletteOf(t.c), f: finish(t.c), a: t.a, k: 0 }); } paint(all); };

  let last = 0, skip = false;
  const loop = ms => { raf = requestAnimationFrame(loop); const gap = (ms - last) / 1000;
    if (busy <= 0) { skip = !skip; if (skip && scrollY === lastY) return; }
    last = ms; if (gap > 1) { lastY = scrollY; }
    const k = pick(); if (k >= 0 && k !== now) aim(k);
    if (now < 0) return;
    let t = Math.min(gap, .05); clock += t; busy -= t;
    const n = t > .02 ? 2 : 1; let m = 0; for (let i = 0; i < n; i++) m = step(t / n); if (m > 60) busy = Math.max(busy, .5);
    paint(bits.length ? B.concat(bits) : B);
    if (busy > 0 && gap > .03) {
      slow += gap > .12 ? 15 : 1;
      if (slow > 45) {
        slow = 0;
        if (DPR > 1) { DPR = Math.max(1, DPR * .75); canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR); }
        else if (gap > .06) rest();
      }
    } else if (busy > 0) slow = Math.max(0, slow - 1); };
  const rest = () => { calm = true; cancelAnimationFrame(raf); addEventListener('scroll', () => requestAnimationFrame(still), { passive: true }); still(); };
  const wake = () => { if (calm) return requestAnimationFrame(still); busy = Math.max(busy, 1); };

  return {
    start() {
      if (canvas.isConnected) { now = -1; build(); return wake(); }
      document.body.prepend(canvas); DPR = small ? Math.min(devicePixelRatio || 1, 1.75) : Math.max(1.5, Math.min(devicePixelRatio || 1, 2)); build();
      let rw = W; addEventListener('resize', () => { if (innerWidth === rw && Math.abs(innerHeight - H) < 140) return; rw = innerWidth; build(); wake(); });
      if (document.fonts) document.fonts.ready.then(() => { const h = spots.map(s => s.w + 'x' + s.h).join(); const n = spots.map(s => { const b = s.el.getBoundingClientRect(); return b.width + 'x' + b.height; }).join(); if (h !== n) build(); wake(); });
      if (calm) return rest();
      addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mouse = { x: e.clientX, y: e.clientY }; }, { passive: true });
      document.addEventListener('pointerleave', () => { mouse = null; });
      addEventListener('click', e => { if (e.target.closest('a,button,input,select,textarea,label,summary,form')) return; let hit = null; for (const b of B) if (!b.kind && b.r > 5 && Math.hypot(b.x - e.clientX, b.y - e.clientY) < b.r && (!hit || b.z > hit.z)) hit = b; if (hit) pop(hit); });
      document.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); if (!document.hidden && !calm) { last = performance.now(); raf = requestAnimationFrame(loop); } });
      raf = requestAnimationFrame(t => { last = t; raf = requestAnimationFrame(loop); });
    },
    setPalette(list) { palette = list.map(hex); wake(); },
    setWord(w) { word = w; spots.forEach((s, i) => { if (s.form === 'word') { s.pts = null; if (!calm && i === now) { aim(i, true); B.forEach(b => { b.vx += (rnd() - .5) * 900; b.vy += (rnd() - .5) * 900; b.soft = .25; }); busy = 3; } } }); wake(); },
    debug: () => ({ now, live: B.filter(b => b.r > 1).length, DPR })
  };
})();
