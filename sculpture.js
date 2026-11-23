// Loft the studio's original pen stroke into a fluted metal tube.
const curves = [
  [168, 65, 155, 96, 124, 124],
  [88, 158, 29, 161, 23, 131],
  [15, 98, 69, 84, 103, 61],
  [143, 34, 135, 7, 110, 13],
  [78, 20, 76, 52, 96, 85],
  [118, 121, 140, 147, 165, 147],
  [184, 148, 199, 136, 213, 120],
];

function sculptureMesh() {
  const spine = [];
  let start = [180, 64];
  for (const [section, curve] of curves.entries()) {
    for (let step = section ? 1 : 0; step <= 64; step++) {
      const t = step / 64;
      const u = 1 - t;
      const coord = axis => u ** 3 * start[axis] + 3 * u ** 2 * t * curve[axis]
        + 3 * u * t ** 2 * curve[axis + 2] + t ** 3 * curve[axis + 4];
      const phase = (section + t) / curves.length;
      spine.push([(coord(0) - 116) / 80, (79 - coord(1)) / 80,
        .28 * Math.cos(phase * Math.PI * 2) + .19 * Math.sin(phase * Math.PI * 3)]);
    }
    start = curve.slice(4);
  }

  const vertices = [];
  const indices = [];
  const sides = 80;
  for (let ring = 0; ring < spine.length; ring++) {
    const prev = spine[Math.max(0, ring - 1)];
    const next = spine[Math.min(spine.length - 1, ring + 1)];
    const tangent = next.map((value, axis) => value - prev[axis]);
    const [tx, ty, tz] = tangent.map(value => value / Math.hypot(...tangent));
    const horizontal = Math.hypot(tx, ty);
    const across = [-ty / horizontal, tx / horizontal, 0];
    const up = [-tz * across[1], tz * across[0], horizontal];
    const phase = ring / (spine.length - 1);
    const tip = Math.min(1, ring / 10, (spine.length - 1 - ring) / 10);
    const radius = (.132 + .048 * Math.sin(Math.PI * phase)) * Math.sqrt(1 - (1 - tip) ** 2);
    for (let side = 0; side < sides; side++) {
      const angle = side / sides * 2 * Math.PI;
      const flute = angle * 9 + phase * 7;
      const profile = 1 + .042 * Math.cos(flute);
      const normalAngle = angle + Math.atan2(.378 * Math.sin(flute), profile);
      for (let axis = 0; axis < 3; axis++) {
        const radial = across[axis] * Math.cos(angle) + up[axis] * Math.sin(angle);
        vertices.push(spine[ring][axis] + radius * profile * radial);
      }
      for (let axis = 0; axis < 3; axis++) {
        vertices.push(across[axis] * Math.cos(normalAngle) + up[axis] * Math.sin(normalAngle));
      }
      if (ring + 1 < spine.length) {
        const a = ring * sides + side;
        const b = ring * sides + (side + 1) % sides;
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

const vertexSource = `
  attribute vec3 position, normal;
  uniform vec2 rotation;
  varying vec3 surfaceNormal, viewDirection;
  void main() {
    vec2 c = cos(rotation), s = sin(rotation);
    mat3 yaw = mat3(c.x,0.,-s.x, 0.,1.,0., s.x,0.,c.x);
    mat3 pitch = mat3(1.,0.,0., 0.,c.y,s.y, 0.,-s.y,c.y);
    mat3 basis = pitch * yaw;
    vec3 point = basis * position;
    surfaceNormal = basis * normal;
    viewDirection = vec3(0.,0.,6.) - point;
    float w = 1. - point.z / 6.;
    gl_Position = vec4(point.xy * .70, -point.z * .19, w);
  }`;

const fragmentSource = `
  precision mediump float;
  varying vec3 surfaceNormal, viewDirection;
  void main() {
    vec3 reflection = reflect(-normalize(viewDirection), normalize(surfaceNormal));
    float horizon = reflection.y + .23 * reflection.x;
    vec3 sky = mix(vec3(.12,.11,.14), vec3(.84,.89,.96), smoothstep(-.03,.38,horizon));
    vec3 ground = mix(vec3(.46,.54,.38), vec3(.22,.28,.19), smoothstep(-1.,-.12,horizon));
    vec3 metal = mix(ground, sky, smoothstep(-.20,-.08,horizon));
    float panel = smoothstep(.16,.22,abs(reflection.x + .27*reflection.z));
    metal *= mix(.22,1.,panel);
    float strip = 1. - smoothstep(.04,.11,abs(horizon - .55));
    metal = mix(metal, vec3(1.), .94 * strip);
    float rim = pow(1. - abs(dot(normalize(surfaceNormal),normalize(viewDirection))), 3.);
    gl_FragColor = vec4(mix(metal,vec3(.94,.91,.87),.36*rim),1.);
  }`;

function createWebGLRenderer(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
  if (!gl) return;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  const mesh = sculptureMesh();
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
  for (const [attribute, offset] of [['position', 0], ['normal', 12]]) {
    const location = gl.getAttribLocation(program, attribute);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 24, offset);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);
  const rotation = gl.getUniformLocation(program, 'rotation');
  return (yaw, pitch) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(rotation, yaw, pitch);
    gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0);
  };
}

// Embedded browsers without WebGL can turn a contact sheet of the same mesh.
async function createFrameRenderer(canvas) {
  const sheet = new Image();
  sheet.src = 'assets/ampersand-turn.webp?v=sage';
  await sheet.decode();
  const context = canvas.getContext('2d');
  if (!context) return;
  const side = sheet.naturalWidth / 8;
  return (yaw, pitch) => {
    const angle = (yaw + .16) / (2 * Math.PI);
    const index = ((Math.round(angle * 64) % 64) + 64) % 64;
    const source = index === 0 ? document.querySelector('.still') : sheet;
    const size = index === 0 ? source.naturalWidth : side;
    if (!size) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, (index % 8) * side, Math.floor(index / 8) * side,
      size, size, 0, 0, canvas.width, canvas.height);
    canvas.style.transform = 'rotate(' + (pitch + .12) * 7 + 'deg)';
  };
}

