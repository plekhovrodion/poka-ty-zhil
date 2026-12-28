'use strict'
const $ = (id) => document.getElementById(id)
const { cos, sin, PI, sqrt, abs, min, max, floor, pow } = Math,
  tau = PI * 2
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (x) => max(0, min(1, x)),
  smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
let seed = 7384
const rand = () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
const stage = $('stage'),
  back = $('back'),
  front = $('front'),
  zoom = $('zoom')
let canvas = $('space'),
  ctx = front.getContext('2d'),
  bg = back.getContext('2d'),
  w,
  h,
  S,
  R
let time = 0,
  roll = 0,
  velocity = 0,
  weekCount = 0,
  px = 0,
  py = 0,
  scene = 'home',
  scrollPhase = 0,
  dirty = true
const atlas = new Image(),
  terrain = new Image()
const compact = matchMedia('(max-width: 700px)').matches
const ready = new Set()
function loadMap(img, name) {
  img.decoding = 'async'
  img.onload = async () => {
    await img.decode().catch(() => {})
    if (!img.naturalWidth) return
    surface.warm?.(img)
    ready.add(img)
    dirty = true
    wake()
  }
  img.src = name + (compact ? '-sm.webp' : '.webp')
}
function loadTerrain() {
  if (!terrain.src) loadMap(terrain, 'terrain')
}
loadMap(atlas, 'planets')
function glow(g, x, y, r, color, level = 1) {
  const l = g.createRadialGradient(x, y, 0, x, y, r)
  l.addColorStop(0, color)
  l.addColorStop(1, color + '00')
  g.save()
  g.globalCompositeOperation = 'lighter'
  g.globalAlpha *= level
  g.fillStyle = l
  g.fillRect(x - r, y - r, 2 * r, 2 * r)
  g.restore()
}
function disk(g, x, y, r, color) {
  g.fillStyle = color
  g.beginPath()
  g.arc(x, y, r, 0, tau)
  g.fill()
}
function orb(g, x, y, r, light, dark) {
  const grad = g.createRadialGradient(x - r * 0.52, y - r * 0.56, 0.03 * r, x, y, r)
  grad.addColorStop(0, light)
  grad.addColorStop(0.82, dark)
  grad.addColorStop(1, '#111627')
  disk(g, x, y, r, grad)
}
function stars() {
  const sky = $('stars'),
    g = sky.getContext('2d')
  sky.width = w
  sky.height = h
  seed = 777
  for (let i = 0; i < (w * h) / 470; i++) {
    let X = rand() * w,
      Y = rand() * h,
      k = rand()
    g.globalAlpha = (0.16 + 0.58 * k) * (X < w * 0.42 && w > h ? 0.68 : 1)
    g.fillStyle = '#cee2ff'
    g.fillRect(X, Y, 0.42 + k, 0.42 + k)
    if (k > 0.975) glow(g, X, Y, 5, '#88bdff', 0.85)
  }
  const dust = $('dust')
  dust.replaceChildren()
  for (let i = 0; i < 14; i++) {
    const star = document.createElement('i')
    star.style.cssText =
      'position:absolute;width:3px;height:3px;background:#fff;border-radius:50%;box-shadow:0 0 8px 2px #76adff;left:' +
      100 * rand() +
      '%;top:' +
      100 * rand() +
      '%'
    if (!reduced)
      star.animate([{ opacity: 0.06 }, { opacity: 0.88 }], {
        delay: -i * 314,
        duration: 900 + rand() * 2300,
        direction: 'alternate',
        iterations: Infinity,
      })
    dust.append(star)
  }
}
// Draw only the planet disc on the GPU. Its surface normals are analytic, so
// resizing or changing a planet doesn't require rebuilding a mesh on the CPU.
function shaderRenderer() {
  const gl = canvas.getContext('webgl', {
    antialias: false,
    depth: false,
    stencil: false,
    failIfMajorPerformanceCaveat: true,
  })
  if (!gl) return null
  const program = gl.createProgram()
  function attach(type, code) {
    const sh = gl.createShader(type)
    gl.shaderSource(sh, code)
    gl.compileShader(sh)
    gl.attachShader(program, sh)
  }
  attach(
    gl.VERTEX_SHADER,
    `attribute vec2 p;
 varying vec2 uv;
 void main(){gl_Position=vec4(p,0.,1.);uv=vec2(p.x,-p.y);}`,
  )
  attach(
    gl.FRAGMENT_SHADER,
    `precision highp float;
 varying vec2 uv;
 uniform sampler2D tex;
 uniform float angle,kind,phase;
 void main(){
 float sq=dot(uv,uv);
 if(sq>=1.){gl_FragColor=vec4(0.);return;}
 vec3 n=vec3(uv,sqrt(1.-sq));
 float s=fract(0.5+atan(n.x,n.z)/6.2831853+angle);
 float t=0.5+asin(n.y)/3.14159265;
 bool earth=kind==0.;
 bool sat=kind==2.;
 bool moon=kind==3.;
 float v=kind>=3.?(kind-3.+t)/3.:((earth?0.:1.)+(sat?.09+t*.40:t)*.994+.003)*.5;
 vec3 c=texture2D(tex,vec2(s,v)).rgb;
 vec3 sun=moon?vec3(-cos(phase),-.17,sin(phase)):vec3(-.55,-.8,earth?.055:.34);
 float l=max(0.,dot(n,sun));
 float diff=.038+1.23*pow(l,.66);
 float rim=pow(1.-n.z,3.)*(.22+l)*1.6;
 vec3 edge=earth?vec3(.29,.68,1.):vec3(1.,.69,.45);
 if(moon)edge=vec3(.52,.63,.94);
 if(kind>=3.)rim*=.45;
 if(sat)c=c*vec3(.62,.57,.52)+vec3(.35,.31,.25);
 if(earth)c*=vec3(.79,.97,1.22);
 vec3 light=c*diff+edge*rim+vec3(.012,.027,.067);
 float a=1.-smoothstep(.994,1.,sq);
 gl_FragColor=vec4(light*a,a);
 }`,
  )
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const p = gl.getAttribLocation(program, 'p')
  gl.enableVertexAttribArray(p)
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0)
  const loc = ['angle', 'kind', 'phase'].map((name) => gl.getUniformLocation(program, name))
  const textures = new Map()
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      fallback()
      dirty = true
      wake()
    },
    { once: true },
  )
  function warm(img) {
    if (!textures.has(img)) {
      const tex = gl.createTexture()
      textures.set(img, tex)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
    }
  }
  function draw(img, k, a, phase) {
    warm(img)
    gl.bindTexture(gl.TEXTURE_2D, textures.get(img))
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform1f(loc[0], a)
    gl.uniform1f(loc[1], k)
    gl.uniform1f(loc[2], phase)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  draw.warm = warm
  return draw
}
// A bounded strip projection for devices without hardware WebGL.
function fallback() {
  const old = canvas
  canvas = old.cloneNode(false)
  old.replaceWith(canvas)
  const g = canvas.getContext('2d'),
    strip = document.createElement('canvas'),
    m = strip.getContext('2d')
  let last = -1
  surface = (img, k, a, phase) => {
    const N = canvas.width,
      r = N / 2
    if (last !== k) {
      last = k
      const W = compact ? 640 : 1024,
        M = compact ? 320 : 600
      strip.width = W * 2
      strip.height = M
      const H = img.naturalHeight / (k >= 3 ? 3 : 2),
        start = H * (k >= 3 ? k - 3 : k === 0 ? 0 : 1)
      const rows = compact ? 24 : 56
      for (let j = 0; j < rows; j++) {
        const a = Math.asin((j * 2) / rows - 1) / PI + 0.5,
          b = Math.asin(((j + 1) * 2) / rows - 1) / PI + 0.5
        m.drawImage(
          img,
          0,
          start + H * (k === 2 ? 0.09 + a * 0.4 : a),
          img.naturalWidth,
          H * (b - a) * (k === 2 ? 0.4 : 1),
          0,
          (M * j) / rows,
          W,
          M / rows + 0.8,
        )
      }
      m.drawImage(strip, 0, 0, W, M, W, 0, W, M)
    }
    g.clearRect(0, 0, N, N)
    g.save()
    g.beginPath()
    g.arc(r, r, r, 0, tau)
    g.clip()
    const cols = compact ? 32 : 64,
      half = strip.width / 2
    for (let j = 0; j < cols; j++) {
      let a0 = (j / cols - 0.5) * PI,
        a1 = ((j + 1) / cols - 0.5) * PI,
        x = r * (1 + sin(a0))
      g.drawImage(
        strip,
        (0.5 + a0 / tau + a) * half,
        0,
        half / (2 * cols) + 0.8,
        strip.height,
        x,
        0,
        r * (1 + sin(a1)) - x + 0.9,
        N,
      )
    }
    if (k === 2) {
      g.fillStyle = '#ffe2a662'
      g.fillRect(0, 0, N, N)
    }
    const l = g.createLinearGradient(0, 0, N, N)
    const f = k === 3 ? 0.48 + 0.26 * sin(phase) : k === 0 ? 0.52 : 0.64
    l.addColorStop(0, '#ffecce44')
    l.addColorStop(f - 0.16, '#02081a38')
    l.addColorStop(f, '#03091aed')
    l.addColorStop(1, '#03091afb')
    g.fillStyle = l
    g.fillRect(0, 0, N, N)
    let edge = g.createRadialGradient(r, r, r * 0.87, r, r, r)
    edge.addColorStop(0, '#00000000')
    edge.addColorStop(1, k === 0 ? '#64bfffba' : '#ffdba368')
    g.fillStyle = edge
    g.fillRect(0, 0, N, N)
    g.restore()
  }
}
let surface = shaderRenderer()
const cpuMode = !surface
if (!surface) fallback()
let movingUntil = 0,
  slowFrames = 0,
  light = compact && cpuMode
