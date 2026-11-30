// Each point stays on the same closed ribbon as the waves travel around it.
(() => {
  const surface = document.querySelector('.surface');
  const canvas = surface.querySelector('canvas');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let frame = 0;
  let previous = 0;
  let elapsed = 0;
  let render;

  function createRenderer() {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, depth: true });
    if (!gl) return null;
    const program = gl.createProgram();
    const sources = [
      [gl.VERTEX_SHADER, `
        attribute vec2 angles;
        uniform float time;
        uniform float pixels;
        varying vec3 ink;
        void main() {
          float u = angles.x, v = angles.y;
          float phase = u * 2.0 - time * 0.38;
          float twist = 1.5*u + 0.4 + 0.34*sin(phase);
          vec2 oval = vec2(0.89*cos(v), 0.56*sin(v));
          float r = 2.45 + 0.44*cos(3.0*u + 0.7 - 0.22*time)
                    + dot(oval, vec2(cos(twist), -sin(twist)));
          vec3 p = vec3(r*cos(u), r*sin(u), 0.77*sin(2.0*u + 0.30*sin(time*0.23))
                        + dot(oval, vec2(sin(twist), cos(twist))));
          float depth = dot(p, vec3(0.0, 0.76, 0.64));
          vec2 plane = vec2(dot(p, vec3(0.94,-0.12,0.32)), -dot(p, vec3(0.17,0.61,-0.77)));
          gl_Position = vec4(plane * vec2(0.249, 0.319), -depth*0.18, 1.0);
          gl_PointSize = max(1.0, pixels * (4.3 + 0.55*depth));
          float light = 0.5 + 0.5*sin(v + 1.5*u - 0.26*time);
          ink = mix(vec3(0.31,0.18,0.60), vec3(0.76,0.66,0.98), light);
        }`],
      [gl.FRAGMENT_SHADER, `
        precision mediump float;
        varying vec3 ink;
        void main() {
          float radius = length(gl_PointCoord - 0.5);
          if (radius >= 0.5) discard;
          float alpha = 1.0 - smoothstep(0.32, 0.5, radius);
          gl_FragColor = vec4(ink*alpha, alpha);
        }`]
    ];
    for (const [type, source] of sources) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    const along = 264, around = 84;
    const points = new Float32Array(along * around * 2);
    for (let i = 0; i < along; i++) {
      for (let j = 0; j < around; j++) {
        const offset = 2 * (i * around + j);
        points[offset] = 2 * Math.PI * i / along;
        points[offset + 1] = 2 * Math.PI * j / around;
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'angles');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.DEPTH_TEST);
    const time = gl.getUniformLocation(program, 'time');
    const pixels = gl.getUniformLocation(program, 'pixels');
    return seconds => {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
      const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(time, seconds);
      gl.uniform1f(pixels, w / 1050);
      gl.drawArrays(gl.POINTS, 0, along * around);
    };
  }

  function draw(now) {
    if (previous) elapsed += Math.min(now - previous, 80) / 1000;
    previous = now;
    render(elapsed);
    surface.classList.add('is-live');
    frame = requestAnimationFrame(draw);
  }
  function sync() {
    cancelAnimationFrame(frame);
    previous = 0;
    if (reduced.matches) surface.classList.remove('is-live');
    if (document.hidden || !visible || reduced.matches) return;
    if (render === undefined) render = createRenderer();
    if (render) frame = requestAnimationFrame(draw);
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    render = null;
    surface.classList.remove('is-live');
    sync();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    render = undefined;
    sync();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(surface);
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
})();
