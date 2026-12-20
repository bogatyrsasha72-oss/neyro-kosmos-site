(() => {
  const canvas = document.getElementById('webglGlobe');
  const shell = document.getElementById('globeShell');
  const pauseButton = document.getElementById('globePause');
  const resetButton = document.getElementById('globeReset');
  const tooltip = document.getElementById('globeTooltip');
  const poiRegion = document.getElementById('globeTooltipRegion');
  const poiTitle = document.getElementById('globeTooltipTitle');
  const poiText = document.getElementById('globeTooltipText');
  const poiLink = document.getElementById('globeTooltipLink');
  const fpsOutput = document.getElementById('globeFps');
  if (!canvas || !shell) return;

  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
  if (!gl) { shell.classList.add('is-fallback'); return; }

  const vertexSource = `
    attribute vec2 a_position;
    varying vec2 v_uv;
    void main(){ v_uv=a_position*0.5+0.5; gl_Position=vec4(a_position,0.0,1.0); }
  `;
  const fragmentSource = `
    precision highp float;
    varying vec2 v_uv;
    uniform vec2 u_resolution;
    uniform float u_time;
    uniform float u_spin;
    uniform float u_drag;
    uniform float u_tilt;
    uniform vec2 u_selected;
    uniform float u_select_active;
    uniform float u_layer;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    void main(){
      vec2 uv=(v_uv-0.5)*vec2(u_resolution.x/u_resolution.y,1.0)*2.18;
      float r=length(uv);
      if(r>0.86){ gl_FragColor=vec4(0.0); return; }
      float z=sqrt(max(0.0,1.0-r*r/(0.86*0.86)));
      vec3 n=normalize(vec3(uv.x/0.86,uv.y/0.86,z));
      float a=u_spin+u_drag;
      float x=n.x*cos(a)-n.z*sin(a);
      float zz=n.z*cos(a)+n.x*sin(a);
      float y=n.y*cos(u_tilt)-zz*sin(u_tilt);
      zz=n.y*sin(u_tilt)+zz*cos(u_tilt);
      float lat=asin(clamp(y,-1.0,1.0));
      float lon=atan(x,zz);
      float land=sin(lon*2.05+sin(lat*2.3))*cos(lat*3.1)
        +0.43*cos(lon*4.15-lat*2.4)+0.23*sin(lon*7.1+lat*5.0);
      float coast=smoothstep(0.20,0.31,land);
      float latGrid=pow(max(0.0,1.0-abs(sin(lat*13.0))),22.0);
      float lonGrid=pow(max(0.0,1.0-abs(sin(lon*18.0))),24.0)*abs(cos(lat));
      float webA=pow(max(0.0,0.5+0.5*sin(lon*3.0+sin(lat*4.0))*cos(lat*3.2)),18.0);
      float webB=pow(max(0.0,0.5+0.5*cos(lon*4.3-lat*2.2)*sin(lat*5.3)),22.0);
      float web=clamp(webA+webB,0.0,1.0);
      float flowA=pow(max(0.0,0.5+0.5*sin(lon*3.7+lat*2.0-u_time*1.35)),24.0);
      float flowB=pow(max(0.0,0.5+0.5*cos(lon*2.6-lat*3.1+u_time*1.05)),27.0);
      float flows=clamp(flowA+flowB,0.0,1.0);
      float nodes=0.0;
      nodes=max(nodes,1.0-smoothstep(0.015,0.035,length(vec2(lon+1.35,lat-0.42))));
      nodes=max(nodes,1.0-smoothstep(0.015,0.035,length(vec2(lon-0.30,lat-0.66))));
      nodes=max(nodes,1.0-smoothstep(0.015,0.035,length(vec2(lon-1.20,lat+0.15))));
      nodes=max(nodes,1.0-smoothstep(0.015,0.035,length(vec2(lon+2.45,lat+0.40))));
      nodes=max(nodes,1.0-smoothstep(0.015,0.035,length(vec2(lon-2.50,lat-0.38))));
      float amberNodes=0.0;
      amberNodes=max(amberNodes,1.0-smoothstep(0.012,0.032,length(vec2(lon-0.70,lat+0.12))));
      amberNodes=max(amberNodes,1.0-smoothstep(0.012,0.032,length(vec2(lon+2.05,lat-0.14))));
      float lighting=max(0.0,dot(normalize(vec3(-0.48,0.44,0.8)),n));
      float rim=pow(1.0-z,2.1);
      vec3 deep=vec3(0.018,0.065,0.115)+lighting*vec3(0.018,0.09,0.13);
      vec3 ocean=vec3(0.02,0.18,0.26)+lighting*vec3(0.04,0.16,0.21);
      vec3 color=mix(deep,ocean,coast*0.82);
      float networkMode=1.0-step(0.5,u_layer);
      float nodeMode=step(0.5,u_layer)*(1.0-step(1.5,u_layer));
      float flowMode=step(1.5,u_layer);
      color+=vec3(0.02,0.40,0.53)*(latGrid+lonGrid)*0.52*(networkMode+nodeMode*0.12+flowMode*0.18);
      color+=vec3(0.10,0.52,0.66)*web*0.50*(networkMode+nodeMode*0.10+flowMode*0.22);
      color+=vec3(0.18,0.75,0.90)*nodes*(0.7+0.3*sin(u_time*2.2))*(0.42+nodeMode*1.35+flowMode*0.5);
      color+=vec3(1.0,0.48,0.18)*amberNodes*(0.68+0.32*sin(u_time*1.8))*(0.35+nodeMode*1.1+flowMode*0.35);
      color+=vec3(0.12,0.72,0.95)*flows*flowMode*0.85;
      float selectedDistance=length(vec2(atan(sin(lon-u_selected.x),cos(lon-u_selected.x))*cos(u_selected.y),lat-u_selected.y));
      float selectedGlow=(1.0-smoothstep(0.025,0.12,selectedDistance))*u_select_active;
      color+=vec3(0.42,0.92,1.0)*selectedGlow*(0.72+0.28*sin(u_time*3.0));
      color+=vec3(0.06,0.40,0.56)*rim*1.45;
      float atmosphere=1.0-smoothstep(0.80,0.86,r);
      float alpha=clamp(0.70+lighting*0.25+rim*0.25,0.0,0.96)*atmosphere;
      gl_FragColor=vec4(color,alpha);
    }
  `;
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('Hologram shader could not compile:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }
  const vertex = compile(gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
  if (!vertex || !fragment) { shell.classList.add('is-fallback'); return; }
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { shell.classList.add('is-fallback'); return; }

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
  gl.useProgram(program);
  const position = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const resolution = gl.getUniformLocation(program, 'u_resolution');
  const timeUniform = gl.getUniformLocation(program, 'u_time');
  const spinUniform = gl.getUniformLocation(program, 'u_spin');
  const dragUniform = gl.getUniformLocation(program, 'u_drag');
  const tiltUniform = gl.getUniformLocation(program, 'u_tilt');
  const selectedUniform = gl.getUniformLocation(program, 'u_selected');
  const selectedActiveUniform = gl.getUniformLocation(program, 'u_select_active');
  const layerUniform = gl.getUniformLocation(program, 'u_layer');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = window.matchMedia('(max-width: 700px)').matches || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4);
  const frameInterval = mobile ? 1000 / 30 : 1000 / 50;
  let width = 1, height = 1, spin = 0, drag = 0, tilt = -0.12, targetTilt = tilt;
  let paused = reduced.matches, dragging = false, lastX = 0, lastY = 0, frame = 0;
  let dragDistance = 0, resetAnimation = null, selectedPoint = null, activeCategory = 'all', activeLayer = 0;
  let lastInteraction = performance.now();
  let lastTime = performance.now();
  let lastRenderedAt = 0, pageVisible = !document.hidden, inViewport = false;
  let fpsWindowStart = performance.now(), fpsFrameCount = 0;
  const points = [
    { category:'books', lon: 0.30, lat: 0.66, region: 'Европа · узел знаний', title: 'Книги и аудиогиды', text: 'Практические материалы проекта об ИИ — от первых шагов до собственных проектов.', href: 'books.html', label: 'Открыть книги' },
    { category:'articles', lon: -1.35, lat: 0.42, region: 'Атлантический узел', title: 'Статьи и разборы', text: 'Пошаговые объяснения, обзоры инструментов и свежие материалы.', href: 'articles.html', label: 'Перейти к статьям' },
    { category:'tools', lon: 2.50, lat: 0.38, region: 'Восточная сеть', title: 'Карта нейросетей', text: 'Исследуйте ИИ-инструменты и подбирайте сервисы под задачу.', href: 'tools.html', label: 'Открыть карту ИИ' },
    { category:'prompts', lon: 1.20, lat: -0.15, region: 'Южный узел', title: 'Промпты и сценарии', text: 'Готовые запросы и конструктор для работы, контента и проектов.', href: 'prompts.html', label: 'Открыть промпты' }
  ];

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5);
    width = Math.max(1, Math.round(rect.width * ratio));
    height = Math.max(1, Math.round(rect.height * ratio));
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  function draw(now) {
    frame = 0;
    if (!pageVisible || !inViewport) return;
    if (now - lastRenderedAt < frameInterval - 0.5) { frame = requestAnimationFrame(draw); return; }
    lastRenderedAt = now;
    const seconds = now * 0.001;
    if (resetAnimation) {
      const progress = Math.min(1, (now - resetAnimation.started) / 900);
      const eased = 1 - Math.pow(1 - progress, 3);
      spin = resetAnimation.spin * (1 - eased);
      drag = resetAnimation.drag * (1 - eased);
      tilt = resetAnimation.tilt + (-0.12 - resetAnimation.tilt) * eased;
      if (progress >= 1) { spin = 0; drag = 0; tilt = -0.12; resetAnimation = null; }
    } else {
      if (!paused && !dragging && now - lastInteraction > 1400) spin += Math.min(0.04, (now - lastTime) * 0.00013);
      tilt += (targetTilt - tilt) * 0.045;
    }
    lastTime = now;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.uniform2f(resolution, width, height);
    gl.uniform1f(timeUniform, seconds);
    gl.uniform1f(spinUniform, spin);
    gl.uniform1f(dragUniform, drag);
    gl.uniform1f(tiltUniform, tilt);
    gl.uniform2f(selectedUniform, selectedPoint ? selectedPoint.lon : 0.0, selectedPoint ? selectedPoint.lat : 0.0);
    gl.uniform1f(selectedActiveUniform, selectedPoint ? 1.0 : 0.0);
    gl.uniform1f(layerUniform, activeLayer);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    fpsFrameCount += 1;
    if (now - fpsWindowStart >= 1000) {
      const measuredFps = Math.round(fpsFrameCount * 1000 / (now - fpsWindowStart));
      if (fpsOutput) fpsOutput.textContent = `FPS ${measuredFps}`;
      fpsFrameCount = 0; fpsWindowStart = now;
    }
    if (!paused || dragging || resetAnimation || activeLayer === 2 || Math.abs(targetTilt - tilt) > 0.002) frame = requestAnimationFrame(draw);
  }
  function start(){ if(!frame && pageVisible && inViewport) frame=requestAnimationFrame(draw); }
  const viewportObserver = new IntersectionObserver((entries) => {
    inViewport = entries.some((entry) => entry.isIntersecting);
    if (inViewport) start();
    else { cancelAnimationFrame(frame); frame = 0; }
  }, { threshold: 0.02 });
  viewportObserver.observe(shell);
  document.addEventListener('visibilitychange', () => {
    pageVisible = !document.hidden;
    if (pageVisible) start();
    else { cancelAnimationFrame(frame); frame = 0; }
  });
  window.addEventListener('pagehide', () => { cancelAnimationFrame(frame); frame = 0; });
  start();

  function openPoint(event) {
    if (!tooltip) return;
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    const aspect = rect.width / rect.height;
    const sx = (px - 0.5) * aspect * 2.18;
    const sy = (0.5 - py) * 2.18;
    const radius = Math.hypot(sx, sy);
    if (radius > 0.86) { tooltip.hidden = true; return; }
    const nz = Math.sqrt(Math.max(0, 1 - radius * radius / (0.86 * 0.86)));
    const screenX = sx / 0.86, screenY = sy / 0.86;
    const screenZ = nz;
    const a = spin + drag;
    const unTiltY = screenY * Math.cos(tilt) + screenZ * Math.sin(tilt);
    const unTiltZ = screenZ * Math.cos(tilt) - screenY * Math.sin(tilt);
    const worldX = screenX * Math.cos(a) + unTiltZ * Math.sin(a);
    const worldZ = unTiltZ * Math.cos(a) - screenX * Math.sin(a);
    const lat = Math.asin(Math.max(-1, Math.min(1, unTiltY)));
    const lon = Math.atan2(worldX, worldZ);
    let nearest = null, nearestDistance = Infinity;
    points.filter((point) => activeCategory === 'all' || point.category === activeCategory).forEach((point) => {
      const dLon = Math.atan2(Math.sin(lon - point.lon), Math.cos(lon - point.lon));
      const distance = Math.hypot(dLon * Math.cos(point.lat), lat - point.lat);
      if (distance < nearestDistance) { nearestDistance = distance; nearest = point; }
    });
    if (!nearest || nearestDistance > 0.42) {
      selectedPoint = null;
      poiRegion.textContent = 'Подсказка'; poiTitle.textContent = 'Найдите светящийся узел';
      poiText.textContent = 'Кликните ближе к яркой точке на глобусе, чтобы открыть раздел проекта.';
      poiLink.href = 'tools.html'; poiLink.textContent = 'К карте ИИ →';
    } else {
      selectedPoint = nearest;
      window.dispatchEvent(new CustomEvent('holo:point-selected', { detail: { category: nearest.category } }));
      poiRegion.textContent = nearest.region; poiTitle.textContent = nearest.title;
      poiText.textContent = nearest.text; poiLink.href = nearest.href; poiLink.textContent = nearest.label + ' →';
    }
    tooltip.hidden = false;
    tooltip.classList.remove('is-visible');
    requestAnimationFrame(() => tooltip.classList.add('is-visible'));
    start();
  }
  const tooltipClose = document.getElementById('globeTooltipClose');
  if (tooltipClose) tooltipClose.addEventListener('click', () => { tooltip.hidden = true; });
  window.addEventListener('holo:search-poi', (event) => {
    const match = points.find((point) => point.category === event.detail.category);
    if (!match) return;
    selectedPoint = match; activeCategory = 'all'; lastInteraction = performance.now();
    document.querySelectorAll('[data-poi-filter]').forEach((button) => { const active = button.dataset.poiFilter === 'all'; button.classList.toggle('is-active', active); button.setAttribute('aria-pressed', String(active)); });
    poiRegion.textContent = match.region; poiTitle.textContent = match.title; poiText.textContent = match.text; poiLink.href = match.href; poiLink.textContent = match.label + ' →';
    tooltip.hidden = false; tooltip.classList.add('is-visible'); start();
    window.dispatchEvent(new CustomEvent('holo:point-selected', { detail: { category: match.category } }));
  });
  document.querySelectorAll('[data-poi-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      activeCategory = button.dataset.poiFilter;
      selectedPoint = null;
      if (tooltip) tooltip.hidden = true;
      document.querySelectorAll('[data-poi-filter]').forEach((item) => {
        const active = item === button;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      lastInteraction = performance.now(); start();
    });
  });

  document.querySelectorAll('[data-globe-layer]').forEach((button) => {
    button.addEventListener('click', () => {
      const layers = { network: 0, nodes: 1, flows: 2 };
      activeLayer = layers[button.dataset.globeLayer] ?? 0;
      shell.dataset.globeLayer = button.dataset.globeLayer;
      document.querySelectorAll('[data-globe-layer]').forEach((item) => {
        const active = item === button;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      lastInteraction = performance.now(); start();
    });
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' || event.pointerType === 'touch') {
      dragging = true; lastX = event.clientX; lastY = event.clientY;
      lastInteraction = performance.now();
      dragDistance = 0;
      canvas.setPointerCapture(event.pointerId); start();
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    if (dragging) {
      lastInteraction = performance.now();
      dragDistance += Math.hypot(event.clientX - lastX, event.clientY - lastY);
      drag += (event.clientX - lastX) * 0.008;
      targetTilt = Math.max(-0.48, Math.min(0.48, targetTilt + (event.clientY - lastY) * 0.003));
      lastX = event.clientX; lastY = event.clientY;
    } else if (event.pointerType === 'mouse') {
      const rect = canvas.getBoundingClientRect();
      targetTilt = -0.12 + ((event.clientY - rect.top) / rect.height - 0.5) * 0.2;
    }
  });
  const release = (event) => {
    const wasDragging = dragging;
    dragging = false;
    lastInteraction = performance.now();
    if (wasDragging && event && event.type === 'pointerup' && dragDistance < 7) openPoint(event);
    if (!paused) start();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', () => { dragging = false; if (!paused) start(); });
  canvas.addEventListener('pointerleave', () => { if (!dragging) targetTilt = -0.12; });
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault(); const rect = canvas.getBoundingClientRect();
      openPoint({ clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 });
    }
  });
  if (resetButton) resetButton.addEventListener('click', () => {
    targetTilt = -0.12;
    resetAnimation = { started: performance.now(), spin, drag, tilt };
    start();
  });
  if (pauseButton) {
    pauseButton.setAttribute('aria-pressed', String(paused));
    pauseButton.textContent = paused ? 'Запустить вращение' : 'Приостановить вращение';
    pauseButton.addEventListener('click', () => {
      paused = !paused;
      pauseButton.setAttribute('aria-pressed', String(paused));
      pauseButton.textContent = paused ? 'Запустить вращение' : 'Приостановить вращение';
      if (!paused) start(); else { cancelAnimationFrame(frame); frame = 0; draw(performance.now()); }
    });
  }
  reduced.addEventListener?.('change', (event) => { if (event.matches) { paused = true; if (pauseButton) { pauseButton.setAttribute('aria-pressed','true'); pauseButton.textContent='Запустить вращение'; } draw(performance.now()); } });
})();