if (light) document.documentElement.classList.add('light')
function onScroll() {
  movingUntil = performance.now() + 105
}
function size() {
  w = innerWidth
  h = innerHeight
  stars()
  S = Math.min(1180, Math.round(stage.offsetWidth * min(devicePixelRatio, compact && cpuMode ? 1.13 : 1.8)))
  R = S * 0.315
  for (let layer of [front, back]) layer.width = layer.height = S
  canvas.width = canvas.height = min(864, Math.round(R * 2))
  for (let g of [ctx, bg]) g.setTransform(R, 0, 0, R, S / 2, S / 2)
  dirty = true
  wake()
}
// Opt-in comparison. The default route never downloads a video.
let film = null
function tryFilm() {
  if (reduced || new URLSearchParams(location.search).get('webm') !== '1') return
  const v = document.createElement('video')
  if (!v.canPlayType('video/webm; codecs="vp9"')) return
  v.id = 'film'
  v.muted = true
  v.playsInline = true
  canvas.after(v)
  v.onplaying = () => {
    if (v === film && scene === 'home') zoom.classList.add('cinema')
  }
  v.onerror = v.onended = stopFilm
  film = v
  v.src = 'earth-4k.webm'
  v.play().catch(stopFilm)
}
function stopFilm() {
  if (!film) return
  roll = 0.566 + (film.currentTime * 24 * 0.55) / 1254 - 0.586 - time * 0.009
  film.pause()
  film.remove()
  film = null
  zoom.classList.remove('cinema')
  dirty = true
  wake()
}
const objects = { home: 0, origin: 0, earth: 0, jupiter: 1, saturn: 2, moon: 3, mercury: 4, mars: 5, end: 0 }
const sizes = [1, 1.01, 0.636, 0.83, 0.76, 0.9],
  tilts = [-0.49, 0.14, -0.38, -0.16, 0.22, -0.32]