async function startSculpture(button) {
  let canvas = button.querySelector('canvas');
  let render = createWebGLRenderer(canvas);
  if (!render) {
    const replacement = canvas.cloneNode(false);
    canvas.replaceWith(replacement);
    canvas = replacement;
    try {
      render = await createFrameRenderer(canvas);
    } catch {
      return; // The high-resolution still remains visible.
    }
    if (!render) return;
  }

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const restingYaw = -.16;
  let targetYaw = restingYaw;
  let targetPitch = -.12;
  let yaw = motion.matches ? targetYaw : -.92;
  let pitch = targetPitch;
  let frame = 0;
  let lastTime = 0;

  function animate(now) {
    const delta = Math.min(50, now - lastTime);
    lastTime = now;
    const ease = 1 - Math.exp(-delta / 180);
    yaw += (targetYaw - yaw) * ease;
    pitch += (targetPitch - pitch) * ease;
    render(yaw, pitch);
    frame = Math.abs(targetYaw - yaw) + Math.abs(targetPitch - pitch) > .001
      ? requestAnimationFrame(animate) : 0;
  }

  function update() {
    if (motion.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      yaw = targetYaw;
      pitch = targetPitch;
      render(yaw, pitch);
    } else if (!frame) {
      lastTime = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }

  new ResizeObserver(() => {
    const size = Math.max(1, Math.round(button.clientWidth * Math.min(devicePixelRatio, 2)));
    canvas.width = canvas.height = size;
    render(yaw, pitch);
  }).observe(button);

  let turn = 0;
  button.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || motion.matches) return;
    const bounds = button.getBoundingClientRect();
    targetYaw = turn + restingYaw + ((event.clientX - bounds.left) / bounds.width - .5) * .85;
    targetPitch = -.12 + ((event.clientY - bounds.top) / bounds.height - .5) * .55;
    update();
  });
  button.addEventListener('pointerleave', () => {
    targetYaw = turn + restingYaw;
    targetPitch = -.12;
    update();
  });
  button.addEventListener('click', () => {
    turn += motion.matches ? Math.PI / 8 : Math.PI * 2;
    targetYaw = turn + restingYaw;
    update();
  });
  motion.addEventListener('change', update);
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame);
    button.classList.remove('live');
    button.disabled = true;
  });
  button.disabled = false;
  button.classList.add('live');
  update();
}

startSculpture(document.querySelector('.sculpture'));
