(() => {
  'use strict';
  const page = document.querySelector('[data-pilot]');
  if (!page) return;
  const canvas = page.querySelector('canvas'), image = page.querySelector('img');
  const status = page.querySelector('[role=status]'), buttons = [...page.querySelectorAll('button[data-action]')];
  const control = key => buttons.find(b => b.dataset.action === key);
  const W = 13.12, D = 17.79, BASE = 1.65;
  const home = {yaw: .19, pitch: .63, range: 24};
  const target = {...home}, view = {...home};
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => a.map(x => x / Math.hypot(...a));
  let lite = matchMedia('(max-width: 700px), (pointer: coarse)').matches;
  let gl, stopped = false, drawId = 0, last = 0, count, camera, scale, gpu;
  const vs = `#version 300 es
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    uniform mat4 worldToCamera;
    uniform vec2 scale;
    out vec3 n;
    out float height;
    out float depth;
    void main() {
      vec3 p = (worldToCamera * vec4(position,1.)).xyz;
      gl_Position = vec4(scale*p.xy, 1.002*p.z-.40, p.z);
      depth = p.z;
      n = normal;
      height = position.y + 1.65;
    }`;
  const fs = `#version 300 es
    precision mediump float;
    in vec3 n;
    in float height;
    in float depth;
    out vec4 color;
    void main() {
      vec3 N = normalize(n);
      vec3 grass = vec3(.34,.44,.28);
      vec3 rock = vec3(.59,.51,.39);
      vec3 alpine = vec3(.79,.76,.69);
      vec3 ground = mix(grass,rock,smoothstep(2.15,3.8,height));
      ground = mix(ground,alpine,smoothstep(3.55,4.35,height)*.78);
      ground = mix(ground,rock,(1.-smoothstep(.38,.93,N.y))*.46);
      float sun = max(dot(N,normalize(vec3(-.52,.68,.43))),0.);
      vec3 lit = ground*(.42+.78*sun)+vec3(.035,.05,.07)*(1.-sun);
      color = vec4(mix(lit,vec3(.147,.216,.271),smoothstep(20.,51.,depth)*.45),1.);
    }`;

  function compile(kind, code) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, code); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error('Terrain shader failed');
    return shader;
  }
  async function loadMesh() {
    const size = lite ? 129 : 257;
    const raw = await fetch(new URL(`dem-${size}.bin`, new URL(page.dataset.dem, document.baseURI)));
    if (!raw.ok) throw Error('Missing DEM');
    const data = await raw.arrayBuffer();
    if (data.byteLength !== size * size * 2) throw Error('Incorrect DEM size');
    if (stopped) return;
    const samples = new DataView(data);
    const h = (x,y) => samples.getUint16(2*(y*size+x), true) / 1000;
    for (let k=0;k<data.byteLength;k+=2) {
      const sample = samples.getUint16(k, true);
      if (sample < 1600 || sample > 4500) throw Error('Incorrect DEM elevation');
    }
    const grid = new Float32Array(size*size*6), indices = new Uint32Array((size-1)**2*6);
    let p=0, j=0;
    for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
      const a=Math.max(0,x-1), b=Math.min(size-1,x+1), c=Math.max(0,y-1), d=Math.min(size-1,y+1);
      const n = unit([-(h(b,y)-h(a,y))*(size-1)/((b-a)*W),1,-(h(x,d)-h(x,c))*(size-1)/((d-c)*D)]);
      grid.set([(x/(size-1)-.5)*W,h(x,y)-BASE,(y/(size-1)-.5)*D,...n],p); p+=6;
      if (x<size-1 && y<size-1) {
        const i=y*size+x;
        indices.set([i,i+size,i+1,i+1,i+size,i+size+1],j); j+=6;
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gpu.vertices);
    gl.bufferData(gl.ARRAY_BUFFER,grid,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gpu.indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    count=indices.length;
  }

  function redraw(time) {
    drawId=0;
    if (stopped || !count || canvas.hidden) return;
    const advance = motion.matches ? 1 : 1-Math.exp(-(last ? Math.min(time-last,50) : 16)/62);
    last=time;
    let moving=false;
    for (const key of Object.keys(view)) {
      const delta=target[key]-view[key];
      view[key] += Math.abs(delta)<.001 ? delta : delta*advance;
      moving ||= view[key] !== target[key];
    }
    const width=canvas.clientWidth, height=canvas.clientHeight, dpr=Math.min(devicePixelRatio,lite?1:1.75);
    if (!width || !height) return;
    const rw=Math.round(width*dpr), rh=Math.round(height*dpr);
    if (canvas.width!==rw || canvas.height!==rh) { canvas.width=rw; canvas.height=rh; }
    gl.viewport(0,0,rw,rh);
    const {yaw,pitch} = view;
    const F = [-Math.sin(yaw)*Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw)*Math.cos(pitch)];
    const R = [Math.cos(yaw),0,-Math.sin(yaw)], U = cross(R,F);
    gl.uniformMatrix4fv(camera,false,[R[0],U[0],F[0],0, R[1],U[1],F[1],0, R[2],U[2],F[2],0,
                                     0,-.8*U[1],view.range-.8*F[1],1]);
    const aspect=rw/rh;
    const fovScale = aspect < 1.25 ? 2.03 : 2.4;
    gl.uniform2f(scale,fovScale/Math.max(1,aspect),fovScale*Math.min(1,aspect));
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
    if (moving) kick(); else last=0;
  }
  function kick() { if (!drawId && !stopped) drawId=requestAnimationFrame(redraw); }
  function fail() {
    stopped=true;
    canvas.hidden=true; image.hidden=false;
    buttons.forEach(b => b.disabled=true);
    status.textContent=page.dataset.failure;
  }
  function update() {
    const top=target.pitch>1.5;
    control('top').setAttribute('aria-pressed',String(top));
    control('lite').setAttribute('aria-pressed',String(lite));
    control('zoomIn').disabled=target.range<=10;
    control('zoomOut').disabled=target.range>=46;
    status.textContent=lite?page.dataset.liteReady:page.dataset.ready;
    kick();
  }
  async function toggleLite() {
    lite=!lite;
    control('lite').disabled=true;
    try { await loadMesh(); if (!stopped) { control('lite').disabled=false; update(); } }
    catch { fail(); }
  }

  async function init() {
    try {
      gl=canvas.getContext('webgl2',{alpha:false, antialias:!lite, powerPreference:'low-power'});
      if (!gl) return fail();
      canvas.addEventListener('webglcontextlost',fail);
      const program=gl.createProgram(), vert=compile(gl.VERTEX_SHADER,vs), frag=compile(gl.FRAGMENT_SHADER,fs);
      gl.attachShader(program,vert); gl.attachShader(program,frag); gl.linkProgram(program);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('Terrain program failed');
      gl.useProgram(program); gl.deleteShader(vert); gl.deleteShader(frag);
      camera=gl.getUniformLocation(program,'worldToCamera'); scale=gl.getUniformLocation(program,'scale');
      gpu={vertices:gl.createBuffer(),indices:gl.createBuffer()};
      await loadMesh();
      if (stopped) return;
      for (let i=0;i<2;i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12); }
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(.147,.216,.271,1);
      canvas.hidden=false; image.hidden=true;
      buttons.forEach(b=>b.disabled=false);
      new ResizeObserver(kick).observe(canvas);
      update();
    } catch { fail(); }
  }

  page.addEventListener('click', event => {
    const b=event.target.closest('button[data-action]');
    if (!b || b.disabled || stopped) return;
    switch (b.dataset.action) {
      case 'rotateLeft': target.yaw-=.30; break;
      case 'rotateRight': target.yaw+=.30; break;
      case 'zoomIn': target.range=clamp(target.range/1.26,10,46); break;
      case 'zoomOut': target.range=clamp(target.range*1.26,10,46); break;
      case 'top': target.pitch=target.pitch>1.5?home.pitch:1.56; break;
      case 'reset': Object.assign(target,home); break;
      case 'lite': toggleLite(); return;
    }
    update();
  });
  let pointer;
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button!==0) return;
    pointer=[e.clientX,e.clientY];
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointer || !e.isPrimary || stopped) return;
    target.yaw+=(e.clientX-pointer[0])*.008;
    if (e.pointerType==='mouse') target.pitch=clamp(target.pitch+(e.clientY-pointer[1])*.006,.22,1.56);
    pointer=[e.clientX,e.clientY]; update();
  });
  canvas.addEventListener('lostpointercapture', () => { pointer=null; });
  init();
})();