function rings(g, frontHalf) {
  g.save()
  g.rotate(-0.38)
  g.scale(1, 0.285)
  for (let n = 0; n < 128; n += compact ? 2 : 1) {
    if (n > 87 && n < 94) continue
    g.lineWidth = compact ? 0.013 : 0.0065
    g.strokeStyle =
      'rgba(255,217,168,' + (0.45 + 0.12 * cos(n * 4) + 0.09 * sin(n * 0.45) + 0.15 * sin(n * 0.08)) + ')'
    g.beginPath()
    g.arc(0, 0, (1.24 + n * 0.0089) * 0.636, frontHalf ? 0 : PI, frontHalf ? PI : tau)
    g.stroke()
  }
  g.restore()
}
function ellipse(g, a, b, c, rot = 0, from = 0, to = tau) {
  g.strokeStyle = c
  g.lineWidth = 0.003
  g.beginPath()
  g.ellipse(0, 0, a, b, rot, from, to)
  g.stroke()
}
function planetBase(k) {
  const r = sizes[k]
  canvas.style.transform = 'rotate(' + tilts[k] + 'rad) scale(' + r + ')'
  const earth = k === 0
  let grad = bg.createRadialGradient(-r * 0.035, -r * 0.035, r * 0.93, 0, 0, r * 1.52)
  let cool = earth || k === 3
  grad.addColorStop(0, cool ? '#9ddaff' : '#ffc898')
  grad.addColorStop(0.2, cool ? '#3985f54d' : '#f67b5d3b')
  grad.addColorStop(1, '#14244400')
  bg.fillStyle = grad
  bg.fillRect(-1.6, -1.6, 3.2, 3.2)
  if (k === 2) {
    rings(bg, false)
    rings(ctx, true)
  }
  if (earth || k === 1 || k === 5) {
    ellipse(bg, 1.48, 0.46, '#b3deff7a', -0.43, PI, tau)
    ellipse(bg, 1.55, 0.65, '#bfdbff32', -0.43)
  }
  if (earth) {
    bg.save()
    bg.translate(-0.76, -0.655)
    glow(bg, 0, 0, 0.58, '#ff8b38', 0.66)
    glow(bg, 0, 0, 0.31, '#ffb25f', 0.78)
    bg.restore()
  }
}
function moons(k) {
  ctx.save()
  ctx.rotate(-0.43)
  ellipse(ctx, 1.48, 0.46, '#ffe2c6a6', 0, 0, PI)
  for (let i = 0; i < (k === 1 ? 4 : k === 5 ? 2 : 1); i++) {
    let angle = 2.45 + time * (0.17 + 0.045 * i) + roll * 4 + i * 1.64
    let x = 1.48 * cos(angle),
      y = 0.46 * sin(angle),
      r = (k === 0 ? 0.064 : 0.042) * (1 + 0.3 * sin(angle))
    if (y < 0 && x * x + y * y < sizes[k] ** 2) continue
    glow(ctx, x, y, r * 2.7, '#aad4ff', 0.33)
    orb(ctx, x, y, r, '#ffecce', '#20243a')
  }
  ctx.restore()
  if (k === 0) {
    ctx.save()
    ctx.translate(-0.76, -0.655)
    glow(ctx, 0, 0, 0.24, '#ff8f3a', 0.6)
    glow(ctx, 0, 0, 0.11, '#ffce87')
    glow(ctx, 0, 0, 0.061, '#fffada')
    ctx.rotate(-0.81)
    ctx.scale(1, 0.024)
    glow(ctx, 0, 0, 0.67, '#ffdb98', 0.86)
    ctx.restore()
  }
}
const points = Array.from({ length: 1520 }, () => {
  const a = tau * rand(),
    b = tau * rand()
  return [
    16 * sin(a) ** 3,
    2 - 13 * cos(a) + 5 * cos(2 * a) + 2 * cos(3 * a) + cos(4 * a),
    6 * sin(b) * sin(a),
    0.86 + 0.14 * cos(b),
  ]
})
function heart() {
  const beat = 1 + 0.1 * ((1 + cos((time * tau * 70) / 60)) * 0.5) ** 8,
    u = sin(time * 0.61) * 0.75,
    c = cos(u),
    s = sin(u)
  for (let i = 0; i < points.length; i += compact ? 2 : 1) {
    const [x, y, z, m] = points[i],
      f = (m * beat) / (17 - 0.29 * (x * s + z * c)),
      r = (compact ? 0.009 : 0.005) + (i % 4) * 0.002
    if (i % 380 === 0) ctx.fillStyle = ['#ff57589a', '#ff7165', '#ff8e69', '#ffd4b9'][i / 380]
    ctx.fillRect((x * c - z * s) * f, y * f, r, r)
  }
  const t = ((time * 70) / 60) % 1
  ellipse(ctx, 0.85 + 0.55 * t, 0.85 + 0.55 * t, 'rgba(255,132,106,' + 0.52 * (1 - t) + ')')
}
function solarBase() {
  bg.save()
  bg.rotate(-0.29)
  for (let j = 1; j <= 4; j++) ellipse(bg, 0.386 * j, 0.193 * j, j === 3 ? '#ffe9cba6' : '#b0cfea54')
  glow(bg, 0, 0, 1.3, '#ef4e10', 0.64)
  glow(bg, 0, 0, 0.68, '#ff9b37')
  glow(bg, 0, 0, 0.3, '#ffcf6a')
  disk(bg, 0, 0, 0.165, '#fff2c2')
  bg.restore()
}
function solar() {
  ctx.save()
  ctx.rotate(-0.29)
  glow(ctx, 0, 0, 0.42 + sin(time * 2) * 0.049, '#fff399', 0.46)
  for (let j = 1; j <= 4; j++) {
    const v = (time * 0.48 * 3) / j + j * 2,
      x = 0.386 * j * cos(v),
      y = 0.193 * j * sin(v)
    for (let i = 0; i < 16; i++) {
      ctx.globalAlpha = (1 - i / 16) * 0.75
      ellipse(
        ctx,
        0.386 * j,
        0.193 * j,
        j === 3 ? '#98dbff' : '#ffaf70',
        0,
        v - (i + 1) * 0.063,
        v - i * 0.063,
      )
    }
    ctx.globalAlpha = 1
    orb(ctx, x, y, j === 3 ? 0.082 : 0.045, j === 3 ? '#a1eeff' : '#ffba7d', j === 3 ? '#2358a6' : '#933f20')
  }
  ctx.restore()
}
let dotX, dotY
function weeks() {
  const rows = Math.ceil((weekCount + 1) / 52),
    gap = min(0.048, 2 / rows)
  for (let i = 0; i <= weekCount; i++) {
    dotX = ((i % 52) - 25.5) * gap
    dotY = (floor(i / 52) - (rows - 1) / 2) * gap
    if (i < weekCount) disk(bg, dotX, dotY, gap * 0.28, '#bbdaff')
  }
}
function clockBase() {
  glow(bg, 0, 0, 1.45, '#154ca6', 0.52)
  for (let j = 0; j < 120; j++) {
    const x = cos((j * PI) / 60),
      y = sin((j * PI) / 60),
      r = j % 10 ? 0.99 : 0.9
    bg.lineWidth = j % 10 ? 0.005 : 0.012
    bg.strokeStyle = j % 10 ? '#accaf0' : '#ffbe87'
    bg.beginPath()
    bg.moveTo(r * x, r * y)
    bg.lineTo(1.05 * x, 1.05 * y)
    bg.stroke()
  }
  ellipse(bg, 0.79, 0.79, '#fff1c859')
  ellipse(bg, 1.22, 1.22, '#bbdeff63')
}
function clock() {
  for (let i = 0; i < 3; i++) {
    const a = time * [0.06, 0.27, 1.3][i] - PI / 2 + i * 2,
      r = [0.48, 0.78, 1.22][i],
      x = r * cos(a),
      y = r * sin(a)
    ctx.lineWidth = i === 2 ? 0.007 : 0.022
    ctx.strokeStyle = i === 2 ? '#ffba7d' : '#d6ecff'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(x, y)
    ctx.stroke()
    if (i === 2) {
      glow(ctx, x, y, 0.21, '#ff7b32')
      disk(ctx, x, y, 0.034, '#ffdc99')
    }
  }
  disk(ctx, 0, 0, 0.054, '#ffca97')
}
let previous = '',
  lastFrame = 0,
  lastPaint = 0,
  frame = 0,
  lastRoll = 0
