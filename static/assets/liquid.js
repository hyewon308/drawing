/* navhooe — fixed, looping liquid background. No third-party runtime required. */
(() => {
  'use strict';

  const scene = document.getElementById('liquid-background');
  const canvas = document.getElementById('liquid-canvas');
  if (!scene || !canvas) return;

  const buttons = Array.from(document.querySelectorAll('[data-liquid-toggle]'));
  const status = document.getElementById('liquid-status');
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const state = { speed: 1, distortion: 0.78, playing: !motionPreference.matches };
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

  function announce(message) {
    if (status) status.textContent = message;
  }

  function updateButtons() {
    for (const button of buttons) {
      button.disabled = unavailable;
      button.textContent = unavailable ? '정적 배경' : state.playing ? '일시정지' : '재생';
      button.setAttribute('aria-pressed', String(!state.playing));
      button.setAttribute('aria-label', unavailable ? '정적 배경' : state.playing ? '배경 움직임 일시정지' : '배경 움직임 재생');
    }
  }

  function stopFrame() {
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    previousTime = 0;
    lastDraw = 0;
  }

  function showFallback() {
    ready = false;
    unavailable = true;
    stopFrame();
    canvas.style.opacity = '0';
    updateButtons();
    announce('이 환경에서는 정적인 배경으로 표시합니다.');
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
    if (disposed || suspended || !ready || !state.playing || document.hidden) return;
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
    updateButtons();
    stopFrame();
    if (ready && state.playing && !document.hidden && !suspended && !disposed) {
      raf = window.requestAnimationFrame(tick);
    }
  }

  function toggleMotion() {
    if (unavailable || disposed) return;
    state.playing = !state.playing;
    sync();
    announce(state.playing ? '배경 움직임 재생' : '배경 움직임 일시정지');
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
    if (!event.relatedTarget) resetPointer();
  }

  function preferenceChanged(event) {
    state.playing = !event.matches;
    sync();
  }

  function pageHide() {
    // Preserve GL resources and animation phase when the page enters BFCache.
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
  motionPreference.addEventListener('change', preferenceChanged);
  canvas.addEventListener('webglcontextlost', contextLost);
  canvas.addEventListener('webglcontextrestored', initialize);
  buttons.forEach(button => button.addEventListener('click', toggleMotion));

  function cleanup() {
    if (disposed) return;
    disposed = true;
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
    motionPreference.removeEventListener('change', preferenceChanged);
    canvas.removeEventListener('webglcontextlost', contextLost);
    canvas.removeEventListener('webglcontextrestored', initialize);
    buttons.forEach(button => button.removeEventListener('click', toggleMotion));
    if (gl && !gl.isContextLost()) {
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
      if (vertex) gl.deleteShader(vertex);
      if (fragment) gl.deleteShader(fragment);
    }
  }

  initialize();
})();
