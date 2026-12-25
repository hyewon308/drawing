/* navhooe — fixed, looping liquid background. No third-party runtime required. */
(() => {
  'use strict';

  const scene = document.getElementById('liquid-background');
  const canvas = document.getElementById('liquid-canvas');
  if (!scene || !canvas) return;

  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Start immediately, with gentler motion when requested by the device.
  const state = { speed: 1, distortion: 0.78 };
  function motionSettings() {
    state.speed = motionPreference.matches ? 0.35 : 1;
    state.distortion = motionPreference.matches ? 0.48 : 0.78;
  }
  motionSettings();
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const loopDuration = 48;
  let gl, program, buffer, vertex, fragment, uniforms;
  let ready = false;
  let unavailable = false;
  let disposed = false;
  let suspended = false;
  let raf = 0;
  let previousTime = 0;
  let lastDraw = 0;
  let elapsed = 0;

  // Locally sampled pixels break up in discrete beats on a separate transparent layer.
  const pitch = 24, beat = 145;
  const tiles = new Map();
  let previous, pen, lastPoint, pulse = 0;
  const dust = document.createElement('canvas');
  dust.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none';
  scene.append(dust);
  const dots = dust.getContext('2d');
  // Capture a tiny copy immediately after drawing, before WebGL discards the frame.
  const sampler = document.createElement('canvas');
  const picker = sampler.getContext('2d',{willReadFrequently:true});
  let palette, sampledAt = -Infinity, requested = false;
  function captureColors() {
    const w = sampler.width = Math.min(180, Math.ceil(scene.clientWidth/9));
    const h = sampler.height = Math.min(120, Math.ceil(scene.clientHeight/9));
    if (!w || !h) return;
    if (ready) picker.drawImage(canvas,0,0,w,h);
    else {
      // Recreate the fallback CSS ellipse for browsers without WebGL.
      picker.scale(.65*w*Math.SQRT2,.57*h*Math.SQRT2);
      const x=Math.SQRT1_2, y=.43/(.57*Math.SQRT2);
      const g=picker.createRadialGradient(x,y,0,x,y,1);
      ['#aaa5e8','#a5e1ea','#4e83dc','#22a657','#7744b0','#18151e'].forEach((c,i)=>g.addColorStop([0,.26,.39,.44,.49,.61][i],c));
      picker.fillStyle=g;
      picker.fillRect(0,0,2,2);
    }
    palette=picker.getImageData(0,0,w,h).data;
    sampledAt=performance.now();
    requested=false;
  }
  function pickNearby(x,y,tx,ty) {
    const w=sampler.width, h=sampler.height;
    const index=(u,v)=>4*(Math.max(0,Math.min(w-1,Math.floor(u*w/dust.width)))+
      w*Math.max(0,Math.min(h-1,Math.floor(v*h/dust.height))));
    const origin=index(tx,ty);
    let best=-1, chosen=origin;
    for (let n=0;n<5;n++) {
      const a=Math.random()*2*Math.PI, r=32+Math.random()*105;
      const i=index(x+r*Math.cos(a),y+r*Math.sin(a));
      const diff=Math.abs(palette[i]-palette[origin])+Math.abs(palette[i+1]-palette[origin+1])+Math.abs(palette[i+2]-palette[origin+2]);
      const score=Math.random()*(25+Math.min(200,diff));
      if(score>best){best=score; chosen=i;}
    }
    return 'rgb('+palette[chosen]+','+palette[chosen+1]+','+palette[chosen+2]+')';
  }
  function stopDust() {
    requested = false;
    clearTimeout(pulse);
    pulse = 0;
    tiles.clear();
    previous = null;
    dust.style.display = 'none';
    if (!finger && dust.parentNode === touchLayer) scene.insertBefore(dust,paper);
  }
  function scatter(x,y,now) {
    const angle = Math.random()*Math.PI*2;
    const radius = Math.random()*46;
    const col = Math.floor((x+radius*Math.cos(angle))/pitch);
    const row = Math.floor((y+radius*Math.sin(angle))/pitch);
    const key = col+','+row;
    const old = tiles.get(key);
    if (old && now-old.time < beat) return;
    tiles.set(key,{color:pickNearby(x,y,col*pitch+12,row*pitch+12),x:col*pitch,y:row*pitch,time:now,seed:Math.floor(Math.random()*16)});
  }
  function redraw() {
    const now = performance.now();
    let next = 32;
    dots.clearRect(0,0,dust.width,dust.height);

    for (const [key,p] of tiles) {
      const age = now-p.time, stage = Math.floor(age/beat);
      if (stage>=6) { tiles.delete(key); continue; }
      next = Math.min(next,beat-age%beat);
      dots.fillStyle = p.color;
      dots.globalAlpha = Math.min(1,(6*beat-age)/(4.5*beat));
      if (stage < 2) {
        dots.fillRect(p.x+1,p.y+1,22,22);
        continue;
      }
      // Four quarters snap outwards, then drop away in a seeded order.
      const size = [0,0,10,8,6,4][stage];
      for (let k=0;k<6-stage;k++) {
        const quadrant = (k*3+p.seed)%4;
        const dx = quadrant%2 ? 1 : -1, dy = quadrant<2 ? -1 : 1;
        const jump = (stage-2)*(5+(p.seed+k)%4);
        dots.fillRect(p.x+12+dx*(6+jump)-size/2,p.y+12+dy*(6+jump)-size/2,size,size);
      }
    }
    if (!tiles.size) {stopDust();return;}
    pulse = setTimeout(redraw,Math.max(16,Math.ceil(next)));
  }
  function leavePixels(x,y,now) {
    const w = scene.clientWidth, h = scene.clientHeight;
    if (!w || !h) return;
    if (dust.width !== w) dust.width = w;
    if (dust.height !== h) dust.height = h;
    if (!palette || now-sampledAt>90) {
      if (!ready) captureColors();
      else if (!palette || now-sampledAt>450) { requested=true; draw(); }
      else requested=true;
    }
    if (!palette) return;
    const a = previous || {x,y};
    const length = Math.hypot(x-a.x,y-a.y);
    if (previous && length<16) return;
    const steps = Math.min(160,Math.max(1,Math.floor(length/16)));
    for(let i=1;i<=steps;i++) scatter(a.x+(x-a.x)*i/steps,a.y+(y-a.y)*i/steps,now);
    previous = {x,y};
    dust.style.display = 'block';
    clearTimeout(pulse);
    redraw();
  }
  const paper = document.createElement('canvas');
  paper.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none';
  scene.append(paper);
  const ink = paper.getContext('2d');
  const inkHold = 3300, inkFade = 1700; // milliseconds per segment
  const inkLifetime = inkHold + inkFade;
  let strokes = [], inkFrame = 0;
  const excluded = 'a,button,input,select,textarea,label,dialog,img,video,iframe,[contenteditable],.reading-sheet,.art-card,.journal-card,.journal-toolbar,.entry-body';
  function freeSpace(target) {
    return target instanceof Element && !target.closest(excluded) &&
      !document.querySelector('dialog[open]') && !/^(H[1-6]|P|SPAN|TIME|STRONG|SMALL)$/.test(target.tagName);
  }
  function endPen() {
    pen = lastPoint = previous = null;
  }
  function clearEffects() {
    finishTouch(true);
    endPen();
    stopDust();
    strokes = [];
    cancelAnimationFrame(inkFrame);
    inkFrame = 0;
    paper.style.display = 'none';
  }
  function paint(now) {
    inkFrame = 0;
    strokes = strokes.filter(s => now-s.t < inkLifetime);
    ink.clearRect(0, 0, paper.width, paper.height);
    if (!strokes.length) { paper.style.display = 'none'; return; }
    ink.lineCap = 'round';
    ink.strokeStyle = '#fff';
    for (const s of strokes) {
      const a = Math.min(1, (inkLifetime - now + s.t) / inkFade);
      ink.globalAlpha = a;
      ink.lineWidth = 5*a;
      ink.beginPath();
      ink.moveTo(s.x, s.y);
      ink.lineTo(s.u, s.v);
      ink.stroke();
    }
    inkFrame = requestAnimationFrame(paint);
  }
  function startPen(e) {
    if (!ink || e.pointerType === 'touch' || !e.isPrimary || e.button !== 0 ||
        e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || !freeSpace(e.target)) return;
    if (e.target.closest('.site-header,.site-footer,.entry-trail,.entry-nav,.page-intro')) return;
    e.preventDefault();
    stopDust();
    previous = null;
    pen = e.pointerId;
    lastPoint = {x:e.clientX, y:e.clientY};
  }
  function interact(e) {
    if (e.pointerType === 'touch' || !e.isPrimary) return;
    const x = e.clientX, y = e.clientY, now = performance.now();
    if (pen === e.pointerId && !(e.buttons & 1)) endPen();
    if (!freeSpace(e.target)) { lastPoint = previous = null; return; }
    if (pen === e.pointerId) {
      if (lastPoint) {
        const scale = Math.min(devicePixelRatio || 1, 2);
        if (paper.style.display === 'none') {
          paper.width = Math.ceil(scene.clientWidth*scale);
          paper.height = Math.ceil(scene.clientHeight*scale);
          ink.setTransform(scale,0,0,scale,0,0);
          paper.style.display = 'block';
        }
        strokes.push({...lastPoint, u:x, v:y, t:now});
        if (!inkFrame) inkFrame = requestAnimationFrame(paint);
      }
      lastPoint = {x,y};
      return;
    }
    if (e.buttons || suspended || (!ready && !unavailable)) { previous = null; return; }
    if (dots && picker) leavePixels(x,y,now);
  }
  // A native pan cancels pointer events. Passive touch events keep following the
  // finger while the browser scrolls, without capturing taps, links or pinches.
  const touchLayer = document.createElement('div');
  touchLayer.className = 'touch-effects';
  touchLayer.setAttribute('aria-hidden', 'true');
  const face = document.createElement('span');
  face.className = 'touch-face';
  touchLayer.append(face);
  document.body.append(touchLayer);
  let finger = null, touchFrame = 0;

  function finishTouch(cancel = false) {
    cancelAnimationFrame(touchFrame);
    touchFrame = 0;
    if (finger && finger.active) {
      face.classList.remove('is-swiping');
      previous = null;
      resetPointer();
    }
    finger = null;
    if ((cancel || !tiles.size) && dust.parentNode === touchLayer) stopDust();
  }

  function startTouch(e) {
    if (e.touches.length !== 1 || suspended || document.hidden ||
        (window.visualViewport && window.visualViewport.scale > 1.01) ||
        e.target.closest('input,textarea,select,button:not(.image-button),dialog,[contenteditable]') ||
        document.querySelector('dialog[open]')) {
      finishTouch(true);
      return;
    }
    const t = e.touches[0];
    finger = {id:t.identifier, x:t.clientX, y:t.clientY, active:false};
  }

  function paintTouch() {
    touchFrame = 0;
    if (!finger || !finger.active || suspended || document.hidden) return;
    // Lift the face just above the fingertip, keeping it inside the viewport.
    const x = Math.round(Math.max(16,Math.min(finger.x,scene.clientWidth-16)));
    const y = Math.round(Math.max(16,Math.min(finger.y-50,scene.clientHeight-16)));
    face.style.transform = 'translate3d('+(x-16)+'px,'+(y-16)+'px,0)';
    face.classList.add('is-swiping');
    if (dots && picker) leavePixels(x,y,performance.now());
  }

  function moveTouch(e) {
    if (!finger) return;
    const t = e.touches[0];
    if (e.touches.length !== 1 || t.identifier !== finger.id) {
      finishTouch(true);
      return;
    }
    if (!finger.active) {
      if (Math.hypot(t.clientX-finger.x,t.clientY-finger.y) < 8) return;
      finger.active = true;
      previous = null;
      // Keep the trail visible across the gallery and solid reading panels.
      if (dust.parentNode !== touchLayer) {
        stopDust();
        touchLayer.insertBefore(dust,face);
      }
    }
    finger.x = t.clientX;
    finger.y = t.clientY;
    if (!touchFrame) touchFrame = requestAnimationFrame(paintTouch);
  }

  function releaseTouch() {
    // Even a very short flick can start and finish between two frames.
    if (touchFrame) {
      cancelAnimationFrame(touchFrame);
      paintTouch();
    }
    finishTouch();
  }

  function viewportChanged() {
    // Safari resizes the viewport as its toolbar retracts during a swipe.
    if (!finger && dust.parentNode !== touchLayer) clearEffects();
  }

  const effects = new AbortController();
  const listen = (type,fn) => window.addEventListener(type,fn,{signal:effects.signal});
  listen('pointerdown',startPen);
  listen('pointermove',interact);
  const endPointer = e => { if (e.pointerType !== 'touch') endPen(); };
  listen('pointerup',endPointer);
  listen('pointercancel',endPointer);
  listen('blur',clearEffects);
  listen('scroll',viewportChanged);
  listen('resize',()=>{palette=null; viewportChanged();});
  const passive = { passive:true, signal:effects.signal };
  window.addEventListener('touchstart',startTouch,passive);
  window.addEventListener('touchmove',moveTouch,passive);
  window.addEventListener('touchend',releaseTouch,passive);
  window.addEventListener('touchcancel',()=>finishTouch(true),passive);

  function stopFrame() {
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    previousTime = 0;
    lastDraw = 0;
  }

  function showFallback() {
    palette=null;
    ready = false;
    unavailable = true;
    stopFrame();
    canvas.style.opacity = '0';
    scene.classList.add('is-fallback');
  }

  const vertexSource=`
    attribute vec2 aPosition;
    void main(){gl_Position=vec4(aPosition,0.0,1.0);}
  `;
  const fragmentSource=`
    #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
    #else
      precision mediump float;
    #endif
    uniform vec2 uResolution;
    uniform vec2 uPointer;
    uniform float uTime;
    uniform float uDistortion;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      vec2 w=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),w.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),w.x),w.y);
    }
    float smoothUnion(float a,float b,float k){
      float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0);
      return mix(b,a,h)-k*h*(1.0-h);
    }
    void main(){
      vec2 uv=gl_FragCoord.xy/uResolution;
      vec2 p=(gl_FragCoord.xy-0.5*uResolution)/uResolution.y;
      float t=6.28318530718*uTime/48.0;
      vec2 q=p;
      q.x+=uDistortion*(0.17*sin(p.y*3.3+t+2.4192)+0.1*cos(p.x*2.3-p.y*1.7-t-1.728));
      q.y+=uDistortion*(0.14*sin(p.x*3.9+t+2.7648)+0.09*cos(p.y*3.8-p.x*1.2+t+2.0736));
      q+=uPointer*0.04;
      vec2 orbitA=vec2(0.72576+0.8*(cos(t)-1.0),0.7+0.8*sin(t));
      vec2 orbitB=vec2(4.0+0.7*sin(t),-0.62208+0.7*(cos(t)-1.0));
      q+=uDistortion*0.17*vec2(noise(p*2.8+orbitA)-0.5,noise(p*2.4+orbitB)-0.5);
      vec2 a=vec2(0.18+0.12*sin(t+2.10816),0.05+0.10*cos(t+1.69344));
      vec2 b=vec2(-0.63+0.12*cos(t+1.58976),-0.17+0.08*sin(t+2.592));
      vec2 c=vec2(0.81+0.10*cos(t+2.2464),-0.12+0.11*sin(t+1.48608));
      float da=length((q-a)*vec2(0.79,1.22))-0.44;
      float db=length((q-b)*vec2(0.95,1.22))-0.34;
      float dc=length((q-c)*vec2(1.06,1.16))-0.31;
      float d=smoothUnion(smoothUnion(da,db,0.26),dc,0.24);
      d+=uDistortion*0.045*sin(q.x*5.5-q.y*2.0+t+1.86624);
      vec3 color=vec3(0.071,0.078,0.077);
      color=mix(color,vec3(0.18,0.09,0.28),1.0-smoothstep(0.13,0.27,d));
      color=mix(color,vec3(0.45,0.24,0.69),1.0-smoothstep(0.055,0.135,d));
      color=mix(color,vec3(0.06,0.65,0.23),1.0-smoothstep(0.018,0.070,d));
      color=mix(color,vec3(0.20,0.40,0.85),1.0-smoothstep(-0.034,0.026,d));
      color=mix(color,vec3(0.57,0.87,0.88),1.0-smoothstep(-0.101,-0.033,d));
      vec3 inner=mix(vec3(0.65,0.63,0.91),vec3(0.44,0.65,0.89),0.5+0.5*sin(q.x*2.0+q.y*2.0+t+0.82944));
      color=mix(color,inner,1.0-smoothstep(-0.21,-0.103,d));
      float grain=(hash(gl_FragCoord.xy)-0.5)*0.043;
      color+=grain;
      color*=1.0-0.13*dot(uv-0.5,uv-0.5);
      gl_FragColor=vec4(clamp(color,0.0,1.0),1.0);
    }
  `;


  function compile(type, source) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('Shader allocation failed');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      throw new Error('Shader compilation failed');
    }
    return shader;
  }

  function draw() {
    if (!ready || disposed || gl.isContextLost()) return;
    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform2f(uniforms.pointer, pointer.x, pointer.y);
    gl.uniform1f(uniforms.time, elapsed);
    gl.uniform1f(uniforms.distortion, state.distortion);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if(requested) captureColors();
  }

  function resize() {
    if (!ready || disposed || suspended) return;
    const rect = scene.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const scale = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(1050000 / (rect.width * rect.height)));
    const width = Math.max(1, Math.round(rect.width * scale));
    const height = Math.max(1, Math.round(rect.height * scale));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    gl.viewport(0, 0, width, height);
    draw();
  }

  function tick(now) {
    raf = 0;
    if (disposed || suspended || !ready || document.hidden) return;
    if (!scene.isConnected || !canvas.isConnected) {
      cleanup();
      return;
    }
    if (previousTime) elapsed = (elapsed + Math.min((now - previousTime) / 1000, 0.1) * state.speed) % loopDuration;
    previousTime = now;
    pointer.x += (pointer.tx - pointer.x) * 0.035;
    pointer.y += (pointer.ty - pointer.y) * 0.035;
    if (now - lastDraw >= 1000 / 30) {
      draw();
      lastDraw = now;
    }
    raf = window.requestAnimationFrame(tick);
  }

  function sync() {
    if (document.hidden) clearEffects();
    stopFrame();
    if (ready && !document.hidden && !suspended && !disposed) {
      raf = window.requestAnimationFrame(tick);
    }
  }

  function movePointer(event) {
    if (event.pointerType === 'touch') return;
    const rect = scene.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointer.tx = Math.max(-0.5, Math.min(0.5, (event.clientX - rect.left) / rect.width - 0.5));
    pointer.ty = Math.max(-0.5, Math.min(0.5, 0.5 - (event.clientY - rect.top) / rect.height));
  }

  function resetPointer() {
    pointer.tx = 0;
    pointer.ty = 0;
  }

  function leavePointer(event) {
    if (event.pointerType !== 'touch' && !event.relatedTarget) {resetPointer(); endPen();}
  }

  function pageHide() {
    // Preserve GL resources and animation phase when the page enters BFCache.
    clearEffects();
    suspended = true;
    stopFrame();
  }

  function pageShow() {
    if (disposed) return;
    suspended = false;
    resize();
    sync();
  }

  function contextLost(event) {
    event.preventDefault();
    showFallback();
  }

  function initialize() {
    if (disposed) return;
    stopFrame();
    palette=null;
    ready = false;
    try {
      gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
      if (!gl) throw new Error('WebGL unavailable');
      vertex = compile(gl.VERTEX_SHADER, vertexSource);
      fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
      program = gl.createProgram();
      if (!program) throw new Error('Program allocation failed');
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Program linking failed');
      gl.useProgram(program);
      buffer = gl.createBuffer();
      if (!buffer) throw new Error('Buffer allocation failed');
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, 'aPosition');
      if (position < 0) throw new Error('Position attribute unavailable');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      uniforms = {
        resolution: gl.getUniformLocation(program, 'uResolution'),
        time: gl.getUniformLocation(program, 'uTime'),
        distortion: gl.getUniformLocation(program, 'uDistortion'),
        pointer: gl.getUniformLocation(program, 'uPointer')
      };
      ready = true;
      unavailable = false;
      scene.classList.remove('is-fallback');
      canvas.style.opacity = '1';
      resize();
      sync();
    } catch (_) {
      showFallback();
    }
  }

  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  if (resizeObserver) resizeObserver.observe(scene);
  const visualViewport = window.visualViewport;
  if (visualViewport) visualViewport.addEventListener('resize', resize, { passive: true });
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', movePointer, { passive: true });
  window.addEventListener('pointerout', leavePointer, { passive: true });
  window.addEventListener('blur', resetPointer);
  window.addEventListener('pagehide', pageHide);
  window.addEventListener('pageshow', pageShow);
  document.addEventListener('visibilitychange', sync);
  motionPreference.addEventListener('change', motionSettings);
  canvas.addEventListener('webglcontextlost', contextLost);
  canvas.addEventListener('webglcontextrestored', initialize);

  function cleanup() {
    if (disposed) return;
    disposed = true;
    effects.abort();
    clearEffects();
    paper.remove();
    dust.remove();
    touchLayer.remove();
    stopFrame();
    if (resizeObserver) resizeObserver.disconnect();
    if (visualViewport) visualViewport.removeEventListener('resize', resize);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', movePointer);
    window.removeEventListener('pointerout', leavePointer);
    window.removeEventListener('blur', resetPointer);
    window.removeEventListener('pagehide', pageHide);
    window.removeEventListener('pageshow', pageShow);
    document.removeEventListener('visibilitychange', sync);
    motionPreference.removeEventListener('change', motionSettings);
    canvas.removeEventListener('webglcontextlost', contextLost);
    canvas.removeEventListener('webglcontextrestored', initialize);
    if (gl && !gl.isContextLost()) {
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
      if (vertex) gl.deleteShader(vertex);
      if (fragment) gl.deleteShader(fragment);
    }
  }

  initialize();
})();