function wake() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(render)
}
function render(ts) {
  frame = 0
  if (document.hidden || $('postcard').open) return
  const dt = min(0.08, (ts - lastFrame) / 1000)
  lastFrame = ts
  const scrolling = ts < movingUntil
  if (!light && dt > 0.026 && ++slowFrames >= 10) {
    light = true
    document.documentElement.classList.add('light')
  }
  if (!reduced) {
    time += dt
    roll += velocity * dt
    velocity *= Math.exp(-3.2 * dt)
  }
  const changed = (previous !== scene && (objects[scene] !== 0 || objects[previous] !== 0)) || dirty,
    k = objects[scene]
  previous = scene
  if (changed) {
    dirty = false
    for (const g of [ctx, bg]) g.clearRect(-1.6, -1.6, 3.2, 3.2)
    canvas.hidden = k === undefined
    if (k !== undefined) planetBase(k)
    else if (scene === 'heart') glow(bg, 0, 0, 1.45, '#c3241c', 0.48)
    else if (scene === 'sun') solarBase()
    else if (scene === 'weeks') weeks()
    else clockBase()
  }
  if (
    changed ||
    (!scrolling && ts - lastPaint >= (light ? 47 : k !== undefined ? 32 : 22)) ||
    abs(lastRoll - roll) > 0.01
  ) {
    lastPaint = ts
    lastRoll = roll
    if (k !== 2) ctx.clearRect(-1.6, -1.6, 3.2, 3.2)
    if (k !== undefined) {
      const img = k >= 3 ? terrain : atlas,
        a = (((time * 0.009 + roll + 0.086) % 1) + 1) % 1
      canvas.style.visibility = ready.has(img) ? 'visible' : 'hidden'
      if (ready.has(img)) {
        if (!film || !zoom.classList.contains('cinema')) surface(img, k, a, time * 0.66 + 0.48)
      } else orb(ctx, 0, 0, sizes[k], '#8ebcff', '#050b20')
      if (k === 0 || k === 1 || k === 5) moons(k)
    } else if (scene === 'heart') heart()
    else if (scene === 'sun') solar()
    else if (scene === 'weeks') {
      glow(ctx, dotX, dotY, 0.11 + 0.025 * sin(time * 4), '#ff762e')
      disk(ctx, dotX, dotY, 0.023, '#ffb979')
    } else clock()
  }
  if (!reduced) wake()
}
document.addEventListener('visibilitychange', wake)
// Snapshot the three layers synchronously, including a freshly drawn GL buffer.
function postcardArt(g) {
  g.drawImage($('stars'), 0, 0, 1080, 1080)
  g.drawImage(back, 0, 0, 1080, 1080)
  if (ready.has(atlas)) {
    surface(atlas, 0, (((time * 0.009 + roll + 0.086) % 1) + 1) % 1, 0)
    g.save()
    g.translate(540, 540)
    g.rotate(tilts[0])
    g.drawImage(canvas, -340, -340, 680, 680)
    g.restore()
  }
  g.drawImage(front, 0, 0, 1080, 1080)
}
