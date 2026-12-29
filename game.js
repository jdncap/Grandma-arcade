



const cvs = document.getElementById('c')
const ctx = cvs.getContext('2d')

const W = 320
const H = 180
const CELL = 2
const VW = W / CELL
const GH = H / CELL

let camX = 0

const hooks = {
  keyDown: [],
  update: [],
  drawWorld: [],
  drawHud: []
}

let floorOverride = null

const keys = {}

window.addEventListener('keydown', e => {
  keys[e.code] = true
  if (e.code === 'Space' || e.code.startsWith('Arrow')) {
    e.preventDefault()
  }
  for (let i = 0; i < hooks.keyDown.length; i++) {
    hooks.keyDown[i](e)
  }
})

window.addEventListener('keyup', e => {
  keys[e.code] = false
})

const p = {
  x: 48,
  y: 100,
  vx: 0,
  vy: 0,
  w: 8,
  h: 12,
  onGround: false,
  facing: 1
}

const floorY = 148

let updateBase = dt => {
  let move = 0
  if (keys.ArrowLeft || keys.KeyA) move -= 1
  if (keys.ArrowRight || keys.KeyD) move += 1

  if (move !== 0) {
    p.vx += move * 420 * dt
    p.facing = move
  } else {
    p.vx *= Math.pow(0.001, dt)
  }

  if (p.vx > 85) p.vx = 85
  if (p.vx < -85) p.vx = -85

  if ((keys.Space || keys.ArrowUp || keys.KeyW) && p.onGround) {
    p.vy = -175
    p.onGround = false
  }

  p.vy += 460 * dt
  if (p.vy > 260) p.vy = 260

  p.x += p.vx * dt
  p.y += p.vy * dt

  if (floorOverride) {
    floorOverride(dt)
  } else {
    if (p.x < 0) {
      p.x = 0
      p.vx = 0
    }
    if (p.x + p.w > W) {
      p.x = W - p.w
      p.vx = 0
    }
    if (p.y + p.h >= floorY) {
      p.y = floorY - p.h
      p.vy = 0
      p.onGround = true
    }
  }

  for (let i = 0; i < hooks.update.length; i++) {
    hooks.update[i](dt)
  }
}

let drawBase = () => {
  let cx = Math.floor(camX)
  ctx.fillStyle = '#241e22'
  ctx.fillRect(0, 0, W, H)

  for (let i = 0; i < hooks.drawWorld.length; i++) {
    hooks.drawWorld[i](cx)
  }

  const px = Math.round(p.x) - cx
  const py = Math.round(p.y)

  ctx.fillStyle = '#d9cbb8'
  ctx.fillRect(px, py, p.w, p.h)

  ctx.fillStyle = '#241e22'
  const ex = p.facing > 0 ? px + 5 : px + 1
  ctx.fillRect(ex, py + 3, 2, 2)

  for (let i = 0; i < hooks.drawHud.length; i++) {
    hooks.drawHud[i](cx)
  }
}

let last = 0
function loop(t) {
  if (!last) last = t
  const dt = Math.min((t - last) / 1000, 0.05)
  last = t
  updateBase(dt)
  drawBase()
  requestAnimationFrame(loop)
}

requestAnimationFrame(loop)


const CHUNK = 32
const SLOTS = 8
const GW = CHUNK * SLOTS

const EMPTY = 0
const SAND = 1
const STONE = 2
const WATER = 3
const WOOD = 4
const FIRE = 5
const SMOKE = 6
const STEAM = 7

const pal = {
  [SAND]: [[201, 166, 107], [191, 155, 96], [212, 178, 119], [179, 143, 86]],
  [STONE]: [[71, 60, 56], [84, 71, 66], [61, 51, 48], [92, 78, 72]],
  [WATER]: [[72, 118, 150], [65, 109, 140], [82, 129, 161], [59, 99, 128]],
  [WOOD]: [[112, 74, 48], [98, 63, 40], [124, 83, 54], [88, 56, 36]],
  [FIRE]: [[232, 106, 44], [245, 166, 55], [212, 68, 38], [250, 212, 92]],
  [SMOKE]: [[62, 56, 60], [74, 68, 72], [52, 47, 51], [84, 77, 81]],
  [STEAM]: [[186, 194, 198], [168, 178, 184], [204, 210, 212], [154, 165, 172]]
}

const swCol = {
  [SAND]: '#c9a66b',
  [STONE]: '#544742',
  [WATER]: '#487696',
  [WOOD]: '#704a30',
  [FIRE]: '#e86a2c'
}

const fdirs = [[0, -1], [1, 0], [-1, 0], [0, 1], [1, -1], [-1, -1]]

const grid = new Uint8Array(GW * GH)
const tint = new Uint8Array(GW * GH)
const life = new Uint8Array(GW * GH)
const moved = new Uint8Array(GW * GH)
let origin = -1

const gcvs = document.createElement('canvas')
gcvs.width = VW + 1
gcvs.height = GH
const gctx = gcvs.getContext('2d')
const img = gctx.createImageData(VW + 1, GH)
const pix = img.data

const ms = { sx: 0, sy: 0, down: false, btn: 0, mat: SAND, rad: 2 }

let tick = 0
let acc = 0
const STEP = 1 / 60

function inB(x, y) {
  return x >= 0 && x < GW && y >= 0 && y < GH
}

function setC(x, y, m, lf) {
  if (!inB(x, y)) return
  let i = y * GW + x
  grid[i] = m
  tint[i] = m === WOOD ? (y + ((Math.random() * 2) | 0)) & 3 : (Math.random() * 4) | 0
  if (lf !== undefined) life[i] = lf
  else if (m === FIRE) life[i] = 22 + ((Math.random() * 24) | 0)
  else if (m === SMOKE) life[i] = 35 + ((Math.random() * 45) | 0)
  else if (m === STEAM) life[i] = 30 + ((Math.random() * 40) | 0)
  else life[i] = 0
}

function fillFloor() {
  for (let y = 74; y < GH; y++) {
    for (let x = 0; x < GW; x++) setC(x, y, STONE)
  }
}

function buildStage() {
  grid.fill(0)
  tint.fill(0)
  life.fill(0)
  fillFloor()
  for (let y = 62; y < 74; y++) {
    setC(112, y, STONE)
    setC(113, y, STONE)
    setC(148, y, STONE)
    setC(149, y, STONE)
  }
  for (let x = 114; x < 148; x++) {
    setC(x, 62, WOOD)
    setC(x, 63, WOOD)
  }
  for (let y = 66; y < 74; y++) {
    setC(84, y, WOOD)
    setC(85, y, WOOD)
    setC(96, y, WOOD)
    setC(97, y, WOOD)
  }
  for (let x = 84; x <= 97; x++) {
    setC(x, 65, WOOD)
    setC(x, 66, WOOD)
  }
}

buildStage()

function setMs(e) {
  let r = cvs.getBoundingClientRect()
  ms.sx = ((e.clientX - r.left) / r.width) * W
  ms.sy = ((e.clientY - r.top) / r.height) * H
}

cvs.addEventListener('mousedown', e => {
  setMs(e)
  ms.down = true
  ms.btn = e.button
})
window.addEventListener('mouseup', () => { ms.down = false })
cvs.addEventListener('mousemove', setMs)
cvs.addEventListener('wheel', e => {
  e.preventDefault()
  if (e.deltaY < 0 && ms.rad < 6) ms.rad++
  if (e.deltaY > 0 && ms.rad > 1) ms.rad--
}, { passive: false })
cvs.addEventListener('contextmenu', e => e.preventDefault())

hooks.keyDown.push(e => {
  if (e.code === 'Digit1') ms.mat = SAND
  if (e.code === 'Digit2') ms.mat = STONE
  if (e.code === 'Digit3') ms.mat = WATER
  if (e.code === 'Digit4') ms.mat = WOOD
  if (e.code === 'Digit5') ms.mat = FIRE
  if (e.code === 'KeyC') buildStage()
})

function sw(a, b) {
  let g = grid[a], t = tint[a], l = life[a]
  grid[a] = grid[b]
  tint[a] = tint[b]
  life[a] = life[b]
  grid[b] = g
  tint[b] = t
  life[b] = l
  moved[a] = 1
  moved[b] = 1
}

function okSand(x, y) {
  if (!inB(x, y)) return 0
  let m = grid[y * GW + x]
  return m === EMPTY || m === WATER || m === FIRE || m === SMOKE || m === STEAM
}

function okWat(x, y) {
  if (!inB(x, y)) return 0
  let m = grid[y * GW + x]
  return m === EMPTY || m === SMOKE || m === STEAM
}

function okGas(x, y, stm) {
  if (!inB(x, y)) return 0
  let m = grid[y * GW + x]
  return m === EMPTY || (stm && m === SMOKE)
}

function quench(fx, fy, wx, wy) {
  setC(fx, fy, STEAM)
  moved[fy * GW + fx] = 1
  if (Math.random() < 0.45) {
    setC(wx, wy, STEAM)
    moved[wy * GW + wx] = 1
  }
}

function doSand(x, y, i) {
  if (okSand(x, y + 1)) return sw(i, (y + 1) * GW + x)
  let d = Math.random() < 0.5 ? -1 : 1
  if (okSand(x + d, y + 1)) sw(i, (y + 1) * GW + x + d)
  else if (okSand(x - d, y + 1)) sw(i, (y + 1) * GW + x - d)
}

function slideWat(x, y, d) {
  let tx = x
  for (let k = 1; k <= 4; k++) {
    let nx = x + d * k
    if (!okWat(nx, y)) break
    tx = nx
    if (okWat(nx, y + 1)) break
  }
  if (tx !== x) {
    sw(y * GW + x, y * GW + tx)
    return 1
  }
  return 0
}

function doWat(x, y, i) {
  if (inB(x, y + 1) && grid[(y + 1) * GW + x] === FIRE) {
    quench(x, y + 1, x, y)
    return
  }
  if (Math.random() < 0.015) tint[i] = (Math.random() * 4) | 0
  if (okWat(x, y + 1)) return sw(i, (y + 1) * GW + x)
  let d = Math.random() < 0.5 ? -1 : 1
  if (okWat(x + d, y + 1)) return sw(i, (y + 1) * GW + x + d)
  if (okWat(x - d, y + 1)) return sw(i, (y + 1) * GW + x - d)
  if (!slideWat(x, y, d)) slideWat(x, y, -d)
}

function doFire(x, y, i) {
  for (let k = 0; k < fdirs.length; k++) {
    let nx = x + fdirs[k][0]
    let ny = y + fdirs[k][1]
    if (!inB(nx, ny)) continue
    let ni = ny * GW + nx
    let nm = grid[ni]
    if (nm === WATER) return quench(x, y, nx, ny)
    if (nm === WOOD && Math.random() < (fdirs[k][1] < 0 ? 0.08 : 0.035)) {
      setC(nx, ny, FIRE, 65 + ((Math.random() * 45) | 0))
      moved[ni] = 1
    }
  }
  if (life[i] <= 1) {
    setC(x, y, Math.random() < 0.35 ? SMOKE : EMPTY)
    return
  }
  life[i]--
  if (Math.random() < 0.35) tint[i] = (Math.random() * 4) | 0
  if (inB(x, y - 1) && grid[(y - 1) * GW + x] === EMPTY && Math.random() < 0.05) {
    setC(x, y - 1, SMOKE)
    moved[(y - 1) * GW + x] = 1
  }
  if (life[i] < 45 && Math.random() < 0.55) {
    let d = Math.random() < 0.5 ? -1 : 1
    if (okGas(x, y - 1, 0)) sw(i, (y - 1) * GW + x)
    else if (okGas(x + d, y - 1, 0)) sw(i, (y - 1) * GW + x + d)
  }
}

function doGas(x, y, i, stm) {
  if (life[i] <= 1) {
    let top = y === 0 || (grid[(y - 1) * GW + x] !== EMPTY && grid[(y - 1) * GW + x] !== STEAM)
    setC(x, y, stm && top && Math.random() < 0.06 ? WATER : EMPTY)
    return
  }
  life[i]--
  if (Math.random() < (stm ? 0.72 : 0.45)) {
    let d = Math.random() < 0.5 ? -1 : 1
    if (okGas(x, y - 1, stm)) sw(i, (y - 1) * GW + x)
    else if (okGas(x + d, y - 1, stm)) sw(i, (y - 1) * GW + x + d)
    else if (okGas(x - d, y - 1, stm)) sw(i, (y - 1) * GW + x - d)
    else if (okGas(x + d, y, stm)) sw(i, y * GW + x + d)
  }
}

function stepSim() {
  moved.fill(0)
  tick++
  for (let y = GH - 1; y >= 0; y--) {
    let l2r = (y + tick) & 1
    for (let k = 0; k < GW; k++) {
      let x = l2r ? k : GW - 1 - k
      let i = y * GW + x
      if (moved[i]) continue
      let m = grid[i]
      if (m === SAND) doSand(x, y, i)
      else if (m === WATER) doWat(x, y, i)
      else if (m === FIRE) doFire(x, y, i)
      else if (m === SMOKE) doGas(x, y, i, 0)
      else if (m === STEAM) doGas(x, y, i, 1)
      else if (window.extraCell) window.extraCell(m, x, y, i)
    }
  }
}

function paintBrush() {
  if (!ms.down) return
  let wx = Math.floor((camX + ms.sx) / CELL)
  let gx = wx - origin * CHUNK
  let gy = Math.floor(ms.sy / CELL)
  let m = ms.btn === 2 ? EMPTY : ms.mat
  let r = ms.rad
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue
      let x = gx + dx, y = gy + dy
      if (!inB(x, y)) continue
      let cur = grid[y * GW + x]
      if ((m === SAND || m === WATER || m === FIRE) && Math.random() < 0.25) continue
      if (m === FIRE && cur === WOOD) {
        setC(x, y, FIRE, 70 + ((Math.random() * 40) | 0))
        continue
      }
      if (m !== EMPTY && m !== STONE && m !== WOOD && (cur === STONE || cur === WOOD)) continue
      setC(x, y, m)
    }
  }
}

function drawGrid(cx) {
  let cc = Math.floor(cx / CELL)
  let off = cc - origin * CHUNK
  let cols = VW + 1
  for (let y = 0; y < GH; y++) {
    let r = y * GW
    let pr = y * cols
    for (let sx = 0; sx < cols; sx++) {
      let gx = off + sx
      let o = (pr + sx) * 4
      if (gx < 0 || gx >= GW) {
        pix[o + 3] = 0
        continue
      }
      let i = r + gx
      let m = grid[i]
      if (m === EMPTY) {
        pix[o + 3] = 0
        continue
      }
      let c = pal[m][tint[i] & 3]
      pix[o] = c[0]
      pix[o + 1] = c[1]
      pix[o + 2] = c[2]
      pix[o + 3] = m === SMOKE ? Math.min(180, life[i] * 3) : (m === STEAM ? Math.min(190, life[i] * 4) : 255)
    }
  }
  gctx.putImageData(img, 0, 0)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(gcvs, -(cx - cc * CELL), 0, cols * CELL, H)
}

hooks.update.push(dt => {
  paintBrush()
  acc += dt
  if (acc > STEP * 3) acc = STEP * 3
  while (acc >= STEP) {
    stepSim()
    acc -= STEP
  }
})

hooks.drawWorld.push(drawGrid)

hooks.drawHud.push(cx => {
  let mats = [SAND, STONE, WATER, WOOD, FIRE]
  for (let k = 0; k < mats.length; k++) {
    let m = mats[k]
    ctx.fillStyle = swCol[m]
    ctx.fillRect(6 + k * 10, 6, 6, 6)
    ctx.strokeStyle = ms.mat === m ? '#d9cbb8' : '#3a332e'
    ctx.strokeRect(5.5 + k * 10, 5.5, 7, 7)
  }
  ctx.strokeStyle = 'rgba(217, 203, 184, 0.45)'
  let mx = Math.floor((cx + ms.sx) / CELL) * CELL - cx
  let my = Math.floor(ms.sy / CELL) * CELL
  ctx.strokeRect(mx - ms.rad * CELL + 0.5, my - ms.rad * CELL + 0.5, (ms.rad * 2 + 1) * CELL, (ms.rad * 2 + 1) * CELL)
})

let sd = (Math.random() * 999999) | 0
const mem = new Map()
const WY = 66

let prevX = p.x
let prevY = p.y
let coyote = 0
let jBuf = 0
let jWas = false

function hInt(n) {
  let h = (n ^ sd) | 0
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  return (h ^ (h >>> 16)) >>> 0
}

function h01(n, s) {
  return hInt(Math.imul(n, 374761393) ^ Math.imul(s, 668265263)) / 4294967296
}

function rng(s) {
  let a = s >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function n1(x, sc, s) {
  let v = x / sc
  let i = Math.floor(v)
  let f = v - i
  let u = f * f * (3 - 2 * f)
  return h01(i, s) * (1 - u) + h01(i + 1, s) * u
}

function topY(wx) {
  let y = 61 + (n1(wx, 44, 1) - 0.5) * 26 + (n1(wx, 15, 2) - 0.5) * 10 + (n1(wx, 5, 3) - 0.5) * 3
  if (wx < 26) {
    let t = Math.max(0, Math.min(1, (wx - 8) / 18))
    y = 63 * (1 - t) + y * t
  }
  return Math.max(32, Math.min(76, Math.round(y)))
}

function putDet(x, y, m, r, lf) {
  if (!inB(x, y)) return
  let i = y * GW + x
  grid[i] = m
  tint[i] = m === WOOD ? (y + ((r() * 2) | 0)) & 3 : (r() * 4) | 0
  life[i] = lf !== undefined ? lf : (m === FIRE ? 45 + ((r() * 45) | 0) : 0)
}

function saveC(slot, cx) {
  let g = new Uint8Array(CHUNK * GH)
  let t = new Uint8Array(CHUNK * GH)
  let l = new Uint8Array(CHUNK * GH)
  let sx = slot * CHUNK
  for (let y = 0; y < GH; y++) {
    let a = y * GW + sx
    let b = y * CHUNK
    g.set(grid.subarray(a, a + CHUNK), b)
    t.set(tint.subarray(a, a + CHUNK), b)
    l.set(life.subarray(a, a + CHUNK), b)
  }
  mem.set(cx, { g, t, l })
}

function genC(slot, cx) {
  let r = rng(hInt(Math.imul(cx, 1597334677) ^ 91))
  let sx = slot * CHUNK
  let hs = new Int16Array(CHUNK)

  for (let lx = 0; lx < CHUNK; lx++) {
    let wx = cx * CHUNK + lx
    let gx = sx + lx
    let sy = topY(wx)
    hs[lx] = sy
    let d = 4 + Math.floor(n1(wx, 12, 4) * 7)

    for (let y = 0; y < GH; y++) {
      let i = y * GW + gx
      grid[i] = 0
      tint[i] = 0
      life[i] = 0
    }
    if (sy > WY) {
      for (let y = WY; y < sy; y++) putDet(gx, y, WATER, r)
    }
    let st = Math.min(GH, sy + d)
    for (let y = sy; y < st; y++) putDet(gx, y, SAND, r)
    for (let y = st; y < GH; y++) {
      putDet(gx, y, y < GH - 4 && y > st + 3 && h01(wx * 31 + y * 17, 7) < 0.08 ? SAND : STONE, r)
    }
  }

  if (cx < 1) return

  let w0 = -1, w1 = -1
  for (let lx = 2; lx < CHUNK - 2; lx++) {
    if (hs[lx] > WY) {
      if (w0 < 0) w0 = lx
      w1 = lx
    }
  }

  if (w0 >= 0 && w1 - w0 >= 6 && r() < 0.72) {
    let by = WY - 2
    let a = Math.max(1, w0 - 2)
    let b = Math.min(CHUNK - 2, w1 + 2)
    for (let lx = a; lx <= b; lx++) {
      putDet(sx + lx, by, WOOD, r)
      putDet(sx + lx, by + 1, WOOD, r)
    }
    for (let y = by + 2; y < hs[a]; y++) putDet(sx + a, y, WOOD, r)
    for (let y = by + 2; y < hs[b]; y++) putDet(sx + b, y, WOOD, r)
  } else if (r() < 0.42) {
    let rx = 5 + ((r() * (CHUNK - 16)) | 0)
    let rw = 8 + ((r() * 6) | 0)
    let baseY = Math.min(hs[rx], hs[rx + rw - 1])
    if (baseY <= WY - 2 && baseY > 38) {
      let ty = baseY - (7 + ((r() * 4) | 0))
      for (let y = ty; y < hs[rx] + 1; y++) {
        putDet(sx + rx, y, WOOD, r)
        putDet(sx + rx + 1, y, WOOD, r)
      }
      for (let y = ty; y < hs[rx + rw - 1] + 1; y++) {
        putDet(sx + rx + rw - 2, y, WOOD, r)
        putDet(sx + rx + rw - 1, y, WOOD, r)
      }
      for (let lx = rx; lx < rx + rw; lx++) {
        putDet(sx + lx, ty, WOOD, r)
        putDet(sx + lx, ty + 1, WOOD, r)
        if (r() < 0.55) putDet(sx + lx, ty - 1, SAND, r)
      }
      if (r() < 0.35) {
        let fx = sx + rx + (rw >> 1)
        putDet(fx, ty, FIRE, r, 85)
        putDet(fx + 1, ty, FIRE, r, 75)
      }
    }
  } else if (r() < 0.3) {
    let fx = 6 + ((r() * (CHUNK - 12)) | 0)
    let fy = hs[fx]
    if (fy <= WY - 2) {
      for (let dx = -2; dx <= 2; dx++) putDet(sx + fx + dx, fy, STONE, r)
      putDet(sx + fx - 1, fy - 1, WOOD, r)
      putDet(sx + fx, fy - 1, WOOD, r)
      putDet(sx + fx + 1, fy - 1, WOOD, r)
      putDet(sx + fx, fy - 2, FIRE, r, 90)
    }
  }
}

function loadC(slot, cx) {
  let d = mem.get(cx)
  if (!d) return genC(slot, cx)
  let sx = slot * CHUNK
  for (let y = 0; y < GH; y++) {
    let a = y * CHUNK
    let b = y * GW + sx
    grid.set(d.g.subarray(a, a + CHUNK), b)
    tint.set(d.t.subarray(a, a + CHUNK), b)
    life.set(d.l.subarray(a, a + CHUNK), b)
  }
}

function pruneC() {
  if (mem.size < 48) return
  for (let cx of mem.keys()) {
    if (cx < origin - 20 || cx > origin + SLOTS + 20) mem.delete(cx)
  }
}

function shiftR() {
  saveC(0, origin)
  for (let y = 0; y < GH; y++) {
    let r = y * GW
    grid.copyWithin(r, r + CHUNK, r + GW)
    tint.copyWithin(r, r + CHUNK, r + GW)
    life.copyWithin(r, r + CHUNK, r + GW)
  }
  origin++
  loadC(SLOTS - 1, origin + SLOTS - 1)
  pruneC()
}

function shiftL() {
  saveC(SLOTS - 1, origin + SLOTS - 1)
  for (let y = 0; y < GH; y++) {
    let r = y * GW
    grid.copyWithin(r + CHUNK, r, r + GW - CHUNK)
    tint.copyWithin(r + CHUNK, r, r + GW - CHUNK)
    life.copyWithin(r + CHUNK, r, r + GW - CHUNK)
  }
  origin--
  loadC(0, origin)
  pruneC()
}

function solid(m) {
  return m === SAND || m === STONE || m === WOOD
}

function loose(m) {
  return m === SAND
}

function wCell(wx, wy) {
  if (wy < 0) return 0
  if (wy >= GH) return STONE
  let gx = wx - origin * CHUNK
  if (gx < 0 || gx >= GW) return STONE
  return grid[wy * GW + gx]
}

function hit(x, y) {
  let x0 = Math.floor(x / CELL)
  let x1 = Math.floor((x + p.w - 0.01) / CELL)
  let y0 = Math.floor(y / CELL)
  let y1 = Math.floor((y + p.h - 0.01) / CELL)
  for (let wy = y0; wy <= y1; wy++) {
    for (let wx = x0; wx <= x1; wx++) {
      if (solid(wCell(wx, wy))) return 1
    }
  }
  return 0
}

function onlyLoose(x, y) {
  let x0 = Math.floor(x / CELL)
  let x1 = Math.floor((x + p.w - 0.01) / CELL)
  let y0 = Math.floor(y / CELL)
  let y1 = Math.floor((y + p.h - 0.01) / CELL)
  let ok = 0
  for (let wy = y0; wy <= y1; wy++) {
    for (let wx = x0; wx <= x1; wx++) {
      let m = wCell(wx, wy)
      if (solid(m)) {
        if (!loose(m)) return 0
        ok = 1
      }
    }
  }
  return ok
}

function pushLoose(x, y, d) {
  let x0 = Math.floor(x / CELL)
  let x1 = Math.floor((x + p.w - 0.01) / CELL)
  let y0 = Math.floor(y / CELL)
  let y1 = Math.floor((y + p.h - 0.01) / CELL)
  for (let wy = y0; wy <= y1; wy++) {
    for (let wx = x0; wx <= x1; wx++) {
      let m = wCell(wx, wy)
      if (loose(m)) {
        let gx = wx - origin * CHUNK
        setC(gx, wy, 0)
        if (window.onDig) window.onDig(wx * CELL + 1, wy * CELL + 1, d, m)
        let tx = gx - d * (1 + ((Math.random() * 2) | 0))
        let ty = wy - (2 + ((Math.random() * 3) | 0))
        if (inB(tx, ty) && grid[ty * GW + tx] === 0) setC(tx, ty, m)
      }
    }
  }
}

function wetCnt(x, y) {
  let x0 = Math.floor(x / CELL)
  let x1 = Math.floor((x + p.w - 0.01) / CELL)
  let y0 = Math.floor(y / CELL)
  let y1 = Math.floor((y + p.h - 0.01) / CELL)
  let n = 0
  for (let wy = y0; wy <= y1; wy++) {
    for (let wx = x0; wx <= x1; wx++) {
      if (wCell(wx, wy) === WATER) n++
    }
  }
  return n
}

function stepMoveX(dx) {
  if (dx === 0) return
  let d = dx > 0 ? 1 : -1
  let rem = Math.abs(dx)
  while (rem > 0) {
    let s = rem < 1 ? rem : 1
    let nx = p.x + d * s
    if (!hit(nx, p.y)) {
      p.x = nx
    } else {
      let up = 0
      for (let k = 1; k <= 4; k++) {
        if (!hit(nx, p.y - k)) {
          p.x = nx
          p.y -= k
          up = 1
          break
        }
      }
      if (!up) {
        if (onlyLoose(nx, p.y)) {
          pushLoose(nx, p.y, d)
          p.x = nx
          p.vx *= 0.84
        } else {
          p.vx = 0
          break
        }
      }
    }
    rem -= s
  }
}

function stepMoveY(dy) {
  if (dy === 0) return
  let d = dy > 0 ? 1 : -1
  let rem = Math.abs(dy)
  while (rem > 0) {
    let s = rem < 1 ? rem : 1
    let ny = p.y + d * s
    if (!hit(p.x, ny)) {
      p.y = ny
    } else if (d < 0 && onlyLoose(p.x, ny)) {
      pushLoose(p.x, ny, p.facing)
      p.y = ny
      p.vy *= 0.72
    } else {
      if (d > 0) p.onGround = true
      p.vy = 0
      break
    }
    rem -= s
  }
}

function initChunks(s) {
  sd = s
  mem.clear()
  origin = -1
  camX = 0
  for (let i = 0; i < SLOTS; i++) genC(i, origin + i)
  p.x = 48
  let cx = Math.floor((p.x + p.w * 0.5) / CELL)
  let sy = 50
  for (let y = 10; y < GH; y++) {
    if (solid(wCell(cx, y))) {
      sy = y
      break
    }
  }
  p.y = sy * CELL - p.h
  prevX = p.x
  prevY = p.y
  p.vx = 0
  p.vy = 0
  p.onGround = true
  coyote = 0
  jBuf = 0
}

initChunks(sd)

hooks.keyDown.push(e => {
  if (e.code === 'KeyN') initChunks((Math.random() * 999999) | 0)
})

floorOverride = dt => {
  let dx = p.x - prevX
  let dy = p.y - prevY
  p.x = prevX
  p.y = prevY

  let jNow = !!(keys.Space || keys.ArrowUp || keys.KeyW)
  if (jNow && !jWas) jBuf = 0.11
  jWas = jNow
  jBuf = Math.max(0, jBuf - dt)

  let wet = wetCnt(p.x, p.y) >= 6
  if (wet) {
    p.vx *= Math.pow(0.18, dt)
    dx = p.vx * dt
    if (jBuf > 0 && wetCnt(p.x, p.y - 4) === 0) {
      p.vy = -155
      jBuf = 0
      p.onGround = false
    } else if (jNow) {
      p.vy = Math.max(p.vy - 680 * dt, -85)
    } else {
      p.vy -= 300 * dt
    }
    if (p.vy > 68) p.vy = 68
    dy = p.vy * dt
  } else {
    if (jBuf > 0 && coyote > 0 && p.vy > -120) {
      p.vy = -175
      dy = p.vy * dt
      coyote = 0
      jBuf = 0
      p.onGround = false
    }
  }

  p.onGround = false
  stepMoveX(dx)
  stepMoveY(dy)

  if (p.x < 4) {
    p.x = 4
    p.vx = 0
  }
  if (p.y < 0) p.y = 0

  if (hit(p.x, p.y + 1)) {
    p.onGround = true
    coyote = 0.09
  } else {
    coyote = Math.max(0, coyote - dt)
  }

  prevX = p.x
  prevY = p.y
}

hooks.update.push(dt => {
  let tgt = Math.max(0, p.x - W * 0.34)
  camX += (tgt - camX) * Math.min(1, dt * 8)
  let cc = Math.floor(camX / CELL)
  while (cc > origin * CHUNK + GW - VW - 24) shiftR()
  while (cc < origin * CHUNK + 24) shiftL()
})

function drawRidge(cx, spd, base, amp, step, salt, col) {
  ctx.fillStyle = col
  let px = cx * spd
  for (let sx = 0; sx < W; sx += 2) {
    let n = n1(px + sx, step, salt)
    let y = Math.floor(base + (n - 0.5) * amp)
    ctx.fillRect(sx, y, 2, H - y)
  }
}

hooks.drawWorld.unshift(cx => {
  drawRidge(cx, 0.14, 96, 36, 70, 11, '#2b2327')
  drawRidge(cx, 0.3, 114, 30, 42, 13, '#33292d')
})


const spCol = {
  c: '#8c4a38',
  d: '#5e2f24',
  s: '#d69e54',
  k: '#d9cbb8',
  e: '#241e22',
  b: '#3c3438'
}

const sp = {
  i0: [
    '..cccc..', '.cccccc.', '.cckkec.', '.cckkkc.',
    '..ssss..', '.sccccs.', '.dccccd.', '..cccc..',
    '..bbbb..', '..b..b..', '..b..b..', '..b..b..'
  ],
  i1: [
    '........', '..cccc..', '.cccccc.', '.cckkec.',
    '.sskkkc.', 's.ssss..', '.dccccd.', '..cccc..',
    '..bbbb..', '..b..b..', '..b..b..', '..b..b..'
  ],
  r0: [
    '..cccc..', '.cccccc.', '.cckkec.', '.cckkkc.',
    'ssssss..', 's.cccc..', '..dccc..', '..cccc..',
    '.bb..bb.', 'bb....bb', 'b......b', '........'
  ],
  r1: [
    '........', '..cccc..', '.cccccc.', '.cckkec.',
    'ssskkkc.', '..ssss..', '.dcccc..', '..cccc..',
    '..bbbb..', '..b.b...', '..b..b..', '..b.....'
  ],
  r2: [
    '..cccc..', '.cccccc.', '.cckkec.', '.cckkkc.',
    '.sssss..', 's.cccc..', '..cccd..', '..cccc..',
    '..b..bb.', '.bb...b.', '.b......', '........'
  ],
  r3: [
    '........', '..cccc..', '.cccccc.', '.cckkec.',
    '.sskkkc.', 's.ssss..', '..cccd..', '..cccc..',
    '..bbbb..', '...b.b..', '..b..b..', '.....b..'
  ],
  jp: [
    '..cccc..', '.cccccc.', '.cckkec.', '.cckkkc.',
    '..ssss..', '.sccccs.', 's.cccc..', 's.bbbb..',
    '..b..bb.', '.bb.....', '........', '........'
  ],
  fl: [
    's.cccc..', '.sccccc.', '.cckkec.', '.cckkkc.',
    '..ssss..', '.dccccd.', '..cccc..', '..bbbb..',
    '.bb..bb.', '.b....b.', '........', '........'
  ],
  sw: [
    '........', '..cccc..', '.cccccc.', '.cckkec.',
    'ssskkkc.', '..sssss.', '.dcccc..', '..bbbb..',
    '.bb..bb.', '........', '........', '........'
  ],
  ht: [
    '..cccc..', '.cccccc.', '.cckeec.', '.cckkkc.',
    '.sssss..', 's.ccccs.', '..dccc..', '.bb..bb.',
    'bb....b.', '........', '........', '........'
  ]
}

const pts = []
const motes = []
let anim = 'idle'
let animT = 0
let stepT = 0
let wasG = true
let wasW = false
let oldVy = 0

for (let k = 0; k < 18; k++) {
  motes.push({
    x: Math.random() * W,
    y: Math.random() * (H * 0.7),
    vx: -5 - Math.random() * 8,
    ph: Math.random() * 6.28
  })
}

function mCol(m) {
  let l = pal[m]
  if (!l) return '#b5a38c'
  let c = l[(Math.random() * l.length) | 0]
  return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'
}

function addPt(x, y, vx, vy, col, max, g, sz) {
  if (pts.length > 150) pts.shift()
  pts.push({ x, y, vx, vy, col, lf: max, max, g: g === undefined ? 220 : g, sz: sz || 1 })
}

function puff(x, y, n, col, spd, up, g) {
  for (let k = 0; k < n; k++) {
    let a = Math.random() * Math.PI * 2
    let s = (0.3 + Math.random() * 0.7) * spd
    addPt(
      x + (Math.random() - 0.5) * 4,
      y + (Math.random() - 0.5) * 2,
      Math.cos(a) * s,
      Math.sin(a) * s - up,
      col,
      0.18 + Math.random() * 0.24,
      g === undefined ? 240 : g,
      Math.random() < 0.35 ? 2 : 1
    )
  }
}

window.onDig = (x, y, d, m) => {
  if (Math.random() < 0.45) {
    addPt(x, y, -d * (14 + Math.random() * 24), -(18 + Math.random() * 32), mCol(m), 0.22 + Math.random() * 0.16, 240, 1)
  }
}

function footMat() {
  let wy = Math.floor((p.y + p.h + 1) / CELL)
  let m1 = wCell(Math.floor((p.x + p.w * 0.5) / CELL), wy)
  if (solid(m1)) return m1
  let m2 = wCell(Math.floor((p.x + 1) / CELL), wy)
  if (solid(m2)) return m2
  let m3 = wCell(Math.floor((p.x + p.w - 1) / CELL), wy)
  return solid(m3) ? m3 : SAND
}

function curFrame() {
  if (anim === 'hurt') return sp.ht
  if (anim === 'swim') return sp.sw
  if (anim === 'jump') return sp.jp
  if (anim === 'fall') return sp.fl
  if (anim === 'run') {
    let f = Math.floor(animT * 11) & 3
    return f === 0 ? sp.r0 : f === 1 ? sp.r1 : f === 2 ? sp.r2 : sp.r3
  }
  return (Math.floor(animT * 2.2) & 1) === 0 ? sp.i0 : sp.i1
}

function drawSpr(cx) {
  if (p.inv > 0 && !p.dead && p.hurtT <= 0 && (Math.floor(p.inv * 18) & 1) === 0) return
  let px = Math.round(p.x) - cx
  let py = Math.round(p.y)
  let rows = curFrame()
  let flp = p.facing < 0
  let flash = p.hurtT > 0.14
  for (let y = 0; y < rows.length; y++) {
    let row = rows[y]
    for (let x = 0; x < row.length; x++) {
      let ch = row[x]
      if (ch === '.') continue
      ctx.fillStyle = flash ? '#f2e8d5' : spCol[ch]
      ctx.fillRect(px + (flp ? 7 - x : x), py + y, 1, 1)
    }
  }
}

function drawPts(cx) {
  for (let k = 0; k < motes.length; k++) {
    let m = motes[k]
    ctx.fillStyle = 'rgba(217, 203, 184, 0.18)'
    ctx.fillRect(Math.round(m.x), Math.round(m.y), 1, 1)
  }
  for (let k = 0; k < pts.length; k++) {
    let q = pts[k]
    let sx = Math.round(q.x) - cx
    let sy = Math.round(q.y)
    if (sx < -4 || sx > W + 4 || sy < -4 || sy > H + 4) continue
    ctx.globalAlpha = Math.max(0, Math.min(1, q.lf / q.max))
    ctx.fillStyle = q.col
    ctx.fillRect(sx, sy, q.sz, q.sz)
  }
  ctx.globalAlpha = 1
}

hooks.keyDown.push(e => {
  if (e.code === 'KeyN') pts.length = 0
})

hooks.update.push(dt => {
  let wet = wetCnt(p.x, p.y) >= 6
  if (wet !== wasW) {
    puff(p.x + p.w * 0.5, p.y + p.h * 0.5, 8, mCol(WATER), 48, 36, 220)
  }
  if (wasG && !p.onGround && p.vy < -100) {
    puff(p.x + p.w * 0.5, p.y + p.h, 5, mCol(footMat()), 32, 18, 200)
  }
  if (!wasG && p.onGround && oldVy > 75) {
    puff(p.x + p.w * 0.5, p.y + p.h, oldVy > 165 ? 9 : 5, mCol(footMat()), 38, 22, 220)
  }

  if (p.onGround && Math.abs(p.vx) > 22) {
    stepT += dt
    if (stepT > 0.14) {
      stepT = 0
      addPt(
        p.x + p.w * 0.5 - p.facing * 2,
        p.y + p.h - 1,
        -p.facing * (12 + Math.random() * 18),
        -(12 + Math.random() * 18),
        mCol(footMat()),
        0.2 + Math.random() * 0.16,
        180,
        1
      )
    }
  } else if (wet && (Math.abs(p.vx) > 18 || Math.abs(p.vy) > 18)) {
    stepT += dt
    if (stepT > 0.18) {
      stepT = 0
      addPt(p.x + p.w * 0.5, p.y + 3, (Math.random() - 0.5) * 10, -18 - Math.random() * 10, '#b8d4e3', 0.35 + Math.random() * 0.25, -25, 1)
    }
  } else {
    stepT = 0.08
  }

  let nxt = 'idle'
  if (p.hurtT > 0 || p.dead) nxt = 'hurt'
  else if (wet && !p.onGround) nxt = 'swim'
  else if (!p.onGround) nxt = p.vy < 0 ? 'jump' : 'fall'
  else if (Math.abs(p.vx) > 12) nxt = 'run'

  if (nxt !== anim) {
    anim = nxt
    animT = 0
  } else {
    animT += dt
  }

  for (let k = 0; k < motes.length; k++) {
    let m = motes[k]
    m.ph += dt * 1.6
    m.x += m.vx * dt
    m.y += Math.sin(m.ph) * 4 * dt
    if (m.x < 0) {
      m.x += W
      m.y = Math.random() * (H * 0.7)
    }
  }

  for (let k = pts.length - 1; k >= 0; k--) {
    let q = pts[k]
    q.lf -= dt
    if (q.lf <= 0) {
      pts.splice(k, 1)
      continue
    }
    q.vy += q.g * dt
    q.x += q.vx * dt
    q.y += q.vy * dt
  }

  wasG = p.onGround
  wasW = wet
  oldVy = p.vy
})

drawBase = () => {
  let cx = Math.floor(camX)
  ctx.fillStyle = '#241e22'
  ctx.fillRect(0, 0, W, H)

  for (let i = 0; i < hooks.drawWorld.length; i++) {
    hooks.drawWorld[i](cx)
  }

  drawSpr(cx)
  drawPts(cx)

  for (let i = 0; i < hooks.drawHud.length; i++) {
    hooks.drawHud[i](cx)
  }
}


let shk = 0
let hitFl = 0
let fallPeak = 0

const skull = [
  '..xxxx..',
  '.xxxxxx.',
  'xx.xx.xx',
  'xx.xx.xx',
  '.xxxxxx.',
  '..x..x..',
  '.xx..xx.'
]

function resetHp() {
  p.hp = 5
  p.maxHp = 5
  p.inv = 0
  p.hurtT = 0
  p.air = 1
  p.suffT = 0
  p.buried = false
  p.dead = false
  p.deadT = 0
  shk = 0
  hitFl = 0
  fallPeak = 0
}

resetHp()

const _init3 = initChunks
initChunks = s => {
  _init3(s)
  pts.length = 0
  resetHp()
}

function hurt(dmg, kx, ky, col) {
  if (p.dead || p.inv > 0) return
  p.hp = Math.max(0, p.hp - dmg)
  p.inv = 0.9
  p.hurtT = 0.24
  p.vx = kx
  p.vy = ky
  p.onGround = false
  shk = 4.5
  hitFl = 0.24
  puff(p.x + p.w * 0.5, p.y + p.h * 0.5, 10, col || '#e86a2c', 55, 30, 180)
  if (p.hp <= 0) {
    p.dead = true
    p.deadT = 0
    shk = 7
    puff(p.x + p.w * 0.5, p.y + p.h * 0.5, 18, '#d69e54', 70, 42, 220)
  }
}

function checkHaz(dt) {
  if (p.dead) return

  let x0 = Math.floor(p.x / CELL)
  let x1 = Math.floor((p.x + p.w - 0.01) / CELL)
  let y0 = Math.floor(p.y / CELL)
  let y1 = Math.floor((p.y + p.h - 0.01) / CELL)

  let wet = wetCnt(p.x, p.y) >= 6
  if (wet) {
    fallPeak = 0
  } else if (!p.onGround) {
    if (p.vy > fallPeak) fallPeak = p.vy
  } else {
    if (fallPeak > 246) {
      hurt(1, p.vx * 0.35, -95, mCol(footMat()))
      fallPeak = 0
      return
    }
    fallPeak = 0
  }

  let fx = 0
  let fcnt = 0
  for (let wy = y0; wy <= y1; wy++) {
    for (let wx = x0; wx <= x1; wx++) {
      if (wCell(wx, wy) === FIRE) {
        fx += wx * CELL + 1
        fcnt++
      }
    }
  }
  for (let wx = x0; wx <= x1; wx++) {
    let bm = wCell(wx, y1 + 1)
    if (window.isHot && window.isHot(bm)) {
      fx += wx * CELL + 1
      fcnt++
    }
  }

  if (fcnt > 0 && p.inv <= 0) {
    let dir = p.x + p.w * 0.5 < fx / fcnt ? -1 : 1
    hurt(1, dir * 95, -135, mCol(FIRE))
    return
  }

  let hs = 0
  let hw = 0
  let hc = 0
  for (let wx = x0; wx <= x1; wx++) {
    hc++
    let m = wCell(wx, y0)
    if (solid(m)) hs++
    else if (m === WATER) hw++
  }

  p.buried = hs >= hc
  let sub = hw >= hc

  if (p.buried) {
    p.air = Math.max(0, p.air - dt * 0.52)
  } else if (sub) {
    p.air = Math.max(0, p.air - dt * 0.16)
  } else {
    p.air = Math.min(1, p.air + dt * 0.7)
    p.suffT = 0
  }

  if (p.air <= 0) {
    p.suffT += dt
    if (p.suffT >= 0.85) {
      p.suffT = 0
      hurt(1, p.vx * 0.3, -45, p.buried ? mCol(SAND) : '#b8d4e3')
    }
  }

  if (p.y > H + 10) {
    p.inv = 0
    hurt(p.hp, 0, 0, '#d9cbb8')
  }
}

hooks.keyDown.push(e => {
  if (e.code === 'Enter' && p.dead) initChunks(sd)
})

const _upd1 = updateBase
const _flr3 = floorOverride
let _hLock = false
let _kvx = 0

floorOverride = dt => {
  if (_hLock) {
    p.vx = _kvx * Math.pow(0.18, dt)
    p.x = prevX + p.vx * dt
  }
  _flr3(dt)
}

updateBase = dt => {
  if (shk > 0) shk = Math.max(0, shk - dt * 22)
  if (hitFl > 0) hitFl = Math.max(0, hitFl - dt)
  if (p.inv > 0) p.inv = Math.max(0, p.inv - dt)
  if (p.hurtT > 0) p.hurtT = Math.max(0, p.hurtT - dt)

  if (p.dead) {
    p.deadT += dt
    p.vx *= Math.pow(0.01, dt)
    p.vy = Math.min(260, p.vy + 460 * dt)
    p.onGround = false
    stepMoveX(p.vx * dt)
    stepMoveY(p.vy * dt)
    prevX = p.x
    prevY = p.y
    anim = 'hurt'
    animT += dt
    acc += dt
    if (acc > STEP * 3) acc = STEP * 3
    while (acc >= STEP) {
      stepSim()
      acc -= STEP
    }
    for (let k = pts.length - 1; k >= 0; k--) {
      let q = pts[k]
      q.lf -= dt
      if (q.lf <= 0) {
        pts.splice(k, 1)
        continue
      }
      q.vy += q.g * dt
      q.x += q.vx * dt
      q.y += q.vy * dt
    }
    return
  }

  _hLock = p.hurtT > 0
  _kvx = p.vx
  let sv = null
  if (_hLock) {
    sv = [keys.ArrowLeft, keys.ArrowRight, keys.KeyA, keys.KeyD, keys.Space, keys.ArrowUp, keys.KeyW]
    keys.ArrowLeft = keys.ArrowRight = keys.KeyA = keys.KeyD = keys.Space = keys.ArrowUp = keys.KeyW = false
  }
  _upd1(dt)
  if (sv) {
    keys.ArrowLeft = sv[0]
    keys.ArrowRight = sv[1]
    keys.KeyA = sv[2]
    keys.KeyD = sv[3]
    keys.Space = sv[4]
    keys.ArrowUp = sv[5]
    keys.KeyW = sv[6]
  }
  _hLock = false
  checkHaz(dt)
}

function drawVitals() {
  let pw = 8
  let gap = 2
  let tot = p.maxHp * pw + (p.maxHp - 1) * gap
  let sx = W - tot - 6

  for (let i = 0; i < p.maxHp; i++) {
    let x = sx + i * (pw + gap)
    ctx.fillStyle = '#1b1619'
    ctx.fillRect(x - 1, 5, pw + 2, 7)
    ctx.fillStyle = i < p.hp ? '#c94d3b' : '#3a3134'
    ctx.fillRect(x, 6, pw, 5)
    if (i < p.hp) {
      ctx.fillStyle = '#e07a5f'
      ctx.fillRect(x, 6, pw, 1)
    }
  }

  if (p.air < 0.99 && !p.dead) {
    ctx.fillStyle = '#1b1619'
    ctx.fillRect(sx - 1, 14, tot + 2, 5)
    ctx.fillStyle = '#2d2629'
    ctx.fillRect(sx, 15, tot, 3)
    ctx.fillStyle = p.buried ? '#c9a66b' : '#6ca8c9'
    ctx.fillRect(sx, 15, Math.round(tot * p.air), 3)
  }

  if (hitFl > 0) {
    ctx.fillStyle = 'rgba(201, 77, 59, ' + (hitFl * 0.9).toFixed(2) + ')'
    ctx.fillRect(0, 0, W, 3)
    ctx.fillRect(0, H - 3, W, 3)
    ctx.fillRect(0, 0, 3, H)
    ctx.fillRect(W - 3, 0, 3, H)
  }

  if (p.dead) {
    let a = Math.min(0.55, p.deadT * 1.4)
    ctx.fillStyle = 'rgba(20, 16, 18, ' + a.toFixed(2) + ')'
    ctx.fillRect(0, 0, W, H)

    let bx = (W >> 1) - 16
    let by = (H >> 1) - 16
    ctx.fillStyle = '#1b1619'
    ctx.fillRect(bx, by, 32, 32)
    ctx.strokeStyle = '#63534c'
    ctx.strokeRect(bx + 0.5, by + 0.5, 31, 31)

    ctx.fillStyle = '#d9cbb8'
    for (let y = 0; y < skull.length; y++) {
      let row = skull[y]
      for (let x = 0; x < row.length; x++) {
        if (row[x] === 'x') ctx.fillRect(bx + 8 + x * 2, by + 7 + y * 2, 2, 2)
      }
    }

    if ((Math.floor(p.deadT * 3) & 1) === 0) {
      ctx.fillStyle = '#c94d3b'
      ctx.fillRect(bx + 6, by + 25, 20, 2)
    }
  }
}

const _drw4 = drawBase
drawBase = () => {
  let ox = shk > 0 ? Math.round((Math.random() - 0.5) * shk) : 0
  let oy = shk > 0 ? Math.round((Math.random() - 0.5) * shk) : 0
  ctx.fillStyle = '#241e22'
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  ctx.translate(ox, oy)
  _drw4()
  ctx.restore()
  drawVitals()
}


const RW_N = 300
const RW_G = 150

const rwF = Array.from({ length: RW_N }, () => ({
  x: 0, y: 0, vx: 0, vy: 0, fac: 1, og: false,
  hp: 5, inv: 0, ht: 0, air: 1, st: 0, bur: false,
  dead: false, dt: 0, an: 'idle', at: 0, cx: 0, fp: 0
}))

const rwG = Array.from({ length: RW_G }, () => ({
  g: new Uint8Array(GW * GH),
  t: new Uint8Array(GW * GH),
  l: new Uint8Array(GW * GH),
  o: -1
}))

const rwTr = []
let rwHead = 0
let rwLen = 0
let rwAcc = 0
let rwOn = false
let rwFx = 0
let rwScan = 0
let rwPopC = 0

const rwIcon = [
  '...xx....xx.',
  '..xxx...xxx.',
  '.xxxx..xxxx.',
  'xxxxx.xxxxx.',
  '.xxxx..xxxx.',
  '..xxx...xxx.',
  '...xx....xx.'
]

function pushRw() {
  let f = rwF[rwHead]
  f.x = p.x
  f.y = p.y
  f.vx = p.vx
  f.vy = p.vy
  f.fac = p.facing
  f.og = p.onGround
  f.hp = p.hp
  f.inv = p.inv
  f.ht = p.hurtT
  f.air = p.air
  f.st = p.suffT
  f.bur = p.buried
  f.dead = p.dead
  f.dt = p.deadT
  f.an = anim
  f.at = animT
  f.cx = camX
  f.fp = fallPeak

  if ((rwHead & 1) === 0) {
    let s = rwG[rwHead >> 1]
    s.g.set(grid)
    s.t.set(tint)
    s.l.set(life)
    s.o = origin
  }

  rwHead = (rwHead + 1) % RW_N
  if (rwLen < RW_N) rwLen++
}

function popRw() {
  if (rwLen <= 0) return
  rwHead = (rwHead - 1 + RW_N) % RW_N
  rwLen--
  rwPopC++

  if (rwPopC % 3 === 0) {
    rwTr.unshift({ x: p.x, y: p.y, fac: p.facing, fr: curFrame() })
    if (rwTr.length > 4) rwTr.pop()
  }

  let f = rwF[rwHead]
  p.x = f.x
  p.y = f.y
  p.vx = f.vx
  p.vy = f.vy
  p.facing = f.fac
  p.onGround = f.og
  p.hp = f.hp
  p.inv = f.inv
  p.hurtT = f.ht
  p.air = f.air
  p.suffT = f.st
  p.buried = f.bur
  p.dead = f.dead
  p.deadT = f.dt
  anim = f.an
  animT = f.at
  camX = f.cx
  fallPeak = f.fp
  prevX = f.x
  prevY = f.y
  wasG = f.og
  oldVy = f.vy

  if ((rwHead & 1) === 0) {
    let s = rwG[rwHead >> 1]
    grid.set(s.g)
    tint.set(s.t)
    life.set(s.l)
    origin = s.o
  }
}

function resetRw() {
  rwHead = 0
  rwLen = 0
  rwAcc = 0
  rwOn = false
  rwFx = 0
  rwPopC = 0
  rwTr.length = 0
  pushRw()
}

resetRw()

const _init5 = initChunks
initChunks = s => {
  _init5(s)
  resetRw()
}

const _upd5 = updateBase
updateBase = dt => {
  let want = !!(keys.KeyR || keys.ShiftLeft || keys.ShiftRight)

  if (want && (rwLen > 0 || rwOn)) {
    rwOn = true
    rwFx = Math.min(1, rwFx + dt * 11)
    rwScan = (rwScan - dt * 140 + H) % H
    shk = 0
    hitFl = 0

    if (rwLen > 0) {
      rwAcc += dt
      if (rwAcc > STEP * 3) rwAcc = STEP * 3
      while (rwAcc >= STEP && rwLen > 0) {
        popRw()
        rwAcc -= STEP
      }
      if (Math.random() < 0.45) {
        addPt(
          p.x + Math.random() * p.w,
          p.y + Math.random() * p.h,
          (Math.random() - 0.5) * 24,
          -14 - Math.random() * 20,
          '#9ad4e8',
          0.16 + Math.random() * 0.14,
          -35,
          1
        )
      }
    }

    for (let k = pts.length - 1; k >= 0; k--) {
      let q = pts[k]
      q.lf -= dt * 1.4
      if (q.lf <= 0) {
        pts.splice(k, 1)
        continue
      }
      q.x += q.vx * dt
      q.y += q.vy * dt
    }
    return
  }

  if (rwOn) {
    rwOn = false
    rwTr.length = 0
    prevX = p.x
    prevY = p.y
    wasG = p.onGround
    oldVy = p.vy
    acc = 0
    rwAcc = 0
  }

  rwFx = Math.max(0, rwFx - dt * 9)
  _upd5(dt)

  if (!(p.dead && p.deadT > 0.3)) {
    rwAcc += dt
    if (rwAcc > STEP * 3) rwAcc = STEP * 3
    while (rwAcc >= STEP) {
      pushRw()
      rwAcc -= STEP
    }
  }
}

function drawRwGhost(cx) {
  for (let i = 0; i < rwTr.length; i++) {
    let tr = rwTr[i]
    let px = Math.round(tr.x) - cx
    let py = Math.round(tr.y)
    let flp = tr.fac < 0
    ctx.globalAlpha = 0.38 - i * 0.08
    ctx.fillStyle = i === 0 ? '#a8dced' : '#5e9bb5'
    for (let y = 0; y < tr.fr.length; y++) {
      let row = tr.fr[y]
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '.') continue
        ctx.fillRect(px + (flp ? 7 - x : x), py + y, 1, 1)
      }
    }
  }
  ctx.globalAlpha = 1
}

function drawRwFx() {
  let cx = Math.floor(camX)
  if (rwTr.length > 0 && rwOn) drawRwGhost(cx)

  if (rwFx > 0.01) {
    ctx.fillStyle = 'rgba(30, 52, 74, ' + (0.24 * rwFx).toFixed(2) + ')'
    ctx.fillRect(0, 0, W, H)

    ctx.fillStyle = 'rgba(12, 18, 28, ' + (0.22 * rwFx).toFixed(2) + ')'
    for (let y = 0; y < H; y += 3) {
      ctx.fillRect(0, y, W, 1)
    }

    let b1 = Math.floor(rwScan)
    let b2 = Math.floor((rwScan + H * 0.55) % H)
    ctx.fillStyle = 'rgba(168, 220, 237, ' + (0.14 * rwFx).toFixed(2) + ')'
    ctx.fillRect(0, b1, W, 3)
    ctx.fillRect(0, b2, W, 2)

    ctx.strokeStyle = 'rgba(138, 206, 230, ' + (0.65 * rwFx).toFixed(2) + ')'
    ctx.strokeRect(1.5, 1.5, W - 3, H - 3)

    if ((Math.floor(performance.now() / 160) & 1) === 0) {
      let ix = W - 18
      let iy = 22
      ctx.fillStyle = '#a8dced'
      for (let y = 0; y < rwIcon.length; y++) {
        let row = rwIcon[y]
        for (let x = 0; x < row.length; x++) {
          if (row[x] === 'x') ctx.fillRect(ix + x, iy + y, 1, 1)
        }
      }
    }
  }

  let bw = 48
  let bx = 6
  let by = 16
  let pct = rwLen / RW_N
  ctx.fillStyle = '#1b1619'
  ctx.fillRect(bx - 1, by - 1, bw + 2, 5)
  ctx.fillStyle = '#2d2629'
  ctx.fillRect(bx, by, bw, 3)
  ctx.fillStyle = rwOn ? '#a8dced' : '#5e9bb5'
  ctx.fillRect(bx, by, Math.round(bw * pct), 3)

  ctx.fillStyle = '#1b1619'
  for (let s = 1; s < 5; s++) {
    ctx.fillRect(bx + Math.round((bw * s) / 5), by, 1, 3)
  }
}

const _drw5 = drawBase
drawBase = () => {
  _drw5()
  drawRwFx()
}

const MOSS = 8
const ASH = 9
const EMBER = 10

const BAND = CHUNK * 9
const BLW = 28

pal[MOSS] = [[78, 107, 68], [66, 94, 58], [92, 122, 76], [58, 82, 52]]
pal[ASH] = [[88, 82, 84], [76, 71, 74], [102, 95, 96], [68, 63, 66]]
pal[EMBER] = [[156, 56, 34], [188, 78, 38], [122, 46, 34], [214, 104, 44]]

swCol[MOSS] = '#4e6b44'
swCol[ASH] = '#585254'
swCol[EMBER] = '#bc4e26'

const cdirs = [[0, -1], [1, 0], [-1, 0], [0, 1]]

const bCol = [
  { sky: [36, 30, 34], r1: [43, 35, 39], r2: [51, 41, 45] },
  { sky: [29, 36, 34], r1: [35, 45, 41], r2: [42, 55, 49] },
  { sky: [24, 29, 38], r1: [31, 38, 51], r2: [38, 48, 64] },
  { sky: [38, 25, 24], r1: [49, 31, 29], r2: [61, 38, 35] }
]

const bCache = [0]

solid = m => m === SAND || m === STONE || m === WOOD || m === ASH || m === EMBER
loose = m => m === SAND || m === ASH
window.isHot = m => m === EMBER

hooks.keyDown.push(e => {
  if (e.code === 'Digit6') ms.mat = MOSS
  if (e.code === 'Digit7') ms.mat = ASH
  if (e.code === 'Digit8') ms.mat = EMBER
})

paintBrush = () => {
  if (!ms.down) return
  let wx = Math.floor((camX + ms.sx) / CELL)
  let gx = wx - origin * CHUNK
  let gy = Math.floor(ms.sy / CELL)
  let m = ms.btn === 2 ? EMPTY : ms.mat
  let r = ms.rad
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue
      let x = gx + dx, y = gy + dy
      if (!inB(x, y)) continue
      let cur = grid[y * GW + x]
      if ((m === SAND || m === ASH || m === WATER || m === FIRE) && Math.random() < 0.25) continue
      if (m === FIRE && (cur === WOOD || cur === MOSS)) {
        setC(x, y, FIRE, 70 + ((Math.random() * 40) | 0))
        continue
      }
      if (m !== EMPTY && m !== STONE && m !== WOOD && m !== EMBER && (cur === STONE || cur === WOOD || cur === EMBER)) continue
      setC(x, y, m)
    }
  }
}

doWat = (x, y, i) => {
  if (inB(x, y + 1)) {
    let bm = grid[(y + 1) * GW + x]
    if (bm === FIRE) {
      quench(x, y + 1, x, y)
      return
    }
    if (bm === EMBER) {
      setC(x, y + 1, STONE)
      setC(x, y, STEAM)
      moved[(y + 1) * GW + x] = 1
      moved[i] = 1
      return
    }
  }
  if (Math.random() < 0.015) tint[i] = (Math.random() * 4) | 0
  if (okWat(x, y + 1)) return sw(i, (y + 1) * GW + x)
  let d = Math.random() < 0.5 ? -1 : 1
  if (okWat(x + d, y + 1)) return sw(i, (y + 1) * GW + x + d)
  if (okWat(x - d, y + 1)) return sw(i, (y + 1) * GW + x - d)
  if (!slideWat(x, y, d)) slideWat(x, y, -d)
}

doFire = (x, y, i) => {
  for (let k = 0; k < fdirs.length; k++) {
    let nx = x + fdirs[k][0]
    let ny = y + fdirs[k][1]
    if (!inB(nx, ny)) continue
    let ni = ny * GW + nx
    let nm = grid[ni]
    if (nm === WATER) return quench(x, y, nx, ny)
    if (nm === WOOD && Math.random() < (fdirs[k][1] < 0 ? 0.08 : 0.035)) {
      setC(nx, ny, FIRE, 65 + ((Math.random() * 45) | 0))
      moved[ni] = 1
    } else if (nm === MOSS && Math.random() < (fdirs[k][1] < 0 ? 0.16 : 0.1)) {
      setC(nx, ny, FIRE, 28 + ((Math.random() * 22) | 0))
      moved[ni] = 1
    }
  }
  if (life[i] <= 1) {
    setC(x, y, Math.random() < 0.35 ? SMOKE : EMPTY)
    return
  }
  life[i]--
  if (Math.random() < 0.35) tint[i] = (Math.random() * 4) | 0
  if (inB(x, y - 1) && grid[(y - 1) * GW + x] === EMPTY && Math.random() < 0.05) {
    setC(x, y - 1, SMOKE)
    moved[(y - 1) * GW + x] = 1
  }
  if (life[i] < 45 && Math.random() < 0.55) {
    let d = Math.random() < 0.5 ? -1 : 1
    if (okGas(x, y - 1, 0)) sw(i, (y - 1) * GW + x)
    else if (okGas(x + d, y - 1, 0)) sw(i, (y - 1) * GW + x + d)
  }
}

function doAsh(x, y, i) {
  if (Math.random() < 0.25) return
  if (okSand(x, y + 1)) {
    if (grid[(y + 1) * GW + x] === WATER && Math.random() < 0.65) return
    let dr = Math.random() < 0.35 ? (Math.random() < 0.5 ? -1 : 1) : 0
    if (dr !== 0 && okSand(x + dr, y + 1)) sw(i, (y + 1) * GW + x + dr)
    else sw(i, (y + 1) * GW + x)
    return
  }
  let d = Math.random() < 0.5 ? -1 : 1
  if (okSand(x + d, y + 1)) sw(i, (y + 1) * GW + x + d)
  else if (okSand(x - d, y + 1)) sw(i, (y + 1) * GW + x - d)
}

function doEmb(x, y, i) {
  if (Math.random() < 0.07) tint[i] = (Math.random() * 4) | 0
  for (let k = 0; k < cdirs.length; k++) {
    let nx = x + cdirs[k][0]
    let ny = y + cdirs[k][1]
    if (!inB(nx, ny)) continue
    let ni = ny * GW + nx
    let nm = grid[ni]
    if (nm === WATER) {
      setC(x, y, STONE)
      setC(nx, ny, STEAM)
      moved[i] = 1
      moved[ni] = 1
      return
    }
    if ((nm === WOOD || nm === MOSS) && Math.random() < 0.02) {
      setC(nx, ny, FIRE, 50 + ((Math.random() * 35) | 0))
      moved[ni] = 1
    }
  }
  if (inB(x, y - 1) && grid[(y - 1) * GW + x] === EMPTY && Math.random() < 0.011) {
    setC(x, y - 1, FIRE, 18 + ((Math.random() * 18) | 0))
    moved[(y - 1) * GW + x] = 1
  }
}

window.extraCell = (m, x, y, i) => {
  if (m === ASH) doAsh(x, y, i)
  else if (m === EMBER) doEmb(x, y, i)
}

function bandBio(b) {
  if (b <= 0) return 0
  while (bCache.length <= b) {
    let n = bCache.length
    let prev = bCache[n - 1]
    let pick = hInt(Math.imul(n, 2654435761) ^ 71) % 3
    bCache.push((prev + 1 + pick) % 4)
  }
  return bCache[b]
}

function bBlend(wx) {
  if (wx < 0) return { a: 0, b: 0, t: 0 }
  let band = Math.floor(wx / BAND)
  let loc = wx - band * BAND
  let a = bandBio(band)
  if (loc > BAND - BLW) {
    let f = (loc - (BAND - BLW)) / BLW
    let t = f * f * (3 - 2 * f)
    return { a, b: bandBio(band + 1), t }
  }
  return { a, b: a, t: 0 }
}

function bAt(wx) {
  let bl = bBlend(wx)
  return bl.t > 0.5 ? bl.b : bl.a
}

function bSurf(b, wx) {
  if (b === 0) return 60 + (n1(wx, 46, 1) - 0.5) * 26 + (n1(wx, 16, 2) - 0.5) * 9
  if (b === 1) {
    let raw = (n1(wx, 34, 5) - 0.5) * 22
    let st = Math.round(raw / 5) * 5
    return 58 + st * 0.7 + raw * 0.3 + (n1(wx, 12, 6) - 0.5) * 5
  }
  if (b === 2) return 68 + (n1(wx, 38, 8) - 0.5) * 18 + (n1(wx, 12, 9) - 0.5) * 8
  return 61 + (n1(wx, 28, 12) - 0.5) * 26 + (n1(wx, 9, 14) - 0.5) * 11
}

topY = wx => {
  let bl = bBlend(wx)
  let y = bSurf(bl.a, wx)
  if (bl.t > 0) y = y * (1 - bl.t) + bSurf(bl.b, wx) * bl.t
  if (wx < 26) {
    let t = Math.max(0, Math.min(1, (wx - 8) / 18))
    y = 63 * (1 - t) + y * t
  }
  return Math.max(34, Math.min(77, Math.round(y)))
}

function mkBridge(sx, hs, w0, w1, r, brk) {
  let by = WY - 2
  let a = Math.max(1, w0 - 2)
  let b = Math.min(CHUNK - 2, w1 + 2)
  for (let lx = a; lx <= b; lx++) {
    if (brk && r() < 0.16) continue
    putDet(sx + lx, by, WOOD, r)
    putDet(sx + lx, by + 1, WOOD, r)
  }
  for (let y = by + 2; y < hs[a]; y++) putDet(sx + a, y, WOOD, r)
  for (let y = by + 2; y < hs[b]; y++) putDet(sx + b, y, WOOD, r)
}

genC = (slot, cx) => {
  let r = rng(hInt(Math.imul(cx, 1597334677) ^ 91))
  let sx = slot * CHUNK
  let hs = new Int16Array(CHUNK)
  let rfs = new Int16Array(CHUNK)

  for (let lx = 0; lx < CHUNK; lx++) {
    let wx = cx * CHUNK + lx
    let gx = sx + lx
    let bl = bBlend(wx)
    let b = bl.t > 0.5 ? bl.b : bl.a
    let sy = topY(wx)
    hs[lx] = sy

    for (let y = 0; y < GH; y++) {
      let i = y * GW + gx
      grid[i] = 0
      tint[i] = 0
      life[i] = 0
    }

    let cw = 0
    if (bl.a === 2 && bl.b === 2) cw = 1
    else if (bl.a === 2) cw = 1 - bl.t
    else if (bl.b === 2) cw = bl.t

    let ry = 0
    if (cw > 0.08) {
      let cap = Math.min(sy, WY) - 24
      let tgt = Math.min(cap, Math.round(13 + n1(wx, 18, 19) * 12))
      ry = Math.max(0, Math.round(tgt * cw))
      for (let y = 0; y < ry; y++) putDet(gx, y, STONE, r)
      if (cw > 0.5 && r() < 0.12 && ry + 6 < cap) {
        let dp = 2 + ((r() * 5) | 0)
        for (let y = ry; y < ry + dp; y++) putDet(gx, y, STONE, r)
      }
    }
    rfs[lx] = ry

    if (sy > WY && b !== 3) {
      for (let y = WY; y < sy; y++) putDet(gx, y, WATER, r)
    }

    if (b === 3) {
      let ad = 3 + Math.floor(n1(wx, 10, 15) * 5)
      let st = Math.min(GH, sy + ad)
      if (sy > WY + 1) {
        for (let y = sy; y < Math.min(GH, sy + 2); y++) putDet(gx, y, EMBER, r)
        for (let y = sy + 2; y < GH; y++) putDet(gx, y, STONE, r)
        if (r() < 0.25) putDet(gx, sy - 1, FIRE, r, 45)
      } else {
        for (let y = sy; y < st; y++) putDet(gx, y, ASH, r)
        for (let y = st; y < GH; y++) putDet(gx, y, STONE, r)
      }
    } else if (b === 1) {
      let td = 2 + Math.floor(n1(wx, 11, 16) * 3)
      let st = Math.min(GH, sy + td)
      if (sy <= WY) {
        putDet(gx, sy - 1, MOSS, r)
        if (r() < 0.45) putDet(gx, sy - 2, MOSS, r)
      }
      for (let y = sy; y < st; y++) putDet(gx, y, r() < 0.65 ? SAND : STONE, r)
      for (let y = st; y < GH; y++) putDet(gx, y, STONE, r)
    } else {
      let sd0 = (b === 0 ? 5 : 3) + Math.floor(n1(wx, 12, 4) * (b === 0 ? 8 : 4))
      let st = Math.min(GH, sy + sd0)
      for (let y = sy; y < st; y++) putDet(gx, y, SAND, r)
      for (let y = st; y < GH; y++) {
        putDet(gx, y, y < GH - 4 && y > st + 3 && h01(wx * 31 + y * 17, 7) < 0.08 ? SAND : STONE, r)
      }
    }
  }

  if (cx < 1) return
  let mb = bAt(cx * CHUNK + (CHUNK >> 1))

  let w0 = -1, w1 = -1
  for (let lx = 2; lx < CHUNK - 2; lx++) {
    if (hs[lx] > WY) {
      if (w0 < 0) w0 = lx
      w1 = lx
    }
  }

  if (w0 >= 0 && w1 - w0 >= 6 && mb !== 3 && r() < 0.72) {
    mkBridge(sx, hs, w0, w1, r, false)
    return
  }

  if (mb === 1 && r() < 0.72) {
    let rx = 4 + ((r() * (CHUNK - 16)) | 0)
    let rw = 10 + ((r() * 5) | 0)
    let by = Math.min(hs[rx], hs[rx + rw - 1])
    if (by <= WY - 1 && by > 38) {
      let ty = by - (8 + ((r() * 4) | 0))
      for (let y = ty; y < hs[rx] + 1; y++) {
        putDet(sx + rx, y, STONE, r)
        putDet(sx + rx + 1, y, STONE, r)
      }
      for (let y = ty; y < hs[rx + rw - 1] + 1; y++) {
        putDet(sx + rx + rw - 2, y, STONE, r)
        putDet(sx + rx + rw - 1, y, STONE, r)
      }
      for (let lx = rx; lx < rx + rw; lx++) {
        putDet(sx + lx, ty, WOOD, r)
        putDet(sx + lx, ty + 1, WOOD, r)
        if (r() < 0.75) putDet(sx + lx, ty - 1, MOSS, r)
        if (lx > rx + 2 && lx < rx + rw - 3 && r() < 0.35) {
          let vl = 2 + ((r() * 5) | 0)
          for (let vy = 0; vy < vl; vy++) putDet(sx + lx, ty + 2 + vy, MOSS, r)
        }
      }
    }
    return
  }

  if (mb === 2 && r() < 0.65) {
    let px = 4 + ((r() * (CHUNK - 14)) | 0)
    let pw = 8 + ((r() * 5) | 0)
    let py = WY - 3
    if (rfs[px] < py - 14) {
      for (let lx = px; lx < px + pw; lx++) {
        putDet(sx + lx, py, WOOD, r)
        putDet(sx + lx, py + 1, WOOD, r)
      }
      for (let y = py + 2; y < hs[px]; y++) putDet(sx + px, y, WOOD, r)
      for (let y = py + 2; y < hs[px + pw - 1]; y++) putDet(sx + px + pw - 1, y, WOOD, r)
    }
    return
  }

  if (mb === 3) {
    if (w0 >= 0 && w1 - w0 >= 5 && r() < 0.65) {
      mkBridge(sx, hs, w0, w1, r, true)
    } else if (r() < 0.58) {
      let vx = 6 + ((r() * (CHUNK - 12)) | 0)
      let vy = hs[vx]
      for (let dx = -2; dx <= 2; dx++) {
        putDet(sx + vx + dx, vy, EMBER, r)
        putDet(sx + vx + dx, vy + 1, STONE, r)
      }
      putDet(sx + vx, vy - 1, FIRE, r, 65)
    }
    return
  }

  if (r() < 0.44) {
    let rx = 5 + ((r() * (CHUNK - 16)) | 0)
    let rw = 8 + ((r() * 6) | 0)
    let by = Math.min(hs[rx], hs[rx + rw - 1])
    if (by <= WY - 2 && by > 38) {
      let ty = by - (7 + ((r() * 4) | 0))
      for (let y = ty; y < hs[rx] + 1; y++) {
        putDet(sx + rx, y, WOOD, r)
        putDet(sx + rx + 1, y, WOOD, r)
      }
      for (let y = ty; y < hs[rx + rw - 1] + 1; y++) {
        putDet(sx + rx + rw - 2, y, WOOD, r)
        putDet(sx + rx + rw - 1, y, WOOD, r)
      }
      for (let lx = rx; lx < rx + rw; lx++) {
        putDet(sx + lx, ty, WOOD, r)
        putDet(sx + lx, ty + 1, WOOD, r)
        if (r() < 0.55) putDet(sx + lx, ty - 1, SAND, r)
      }
      if (r() < 0.35) {
        let fx = sx + rx + (rw >> 1)
        putDet(fx, ty, FIRE, r, 85)
        putDet(fx + 1, ty, FIRE, r, 75)
      }
    }
  } else if (r() < 0.28) {
    let fx = 6 + ((r() * (CHUNK - 12)) | 0)
    let fy = hs[fx]
    if (fy <= WY - 2) {
      for (let dx = -2; dx <= 2; dx++) putDet(sx + fx + dx, fy, STONE, r)
      putDet(sx + fx - 1, fy - 1, WOOD, r)
      putDet(sx + fx, fy - 1, WOOD, r)
      putDet(sx + fx + 1, fy - 1, WOOD, r)
      putDet(sx + fx, fy - 2, FIRE, r, 90)
    }
  }
}

function lCol(a, b, t) {
  let r = Math.round(a[0] + (b[0] - a[0]) * t)
  let g = Math.round(a[1] + (b[1] - a[1]) * t)
  let bl = Math.round(a[2] + (b[2] - a[2]) * t)
  return 'rgb(' + r + ',' + g + ',' + bl + ')'
}

hooks.drawWorld[0] = cx => {
  let bl = bBlend(Math.floor((cx + W * 0.5) / CELL))
  let a = bCol[bl.a]
  let b = bCol[bl.b]
  ctx.fillStyle = lCol(a.sky, b.sky, bl.t)
  ctx.fillRect(0, 0, W, H)
  drawRidge(cx, 0.14, 96, 36, 70, 11, lCol(a.r1, b.r1, bl.t))
  drawRidge(cx, 0.3, 114, 30, 42, 13, lCol(a.r2, b.r2, bl.t))
}

hooks.drawHud[0] = cx => {
  let mats = [SAND, STONE, WATER, WOOD, FIRE, MOSS, ASH, EMBER]
  for (let k = 0; k < mats.length; k++) {
    let m = mats[k]
    ctx.fillStyle = swCol[m]
    ctx.fillRect(6 + k * 9, 6, 6, 6)
    ctx.strokeStyle = ms.mat === m ? '#d9cbb8' : '#3a332e'
    ctx.strokeRect(5.5 + k * 9, 5.5, 7, 7)
  }
  ctx.strokeStyle = 'rgba(217, 203, 184, 0.45)'
  let mx = Math.floor((cx + ms.sx) / CELL) * CELL - cx
  let my = Math.floor(ms.sy / CELL) * CELL
  ctx.strokeRect(mx - ms.rad * CELL + 0.5, my - ms.rad * CELL + 0.5, (ms.rad * 2 + 1) * CELL, (ms.rad * 2 + 1) * CELL)
}

hooks.update.push(() => {
  if (rwOn || p.dead) return
  let b = bAt(Math.floor((camX + W * 0.5) / CELL))
  if (b === 3 && Math.random() < 0.12) {
    addPt(camX + Math.random() * W, H - 8, -8 - Math.random() * 14, -22 - Math.random() * 24, '#e86a2c', 0.65 + Math.random() * 0.5, -18, 1)
  } else if (b === 1 && Math.random() < 0.08) {
    addPt(camX + Math.random() * W, 30 + Math.random() * 90, -6 + Math.random() * 12, -8 - Math.random() * 8, '#95b57c', 0.8 + Math.random() * 0.6, -4, 1)
  }
})

const _init6 = initChunks
initChunks = s => {
  bCache.length = 1
  bCache[0] = 0
  _init6(s)
}

initChunks(sd)


const rels = []
const relSeen = new Set()
const colRel = new Set()
const relLog = []
const pops = []
const dTr = []

let bestX = 48
let distPts = 0
let relPts = 0
let combo = 0
let cmbT = 0
let dashT = 0
let dashCd = 0
let dashDir = 1
let dashTick = 0

const rw8 = Array.from({ length: RW_N }, () => ({
  bx: 48, dp: 0, rp: 0, cmb: 0, ct: 0, cd: 0, dt: 0, dd: 1, rl: 0
}))

const gShd = [
  '..y..',
  '.ywy.',
  'ywgwy',
  '.ygy.',
  '..g..'
]

const gIdl = [
  '..oo..',
  '.oyyo.',
  'oywyyo',
  'oyyyyo',
  '.oooo.',
  '..oo..'
]

const rPal = {
  y: '#e8c468',
  w: '#fff2c2',
  g: '#b88735',
  o: '#d97a36'
}

const mDig = {
  '0': ['xxx', 'x.x', 'x.x', 'x.x', 'xxx'],
  '1': ['.x.', 'xx.', '.x.', '.x.', 'xxx'],
  '2': ['xxx', '..x', 'xxx', 'x..', 'xxx'],
  '3': ['xxx', '..x', 'xxx', '..x', 'xxx'],
  '4': ['x.x', 'x.x', 'xxx', '..x', '..x'],
  '5': ['xxx', 'x..', 'xxx', '..x', 'xxx'],
  '6': ['xxx', 'x..', 'xxx', 'x.x', 'xxx'],
  '7': ['xxx', '..x', '..x', '.x.', '.x.'],
  '8': ['xxx', 'x.x', 'xxx', 'x.x', 'xxx'],
  '9': ['xxx', 'x.x', 'xxx', '..x', 'xxx'],
  '+': ['...', '.x.', 'xxx', '.x.', '...'],
  'x': ['...', 'x.x', '.x.', 'x.x', '...'],
  'm': ['...', '...', 'x.x', 'xxx', 'x.x']
}

function drawMini(str, x, y, col, shd) {
  let cx = x
  for (let i = 0; i < str.length; i++) {
    let gl = mDig[str[i]]
    if (!gl) {
      cx += 3
      continue
    }
    if (shd) {
      ctx.fillStyle = shd
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 3; c++) {
          if (gl[r][c] === 'x') ctx.fillRect(cx + c + 1, y + r + 1, 1, 1)
        }
      }
    }
    ctx.fillStyle = col
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 3; c++) {
        if (gl[r][c] === 'x') ctx.fillRect(cx + c, y + r, 1, 1)
      }
    }
    cx += 4
  }
}

function addPop(x, y, txt, col) {
  if (pops.length > 24) pops.shift()
  pops.push({ x, y, txt, col, lf: 0.72, max: 0.72 })
}

function spawnChunkRel(cx) {
  let r = rng(hInt(Math.imul(cx, 2246822519) ^ 37))
  let cnt = r() < 0.42 ? 2 : 1
  for (let k = 0; k < cnt; k++) {
    let lx = k === 0 ? 5 + ((r() * 11) | 0) : 17 + ((r() * 11) | 0)
    let wx = cx * CHUNK + lx
    let sy = topY(wx)
    let big = r() < 0.24
    let gy = sy > WY ? WY - (big ? 9 : 5) : sy - (big ? 11 : 6)
    while (gy < sy - 3 && solid(wCell(wx, gy))) gy++
    if (solid(wCell(wx, gy))) continue
    let id = cx * 8 + k
    rels.push({
      id,
      cx,
      x: wx * CELL,
      y: gy * CELL,
      big,
      val: big ? 150 : 50,
      ph: r() * 6.28,
      got: colRel.has(id)
    })
  }
}

function syncRel() {
  for (let cx = origin; cx < origin + SLOTS; cx++) {
    if (cx < 1 || relSeen.has(cx)) continue
    relSeen.add(cx)
    spawnChunkRel(cx)
  }
  if (rels.length > 90) {
    for (let i = rels.length - 1; i >= 0; i--) {
      if (Math.abs(rels[i].cx - origin) > 22) {
        relSeen.delete(rels[i].cx)
        rels.splice(i, 1)
      }
    }
  }
}

function carveDash() {
  let x0 = Math.floor((p.x + (dashDir > 0 ? 2 : -6)) / CELL)
  let x1 = Math.floor((p.x + p.w + (dashDir > 0 ? 6 : -2)) / CELL)
  let y0 = Math.floor((p.y - 2) / CELL)
  let y1 = Math.floor((p.y + p.h) / CELL)
  for (let wy = y0; wy <= y1; wy++) {
    for (let wx = x0; wx <= x1; wx++) {
      let m = wCell(wx, wy)
      let gx = wx - origin * CHUNK
      if (loose(m) || m === MOSS || m === FIRE) {
        setC(gx, wy, EMPTY)
        if (Math.random() < 0.55) {
          addPt(
            wx * CELL + 1,
            wy * CELL + 1,
            dashDir * (45 + Math.random() * 55),
            -(25 + Math.random() * 45),
            mCol(m),
            0.25 + Math.random() * 0.2,
            240,
            Math.random() < 0.4 ? 2 : 1
          )
        }
        if (loose(m)) {
          let tx = gx + dashDir * (2 + ((Math.random() * 3) | 0))
          let ty = wy - (3 + ((Math.random() * 4) | 0))
          if (inB(tx, ty) && grid[ty * GW + tx] === EMPTY) setC(tx, ty, m)
        }
      } else if (m === WATER && Math.random() < 0.2) {
        addPt(wx * CELL + 1, wy * CELL + 1, dashDir * 38, -32 - Math.random() * 20, mCol(WATER), 0.24, 220, 1)
      }
    }
  }
}

function startDash() {
  if (p.dead || rwOn || dashCd > 0 || p.hurtT > 0) return
  let mv = 0
  if (keys.ArrowLeft || keys.KeyA) mv -= 1
  if (keys.ArrowRight || keys.KeyD) mv += 1
  dashDir = mv !== 0 ? mv : p.facing
  p.facing = dashDir
  dashT = 0.16
  dashCd = 0.85
  dashTick = 0
  shk = Math.max(shk, 2.2)
  puff(p.x + p.w * 0.5, p.y + p.h * 0.6, 8, '#d69e54', 52, 18, 160)
}

function resetScore() {
  rels.length = 0
  relSeen.clear()
  colRel.clear()
  relLog.length = 0
  pops.length = 0
  dTr.length = 0
  bestX = 48
  distPts = 0
  relPts = 0
  combo = 0
  cmbT = 0
  dashT = 0
  dashCd = 0
  dashDir = 1
}

hooks.keyDown.push(e => {
  if ((e.code === 'KeyE' || e.code === 'KeyX') && !e.repeat) startDash()
})

const _flr7 = floorOverride
floorOverride = dt => {
  if (dashT > 0) {
    p.vx = dashDir * 195
    p.vy = Math.min(p.vy, 14)
    p.x = prevX + p.vx * dt
    p.y = prevY + p.vy * dt
    carveDash()
  }
  _flr7(dt)
}

hooks.update.push(dt => {
  if (rwOn) return
  syncRel()

  if (dashCd > 0) dashCd = Math.max(0, dashCd - dt)
  if (dashT > 0) {
    dashT = Math.max(0, dashT - dt)
    dashTick++
    if (dashTick % 2 === 0) {
      dTr.unshift({ x: p.x, y: p.y, fac: p.facing, fr: curFrame(), lf: 0.16 })
      if (dTr.length > 4) dTr.pop()
    }
  }
  for (let i = dTr.length - 1; i >= 0; i--) {
    dTr[i].lf -= dt
    if (dTr[i].lf <= 0) dTr.splice(i, 1)
  }

  if (cmbT > 0) {
    cmbT -= dt
    if (cmbT <= 0) {
      cmbT = 0
      combo = 0
    }
  }

  if (!p.dead) {
    if (p.x > bestX) {
      bestX = p.x
      distPts = Math.floor((bestX - 48) / 8)
    }

    let pcx = p.x + p.w * 0.5
    let pcy = p.y + p.h * 0.5
    for (let i = 0; i < rels.length; i++) {
      let r = rels[i]
      if (r.got) continue
      r.ph += dt * 4
      let ry = r.y + Math.sin(r.ph) * 2
      if (Math.abs(pcx - (r.x + 3)) < 8 && Math.abs(pcy - (ry + 3)) < 9) {
        r.got = true
        colRel.add(r.id)
        relLog.push(r.id)
        combo = Math.min(8, combo + 1)
        cmbT = 4.5
        let gain = r.val * combo
        relPts += gain
        puff(r.x + 3, ry + 3, r.big ? 12 : 7, r.big ? '#fff2c2' : '#e8c468', 55, 28, 120)
        addPop(r.x + 2, ry - 4, '+' + gain, r.big ? '#fff2c2' : '#e8c468')
        if (combo > 1) addPop(r.x + 2, ry - 11, 'x' + combo, '#d97a36')
      } else if (Math.random() < 0.012 && Math.abs(r.x - camX - W * 0.5) < W * 0.6) {
        addPt(r.x + 2 + Math.random() * 2, ry + Math.random() * 3, (Math.random() - 0.5) * 8, -10 - Math.random() * 10, '#fff2c2', 0.3, -10, 1)
      }
    }
  }

  for (let i = pops.length - 1; i >= 0; i--) {
    let q = pops[i]
    q.lf -= dt
    q.y -= 16 * dt
    if (q.lf <= 0) pops.splice(i, 1)
  }
})

hooks.drawWorld.push(cx => {
  for (let i = 0; i < dTr.length; i++) {
    let tr = dTr[i]
    let px = Math.round(tr.x) - cx
    let py = Math.round(tr.y)
    let flp = tr.fac < 0
    ctx.globalAlpha = Math.max(0, tr.lf * 2.4)
    ctx.fillStyle = '#e8c468'
    for (let y = 0; y < tr.fr.length; y++) {
      let row = tr.fr[y]
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '.') continue
        ctx.fillRect(px + (flp ? 7 - x : x), py + y, 1, 1)
      }
    }
  }
  ctx.globalAlpha = 1

  for (let i = 0; i < rels.length; i++) {
    let r = rels[i]
    if (r.got) continue
    let sx = Math.round(r.x) - cx
    if (sx < -10 || sx > W + 10) continue
    let sy = Math.round(r.y + Math.sin(r.ph) * 2)
    let sprR = r.big ? gIdl : gShd
    for (let y = 0; y < sprR.length; y++) {
      let row = sprR[y]
      for (let x = 0; x < row.length; x++) {
        let ch = row[x]
        if (ch === '.') continue
        ctx.fillStyle = rPal[ch]
        ctx.fillRect(sx + x, sy + y, 1, 1)
      }
    }
  }
})

hooks.drawHud.push(cx => {
  for (let i = 0; i < pops.length; i++) {
    let q = pops[i]
    let sx = Math.round(q.x) - cx
    let sy = Math.round(q.y)
    ctx.globalAlpha = Math.max(0, Math.min(1, q.lf / q.max))
    drawMini(q.txt, sx, sy, q.col, '#1b1619')
  }
  ctx.globalAlpha = 1

  let tot = String(distPts + relPts)
  let tw = tot.length * 4 - 1
  let tx = (W >> 1) - (tw >> 1)
  drawMini(tot, tx, 6, '#e8dcc8', '#1b1619')

  let dst = Math.floor((bestX - 48) / 16) + 'm'
  let dw = dst.length * 4 - 1
  drawMini(dst, (W >> 1) - (dw >> 1), 13, '#9e9286', '#1b1619')

  if (combo > 1 && cmbT > 0) {
    let ct = 'x' + combo
    drawMini(ct, tx + tw + 6, 6, '#e8c468', '#1b1619')
    let bw = 18
    ctx.fillStyle = '#1b1619'
    ctx.fillRect(tx + tw + 5, 13, bw + 2, 3)
    ctx.fillStyle = '#d97a36'
    ctx.fillRect(tx + tw + 6, 14, Math.round(bw * (cmbT / 4.5)), 1)
  }

  let dx = 58
  let dy = 16
  let dw2 = 20
  let ready = dashCd <= 0
  ctx.fillStyle = '#1b1619'
  ctx.fillRect(dx - 1, dy - 1, dw2 + 2, 5)
  ctx.fillStyle = '#2d2629'
  ctx.fillRect(dx, dy, dw2, 3)
  ctx.fillStyle = ready ? '#e8c468' : '#7a6340'
  ctx.fillRect(dx, dy, Math.round(dw2 * (1 - dashCd / 0.85)), 3)
})

const _push6 = pushRw
pushRw = () => {
  let f = rw8[rwHead]
  f.bx = bestX
  f.dp = distPts
  f.rp = relPts
  f.cmb = combo
  f.ct = cmbT
  f.cd = dashCd
  f.dt = dashT
  f.dd = dashDir
  f.rl = relLog.length
  _push6()
}

const _pop6 = popRw
popRw = () => {
  if (rwLen <= 0) return
  _pop6()
  let f = rw8[rwHead]
  bestX = f.bx
  distPts = f.dp
  relPts = f.rp
  combo = f.cmb
  cmbT = f.ct
  dashCd = f.cd
  dashT = f.dt
  dashDir = f.dd
  dTr.length = 0
  while (relLog.length > f.rl) {
    let id = relLog.pop()
    colRel.delete(id)
    for (let i = 0; i < rels.length; i++) {
      if (rels[i].id === id) {
        rels[i].got = false
        break
      }
    }
  }
}

const _init7 = initChunks
initChunks = s => {
  resetScore()
  _init7(s)
  syncRel()
}

initChunks(sd)


const mobs = []
const mobSeen = new Set()
const mobDead = new Set()
const mobLog = []
let kills = 0

const rw9 = Array.from({ length: RW_N }, () => ({ ml: 0, kl: 0, st: [] }))

const spCr0 = [
  '..dddd..',
  '.daaaad.',
  'daeyyeaa',
  'daaaaaad',
  '.dd..dd.',
  'd......d'
]

const spCr1 = [
  '..dddd..',
  '.daaaad.',
  'daeyyeaa',
  'daaaaaad',
  '..d..d..',
  '.d....d.'
]

const spWs0 = [
  '...f...',
  '..fof..',
  '.foyof.',
  'foywyof',
  '.foyof.',
  '..f.f..',
  '...f...'
]

const spWs1 = [
  '..f.f..',
  '.foyof.',
  'foywyof',
  'foyyyof',
  '.foof..',
  '..fof..',
  '..f....'
]

const mPal = {
  d: '#4f3a2e',
  a: '#8c6548',
  e: '#e8c468',
  y: '#fad45c',
  f: '#d44426',
  o: '#e86a2c',
  w: '#fff2c2'
}

function mobHit(x, y, w, h) {
  let x0 = Math.floor(x / CELL)
  let x1 = Math.floor((x + w - 0.01) / CELL)
  let y0 = Math.floor(y / CELL)
  let y1 = Math.floor((y + h - 0.01) / CELL)
  for (let wy = y0; wy <= y1; wy++) {
    for (let wx = x0; wx <= x1; wx++) {
      if (solid(wCell(wx, wy))) return 1
    }
  }
  return 0
}

function mobHas(x, y, w, h, mat) {
  let x0 = Math.floor(x / CELL)
  let x1 = Math.floor((x + w - 0.01) / CELL)
  let y0 = Math.floor(y / CELL)
  let y1 = Math.floor((y + h - 0.01) / CELL)
  for (let wy = y0; wy <= y1; wy++) {
    for (let wx = x0; wx <= x1; wx++) {
      if (wCell(wx, wy) === mat) return 1
    }
  }
  return 0
}

function spawnChunkMob(cx) {
  let r = rng(hInt(Math.imul(cx, 3266489917) ^ 53))
  if (r() > 0.72) return
  let b = bAt(cx * CHUNK + (CHUNK >> 1))
  let cnt = cx > 4 && r() < 0.28 ? 2 : 1
  for (let k = 0; k < cnt; k++) {
    let lx = k === 0 ? 6 + ((r() * 10) | 0) : 18 + ((r() * 10) | 0)
    let wx = cx * CHUNK + lx
    let sy = topY(wx)
    let wisp = b === 3 ? r() < 0.65 : (b === 2 ? r() < 0.55 : r() < 0.3)
    if (!wisp && sy > WY - 1) wisp = true
    let id = cx * 4 + k
    if (wisp) {
      let fy = (Math.min(sy, WY) - 10 - ((r() * 8) | 0)) * CELL
      if (fy < 24) fy = 24
      mobs.push({
        id, cx, k: 1,
        x: wx * CELL, y: fy, by: fy,
        vx: 0, vy: 0, w: 7, h: 7,
        d: r() < 0.5 ? -1 : 1,
        ph: r() * 6.28,
        burT: 0,
        dead: mobDead.has(id)
      })
    } else {
      mobs.push({
        id, cx, k: 0,
        x: wx * CELL, y: sy * CELL - 6, by: 0,
        vx: 0, vy: 0, w: 8, h: 6,
        d: r() < 0.5 ? -1 : 1,
        ph: r() * 6.28,
        burT: 0,
        dead: mobDead.has(id)
      })
    }
  }
}

function syncMob() {
  for (let cx = origin; cx < origin + SLOTS; cx++) {
    if (cx < 2 || mobSeen.has(cx)) continue
    mobSeen.add(cx)
    spawnChunkMob(cx)
  }
  if (mobs.length > 60) {
    for (let i = mobs.length - 1; i >= 0; i--) {
      if (Math.abs(mobs[i].cx - origin) > 22) {
        mobSeen.delete(mobs[i].cx)
        mobs.splice(i, 1)
      }
    }
  }
}

function killMob(m, base, col) {
  if (m.dead) return
  m.dead = true
  mobDead.add(m.id)
  mobLog.push(m.id)
  kills++
  combo = Math.min(8, combo + 1)
  cmbT = 4.5
  let gain = base * combo
  relPts += gain
  puff(m.x + m.w * 0.5, m.y + m.h * 0.5, 12, col, 62, 32, 180)
  addPop(m.x, m.y - 4, '+' + gain, col)
  if (combo > 1) addPop(m.x, m.y - 11, 'x' + combo, '#d97a36')
}

function stepCr(m, dt) {
  m.ph += dt * 10
  if (mobHas(m.x, m.y, m.w, m.h, FIRE) || mobHas(m.x, m.y + 2, m.w, m.h, EMBER)) {
    killMob(m, 75, '#e86a2c')
    return
  }

  if (mobHit(m.x, m.y, m.w, m.h)) {
    if (!mobHit(m.x, m.y - 2, m.w, m.h)) {
      m.y -= 2
      m.burT = 0
    } else {
      m.burT += dt
      if (m.burT > 1.15) killMob(m, 60, '#c9a66b')
      return
    }
  } else {
    m.burT = Math.max(0, m.burT - dt * 2)
  }

  m.vy = Math.min(200, m.vy + 420 * dt)
  let ny = m.y + m.vy * dt
  if (!mobHit(m.x, ny, m.w, m.h)) {
    m.y = ny
  } else {
    while (!mobHit(m.x, m.y + 1, m.w, m.h) && m.y < H) m.y += 1
    m.vy = 0
  }

  let spd = 24
  let nx = m.x + m.d * spd * dt
  let aheadX = Math.floor((m.d > 0 ? nx + m.w + 1 : nx - 1) / CELL)
  let footY = Math.floor((m.y + m.h + 2) / CELL)
  let midY = Math.floor((m.y + 2) / CELL)
  let drop = !solid(wCell(aheadX, footY)) && !solid(wCell(aheadX, footY + 1))
  let bad = wCell(aheadX, midY) === WATER || wCell(aheadX, footY) === WATER || wCell(aheadX, midY) === FIRE

  if (drop || bad) {
    m.d *= -1
  } else if (!mobHit(nx, m.y, m.w, m.h)) {
    m.x = nx
  } else if (!mobHit(nx, m.y - 2, m.w, m.h)) {
    m.x = nx
    m.y -= 2
  } else {
    m.d *= -1
  }

  if (Math.random() < 0.05) {
    addPt(m.x + 4, m.y + m.h, -m.d * 10, -10, '#c9a66b', 0.2, 160, 1)
  }

  if (p.dead) return
  let ov = p.x < m.x + m.w && p.x + p.w > m.x && p.y < m.y + m.h && p.y + p.h > m.y
  if (!ov) return

  if (dashT > 0) {
    shk = Math.max(shk, 3)
    killMob(m, 100, '#e8c468')
  } else if (p.vy > 18 && p.y + p.h - 4 <= m.y + 4) {
    p.vy = -155
    p.onGround = false
    fallPeak = 0
    shk = Math.max(shk, 2.5)
    killMob(m, 100, '#e8c468')
  } else if (p.inv <= 0) {
    let dir = p.x + p.w * 0.5 < m.x + m.w * 0.5 ? -1 : 1
    hurt(1, dir * 105, -135, '#c94d3b')
  }
}

function stepWs(m, dt) {
  m.ph += dt * 5.5

  if (mobHas(m.x, m.y, m.w, m.h, WATER)) {
    let x0 = Math.floor(m.x / CELL)
    let x1 = Math.floor((m.x + m.w) / CELL)
    let y0 = Math.floor(m.y / CELL)
    let y1 = Math.floor((m.y + m.h) / CELL)
    for (let wy = y0; wy <= y1; wy++) {
      for (let wx = x0; wx <= x1; wx++) {
        if (wCell(wx, wy) === WATER) setC(wx - origin * CHUNK, wy, STEAM)
      }
    }
    killMob(m, 80, '#b8d4e3')
    return
  }

  let dx = p.x + p.w * 0.5 - (m.x + 3.5)
  let dy = p.y + p.h * 0.5 - (m.y + 3.5)
  let dist = Math.hypot(dx, dy)

  if (!p.dead && dist < 96 && dist > 1) {
    m.vx += ((dx / dist) * 34 - m.vx) * Math.min(1, dt * 3)
    m.vy += ((dy / dist) * 26 - m.vy) * Math.min(1, dt * 3)
    m.d = dx >= 0 ? 1 : -1
  } else {
    m.vx += (m.d * 18 - m.vx) * Math.min(1, dt * 2)
    let ty = m.by + Math.sin(m.ph) * 9
    m.vy = (ty - m.y) * 3
  }

  let nx = m.x + m.vx * dt
  let ny = m.y + m.vy * dt
  if (!mobHit(nx, m.y, m.w, m.h)) m.x = nx
  else m.d *= -1
  if (!mobHit(m.x, ny, m.w, m.h)) m.y = ny

  let wx = Math.floor((m.x + 3) / CELL)
  let wy = Math.floor((m.y + 6) / CELL)
  let gx = wx - origin * CHUNK
  let cur = wCell(wx, wy)
  if ((cur === WOOD || cur === MOSS) && Math.random() < 0.08) {
    setC(gx, wy, FIRE, 55 + ((Math.random() * 35) | 0))
  } else if (cur === EMPTY && Math.random() < 0.025) {
    setC(gx, wy, FIRE, 16 + ((Math.random() * 14) | 0))
  }

  if (Math.random() < 0.14) {
    addPt(m.x + 3, m.y + 3, (Math.random() - 0.5) * 14, -14 - Math.random() * 12, '#e86a2c', 0.25, -18, 1)
  }

  if (p.dead) return
  let ov = p.x < m.x + m.w && p.x + p.w > m.x && p.y < m.y + m.h && p.y + p.h > m.y
  if (!ov) return

  if (dashT > 0) {
    shk = Math.max(shk, 3)
    killMob(m, 120, '#fad45c')
  } else if (p.inv <= 0) {
    let dir = p.x + p.w * 0.5 < m.x + 3.5 ? -1 : 1
    hurt(1, dir * 100, -130, '#e86a2c')
  }
}

function resetMob() {
  mobs.length = 0
  mobSeen.clear()
  mobDead.clear()
  mobLog.length = 0
  kills = 0
}

hooks.update.push(dt => {
  if (rwOn) return
  syncMob()
  for (let i = 0; i < mobs.length; i++) {
    let m = mobs[i]
    if (m.dead) continue
    if (Math.abs(m.x - camX - W * 0.5) > W * 0.85) continue
    if (m.k === 0) stepCr(m, dt)
    else stepWs(m, dt)
  }
})

hooks.drawWorld.push(cx => {
  for (let i = 0; i < mobs.length; i++) {
    let m = mobs[i]
    if (m.dead) continue
    let sx = Math.round(m.x) - cx
    if (sx < -12 || sx > W + 12) continue
    let sy = Math.round(m.y)
    let rows = m.k === 0
      ? ((Math.floor(m.ph) & 1) === 0 ? spCr0 : spCr1)
      : ((Math.floor(m.ph * 2) & 1) === 0 ? spWs0 : spWs1)
    let flp = m.d < 0
    let rw = rows[0].length - 1
    for (let y = 0; y < rows.length; y++) {
      let row = rows[y]
      for (let x = 0; x < row.length; x++) {
        let ch = row[x]
        if (ch === '.') continue
        ctx.fillStyle = mPal[ch]
        ctx.fillRect(sx + (flp ? rw - x : x), sy + y, 1, 1)
      }
    }
  }
})

const _push8 = pushRw
pushRw = () => {
  let f = rw9[rwHead]
  f.ml = mobLog.length
  f.kl = kills
  f.st.length = mobs.length
  for (let i = 0; i < mobs.length; i++) {
    let m = mobs[i]
    let s = f.st[i]
    if (!s) s = f.st[i] = {}
    s.id = m.id
    s.x = m.x
    s.y = m.y
    s.vx = m.vx
    s.vy = m.vy
    s.d = m.d
    s.ph = m.ph
    s.dead = m.dead
    s.bt = m.burT
  }
  _push8()
}

const _pop8 = popRw
popRw = () => {
  if (rwLen <= 0) return
  _pop8()
  let f = rw9[rwHead]
  kills = f.kl
  while (mobLog.length > f.ml) {
    let id = mobLog.pop()
    mobDead.delete(id)
  }
  for (let i = 0; i < f.st.length; i++) {
    let s = f.st[i]
    for (let j = 0; j < mobs.length; j++) {
      if (mobs[j].id === s.id) {
        let m = mobs[j]
        m.x = s.x
        m.y = s.y
        m.vx = s.vx
        m.vy = s.vy
        m.d = s.d
        m.ph = s.ph
        m.dead = s.dead
        m.burT = s.bt
        break
      }
    }
  }
}

const _init8 = initChunks
initChunks = s => {
  resetMob()
  _init8(s)
  syncMob()
}

initChunks(sd)

const f57 = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 19, 17, 17, 14],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 18, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14],
  '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 6, 8, 16, 31],
  '3': [14, 17, 1, 6, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2],
  '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [14, 16, 30, 17, 17, 17, 14],
  '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14],
  '9': [14, 17, 17, 15, 1, 2, 12],
  ':': [0, 4, 4, 0, 4, 4, 0],
  '-': [0, 0, 0, 14, 0, 0, 0],
  '+': [0, 4, 4, 31, 4, 4, 0],
  '/': [1, 1, 2, 4, 8, 16, 16],
  '.': [0, 0, 0, 0, 0, 4, 4],
  '!': [4, 4, 4, 4, 4, 0, 4],
  '<': [0, 2, 4, 8, 4, 2, 0],
  '>': [0, 8, 4, 2, 4, 8, 0],
  '#': [10, 10, 31, 10, 31, 10, 10]
}

const bioNames = ['DUNES', 'MOSS RUINS', 'FLOOD CAVES', 'ASH PITS']
const matNames = {
  [SAND]: '1:SAND',
  [STONE]: '2:STONE',
  [WATER]: '3:WATER',
  [WOOD]: '4:WOOD',
  [FIRE]: '5:FIRE',
  [MOSS]: '6:MOSS',
  [ASH]: '7:ASH',
  [EMBER]: '8:EMBER'
}

let curBio = 0
let bioT = 2.4
let bioTxt = 'DUNES'
let showHelp = true
let helpT = 9
let deathMsg = 'FALLEN'

function txtW(str, sc) {
  let k = sc || 1
  return Math.max(0, (String(str).length * 6 - 1) * k)
}

function drawGlyph(g, ox, oy, k) {
  for (let r = 0; r < 7; r++) {
    let bits = g[r]
    for (let c = 0; c < 5; c++) {
      if (bits & (16 >> c)) ctx.fillRect(ox + c * k, oy + r * k, k, k)
    }
  }
}

function drawTxt(str, x, y, col, sc, shd, al) {
  let s = String(str).toUpperCase()
  let k = sc || 1
  let w = txtW(s, k)
  let ox = al === 'c' ? Math.round(x - w * 0.5) : (al === 'r' ? Math.round(x - w) : Math.round(x))
  let oy = Math.round(y)

  if (shd) {
    ctx.fillStyle = shd
    let sx = ox
    for (let i = 0; i < s.length; i++) {
      let g = f57[s[i]]
      if (g) drawGlyph(g, sx + 1, oy + 1, k)
      sx += 6 * k
    }
  }

  ctx.fillStyle = col
  for (let i = 0; i < s.length; i++) {
    let g = f57[s[i]]
    if (g) drawGlyph(g, ox, oy, k)
    ox += 6 * k
  }
}

const _hurt9 = hurt
hurt = (dmg, kx, ky, col) => {
  let alive = !p.dead
  _hurt9(dmg, kx, ky, col)
  if (alive && p.dead) {
    if (p.y > H + 8) deathMsg = 'LOST BELOW'
    else if (fallPeak > 240) deathMsg = 'HARD FALL'
    else if (p.buried && p.air <= 0) deathMsg = 'BURIED ALIVE'
    else if (p.air <= 0) deathMsg = 'DROWNED'
    else if (col === '#c94d3b') deathMsg = 'CRAWLER BITE'
    else deathMsg = 'SCORCHED'
  }
}

hooks.keyDown.push(e => {
  if (e.code === 'KeyH') {
    showHelp = !showHelp
    helpT = showHelp ? 999 : 0
  }
})

hooks.update.push(dt => {
  if (bioT > 0) bioT = Math.max(0, bioT - dt)
  if (helpT > 0 && helpT < 100) {
    helpT -= dt
    if (helpT <= 0) showHelp = false
  }
  if (!rwOn && !p.dead) {
    let b = bAt(Math.floor((p.x + 4) / CELL))
    if (b !== curBio) {
      curBio = b
      bioTxt = bioNames[b]
      bioT = 2.6
    }
  }
})

hooks.drawHud[1] = cx => {
  for (let i = 0; i < pops.length; i++) {
    let q = pops[i]
    let sx = Math.round(q.x) - cx
    let sy = Math.round(q.y)
    ctx.globalAlpha = Math.max(0, Math.min(1, q.lf / q.max))
    drawMini(q.txt, sx, sy, q.col, '#1b1619')
  }
  ctx.globalAlpha = 1
}

function drawToast() {
  if (bioT <= 0 || p.dead) return
  let a = bioT > 2.2 ? (2.6 - bioT) / 0.4 : Math.min(1, bioT / 0.6)
  let tw = txtW(bioTxt, 1)
  let bw = tw + 14
  let bx = (W >> 1) - (bw >> 1)
  let by = 28 - Math.round((1 - a) * 4)
  ctx.globalAlpha = Math.max(0, Math.min(1, a))
  ctx.fillStyle = 'rgba(22, 18, 21, 0.78)'
  ctx.fillRect(bx, by, bw, 13)
  ctx.strokeStyle = '#63534c'
  ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, 12)
  drawTxt(bioTxt, W >> 1, by + 3, '#e8dcc8', 1, '#141012', 'c')
  ctx.globalAlpha = 1
}

function drawHelp() {
  if (!showHelp || p.dead) return
  ctx.fillStyle = 'rgba(20, 16, 18, 0.65)'
  ctx.fillRect(0, H - 11, W, 11)
  drawTxt('AD:MOVE  SPC:JUMP  E:DASH  R:REWIND  1-8:PAINT  H:HIDE', W >> 1, H - 9, '#b5a798', 1, '#141012', 'c')
}

function drawGameOver() {
  let a = Math.min(0.62, p.deadT * 1.4)
  ctx.fillStyle = 'rgba(18, 14, 16, ' + a.toFixed(2) + ')'
  ctx.fillRect(0, 0, W, H)

  let bw = 216
  let bh = 98
  let bx = (W - bw) >> 1
  let by = (H - bh) >> 1

  ctx.fillStyle = '#1b1619'
  ctx.fillRect(bx, by, bw, bh)
  ctx.strokeStyle = '#736157'
  ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1)
  ctx.strokeStyle = '#33292d'
  ctx.strokeRect(bx + 2.5, by + 2.5, bw - 5, bh - 5)

  drawTxt('RUN ENDED', W >> 1, by + 8, '#e8dcc8', 2, '#100c0e', 'c')
  drawTxt(deathMsg, W >> 1, by + 26, '#c94d3b', 1, '#100c0e', 'c')

  ctx.fillStyle = '#3a3134'
  ctx.fillRect(bx + 12, by + 36, bw - 24, 1)

  let tot = distPts + relPts
  let dm = Math.floor((bestX - 48) / 16) + 'M'
  drawTxt('SCORE', bx + 16, by + 42, '#9e9286', 1, '#100c0e', 'l')
  drawTxt(tot, bx + bw - 16, by + 42, '#e8c468', 1, '#100c0e', 'r')

  drawTxt('DISTANCE', bx + 16, by + 53, '#9e9286', 1, '#100c0e', 'l')
  drawTxt(dm, bx + bw - 16, by + 53, '#e8dcc8', 1, '#100c0e', 'r')

  drawTxt('RELICS / KILLS', bx + 16, by + 64, '#9e9286', 1, '#100c0e', 'l')
  drawTxt(colRel.size + ' / ' + kills, bx + bw - 16, by + 64, '#e8dcc8', 1, '#100c0e', 'r')

  if ((Math.floor(p.deadT * 3) & 1) === 0) {
    drawTxt('ENTER:RETRY  N:SEED  R:REWIND', W >> 1, by + 82, '#a8dced', 1, '#100c0e', 'c')
  }
}

drawVitals = () => {
  let pw = 8
  let gap = 2
  let hpW = p.maxHp * pw + (p.maxHp - 1) * gap
  let sx = W - hpW - 6

  for (let i = 0; i < p.maxHp; i++) {
    let x = sx + i * (pw + gap)
    ctx.fillStyle = '#1b1619'
    ctx.fillRect(x - 1, 5, pw + 2, 7)
    ctx.fillStyle = i < p.hp ? '#c94d3b' : '#3a3134'
    ctx.fillRect(x, 6, pw, 5)
    if (i < p.hp) {
      ctx.fillStyle = '#e07a5f'
      ctx.fillRect(x, 6, pw, 1)
    }
  }

  if (p.air < 0.99 && !p.dead) {
    ctx.fillStyle = '#1b1619'
    ctx.fillRect(sx - 1, 14, hpW + 2, 5)
    ctx.fillStyle = '#2d2629'
    ctx.fillRect(sx, 15, hpW, 3)
    ctx.fillStyle = p.buried ? '#c9a66b' : '#6ca8c9'
    ctx.fillRect(sx, 15, Math.round(hpW * p.air), 3)
  }

  let dx = 58
  let dy = 16
  let dw = 20
  ctx.fillStyle = '#1b1619'
  ctx.fillRect(dx - 1, dy - 1, dw + 2, 5)
  ctx.fillStyle = '#2d2629'
  ctx.fillRect(dx, dy, dw, 3)
  ctx.fillStyle = dashCd <= 0 ? '#e8c468' : '#7a6340'
  ctx.fillRect(dx, dy, Math.round(dw * (1 - dashCd / 0.85)), 3)

  let mTag = (matNames[ms.mat] || '') + ' R' + ms.rad
  drawTxt(mTag, 6, 23, '#b5a798', 1, '#141012', 'l')

  let scStr = String(distPts + relPts)
  drawTxt(scStr, W >> 1, 5, '#e8dcc8', 1, '#141012', 'c')

  let dmStr = Math.floor((bestX - 48) / 16) + 'M'
  drawTxt(dmStr, W >> 1, 14, '#9e9286', 1, '#141012', 'c')

  if (combo > 1 && cmbT > 0) {
    let cx2 = (W >> 1) + (txtW(scStr, 1) >> 1) + 6
    drawTxt('X' + combo, cx2, 5, '#e8c468', 1, '#141012', 'l')
    ctx.fillStyle = '#1b1619'
    ctx.fillRect(cx2 - 1, 14, 18, 3)
    ctx.fillStyle = '#d97a36'
    ctx.fillRect(cx2, 15, Math.round(16 * (cmbT / 4.5)), 1)
  }

  if (!rwOn && !p.dead) {
    drawTxt('R:' + colRel.size + ' K:' + kills, W - 6, 23, '#b5a798', 1, '#141012', 'r')
  }

  drawToast()
  drawHelp()

  if (hitFl > 0) {
    ctx.fillStyle = 'rgba(201, 77, 59, ' + (hitFl * 0.9).toFixed(2) + ')'
    ctx.fillRect(0, 0, W, 3)
    ctx.fillRect(0, H - 3, W, 3)
    ctx.fillRect(0, 0, 3, H)
    ctx.fillRect(W - 3, 0, 3, H)
  }

  if (p.dead) drawGameOver()
}

const _init9 = initChunks
initChunks = s => {
  curBio = 0
  bioTxt = bioNames[0]
  bioT = 2.4
  deathMsg = 'FALLEN'
  _init9(s)
}


const AC = window.AudioContext || window.webkitAudioContext
let ac = null
let mGain = null
let nBuf = null
let rwOsc = null
let rwSub = null
let rwGain = null
let muted = false

let sWasG = true
let sWasW = false
let sOldVy = 0
let sStepT = 0
let sRelN = 0
let sBio = 0
let digCd = 0
let stmCd = 0
let crkT = 0
let rwWas = false

function bootSfx() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume()
    return
  }
  if (!AC) return
  ac = new AC()
  mGain = ac.createGain()
  mGain.gain.value = muted ? 0 : 0.34
  mGain.connect(ac.destination)

  let len = ac.sampleRate
  nBuf = ac.createBuffer(1, len, ac.sampleRate)
  let d = nBuf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1

  rwGain = ac.createGain()
  rwGain.gain.value = 0.0001
  let flt = ac.createBiquadFilter()
  flt.type = 'bandpass'
  flt.frequency.value = 520
  flt.Q.value = 2.2
  rwOsc = ac.createOscillator()
  rwOsc.type = 'sawtooth'
  rwOsc.frequency.value = 180
  rwSub = ac.createOscillator()
  rwSub.type = 'triangle'
  rwSub.frequency.value = 360
  rwOsc.connect(flt)
  rwSub.connect(flt)
  flt.connect(rwGain)
  rwGain.connect(mGain)
  rwOsc.start()
  rwSub.start()
}

window.addEventListener('keydown', bootSfx)
cvs.addEventListener('mousedown', bootSfx)

function sfxReady() {
  return !muted && ac && ac.state === 'running'
}

function tone(f0, f1, dur, tp, vol, del) {
  if (!sfxReady()) return
  let t = ac.currentTime + (del || 0)
  let o = ac.createOscillator()
  let g = ac.createGain()
  o.type = tp || 'square'
  o.frequency.setValueAtTime(Math.max(20, f0), t)
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
  g.gain.setValueAtTime(Math.max(0.001, vol || 0.15), t)
  g.gain.exponentialRampToValueAtTime(0.001, t + dur)
  o.connect(g)
  g.connect(mGain)
  o.start(t)
  o.stop(t + dur + 0.01)
}

function nz(dur, freq, q, vol, ft, del) {
  if (!sfxReady() || !nBuf) return
  let t = ac.currentTime + (del || 0)
  let src = ac.createBufferSource()
  src.buffer = nBuf
  let flt = ac.createBiquadFilter()
  flt.type = ft || 'bandpass'
  flt.frequency.setValueAtTime(freq || 900, t)
  flt.Q.value = q || 1.2
  let g = ac.createGain()
  g.gain.setValueAtTime(Math.max(0.001, vol || 0.12), t)
  g.gain.exponentialRampToValueAtTime(0.001, t + dur)
  src.connect(flt)
  flt.connect(g)
  g.connect(mGain)
  src.start(t, Math.random() * 0.65, dur + 0.02)
}

function sfxUi(hi) {
  tone(hi ? 520 : 340, hi ? 680 : 280, 0.055, 'square', 0.09)
}
window.sfxUi = sfxUi

function sfxJump(wet) {
  if (wet) {
    tone(190, 420, 0.13, 'triangle', 0.14)
    nz(0.11, 750, 1.5, 0.09, 'bandpass')
  } else {
    tone(210, 490, 0.11, 'square', 0.11)
  }
}

function sfxLand(vy) {
  let k = Math.min(1, (vy - 60) / 170)
  nz(0.08 + k * 0.05, 180 + k * 140, 0.9, 0.09 + k * 0.12, 'lowpass')
  tone(110, 52, 0.07, 'triangle', 0.1 + k * 0.08)
}

function sfxStep(m) {
  if (m === WOOD) {
    tone(145 + Math.random() * 25, 88, 0.04, 'triangle', 0.08)
    nz(0.03, 520, 2.0, 0.04, 'bandpass')
  } else if (m === STONE || m === EMBER) {
    nz(0.025, 1900 + Math.random() * 400, 2.5, 0.055, 'highpass')
    tone(260, 140, 0.025, 'square', 0.035)
  } else {
    nz(0.045, 950 + Math.random() * 300, 1.1, 0.055, 'bandpass')
  }
}

function sfxSplash() {
  nz(0.18, 620, 0.8, 0.16, 'bandpass')
  tone(260, 140, 0.12, 'sine', 0.08)
}

function sfxRelic(cmb) {
  let base = 520 * Math.pow(1.06, Math.min(8, cmb))
  tone(base, base * 1.02, 0.07, 'square', 0.12, 0)
  tone(base * 1.25, base * 1.28, 0.09, 'square', 0.12, 0.055)
  if (cmb >= 3) tone(base * 1.5, base * 1.54, 0.12, 'triangle', 0.14, 0.11)
}

function sfxKill() {
  tone(320, 620, 0.08, 'square', 0.13)
  nz(0.09, 1200, 1.4, 0.1, 'bandpass', 0.02)
}

function sfxHurt(dead) {
  if (dead) {
    nz(0.32, 320, 0.7, 0.22, 'lowpass')
    tone(220, 65, 0.28, 'sawtooth', 0.18, 0)
    tone(150, 48, 0.34, 'square', 0.14, 0.14)
  } else {
    nz(0.14, 480, 0.9, 0.18, 'bandpass')
    tone(240, 95, 0.15, 'sawtooth', 0.16)
  }
}

function sfxDash() {
  nz(0.16, 860, 0.7, 0.16, 'bandpass')
  tone(280, 120, 0.12, 'sawtooth', 0.11)
}

function sfxBio() {
  tone(330, 330, 0.12, 'triangle', 0.08, 0)
  tone(440, 440, 0.18, 'triangle', 0.08, 0.1)
}

function toggleMute() {
  muted = !muted
  if (mGain && ac) mGain.gain.setTargetAtTime(muted ? 0 : 0.34, ac.currentTime, 0.02)
  if (!muted) sfxUi(1)
}

const _q2 = quench
quench = (fx, fy, wx, wy) => {
  _q2(fx, fy, wx, wy)
  if (stmCd <= 0) {
    stmCd = 0.09
    nz(0.12, 2600, 0.9, 0.08, 'highpass')
  }
}

const _dig4 = window.onDig
window.onDig = (x, y, d, m) => {
  if (_dig4) _dig4(x, y, d, m)
  if (digCd <= 0) {
    digCd = 0.06
    nz(0.04, 1350, 1.4, 0.05, 'bandpass')
  }
}

const _dash8 = startDash
startDash = () => {
  let old = dashT
  _dash8()
  if (dashT > old) sfxDash()
}

const _kill9 = killMob
killMob = (m, base, col) => {
  let was = m.dead
  _kill9(m, base, col)
  if (!was && m.dead) sfxKill()
}

const _hurt10 = hurt
hurt = (dmg, kx, ky, col) => {
  let hp0 = p.hp
  let d0 = p.dead
  _hurt10(dmg, kx, ky, col)
  if (!d0 && p.hp < hp0) sfxHurt(p.dead)
}

hooks.keyDown.push(e => {
  if (e.code === 'KeyM' && !e.repeat) toggleMute()
  if (e.code.startsWith('Digit') && !e.repeat) sfxUi(0)
})

function updRwSfx(dt) {
  if (digCd > 0) digCd = Math.max(0, digCd - dt)
  if (stmCd > 0) stmCd = Math.max(0, stmCd - dt)

  if (!ac || !rwGain) return
  let t = ac.currentTime
  let active = rwOn && rwLen > 0 && sfxReady()
  if (active) {
    if (!rwWas) tone(360, 210, 0.08, 'triangle', 0.1)
    let pct = rwLen / RW_N
    let wob = Math.sin(performance.now() * 0.028) * 28
    rwOsc.frequency.setTargetAtTime(160 + (1 - pct) * 140 + wob, t, 0.03)
    rwSub.frequency.setTargetAtTime(310 + (1 - pct) * 210 - wob * 0.7, t, 0.03)
    rwGain.gain.setTargetAtTime(0.11, t, 0.04)
  } else {
    if (rwWas && sfxReady()) tone(220, 380, 0.07, 'triangle', 0.09)
    rwGain.gain.setTargetAtTime(0.0001, t, 0.04)
  }
  rwWas = active
}

hooks.update.push(dt => {
  if (rwOn || p.dead) return
  let wet = wetCnt(p.x, p.y) >= 6

  if (wet !== sWasW) sfxSplash()
  if (sWasG && !p.onGround && p.vy < -100) sfxJump(false)
  else if (wet && sOldVy > -90 && p.vy < -130) sfxJump(true)
  if (!sWasG && p.onGround && sOldVy > 85) sfxLand(sOldVy)

  if (p.onGround && Math.abs(p.vx) > 22) {
    sStepT += dt
    if (sStepT > 0.18) {
      sStepT = 0
      sfxStep(footMat())
    }
  } else {
    sStepT = 0.11
  }

  if (colRel.size > sRelN) sfxRelic(combo)
  sRelN = colRel.size

  if (curBio !== sBio) {
    sBio = curBio
    sfxBio()
  }

  crkT += dt
  if (crkT > 0.24) {
    crkT = 0
    let px = Math.floor((p.x + 4) / CELL)
    let py = Math.floor((p.y + 6) / CELL)
    let found = 0
    for (let dy = -6; dy <= 6 && !found; dy += 2) {
      for (let dx = -8; dx <= 8; dx += 2) {
        if (wCell(px + dx, py + dy) === FIRE) {
          found = 1
          break
        }
      }
    }
    if (found && Math.random() < 0.45) nz(0.035, 2200 + Math.random() * 1400, 2.2, 0.045, 'bandpass')
  }

  sWasG = p.onGround
  sWasW = wet
  sOldVy = p.vy
})

const _upd10 = updateBase
updateBase = dt => {
  _upd10(dt)
  updRwSfx(dt)
}

const _init10 = initChunks
initChunks = s => {
  _init10(s)
  sWasG = true
  sWasW = false
  sOldVy = 0
  sRelN = 0
  sBio = 0
}

const _vit10 = drawVitals
drawVitals = () => {
  _vit10()
  if (muted) drawTxt('M:OFF', W - 6, 32, '#9e9286', 1, '#141012', 'r')
}


const SAVE_KEY = 'sandback_rec_v1'
let gState = 'title'
let uiT = 0
let tSel = 0
let pSel = 0
let newBest = false

let rec = { sc: 0, dm: 0, rel: 0, kl: 0, sd: sd }

function loadRec() {
  try {
    let raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return
    let d = JSON.parse(raw)
    if (d && typeof d.sc === 'number') {
      rec.sc = d.sc | 0
      rec.dm = d.dm | 0
      rec.rel = d.rel | 0
      rec.kl = d.kl | 0
      if (typeof d.sd === 'number') {
        rec.sd = d.sd | 0
        sd = rec.sd
      }
    }
  } catch (err) {}
}

function saveRec() {
  try {
    rec.sd = sd
    localStorage.setItem(SAVE_KEY, JSON.stringify(rec))
  } catch (err) {}
}

function checkRec() {
  let sc = distPts + relPts
  let dm = Math.floor((bestX - 48) / 16)
  let hitB = false
  if (sc > rec.sc) {
    rec.sc = sc
    hitB = true
  }
  if (dm > rec.dm) {
    rec.dm = dm
    hitB = true
  }
  if (colRel.size > rec.rel) rec.rel = colRel.size
  if (kills > rec.kl) rec.kl = kills
  if (hitB) {
    newBest = true
    saveRec()
  }
}

loadRec()

function clrKeys() {
  for (let k in keys) keys[k] = false
  ms.down = false
}

function startRun(seedVal) {
  clrKeys()
  newBest = false
  gState = 'play'
  initChunks(seedVal)
  saveRec()
  sfxUi(1)
}

function goTitle() {
  checkRec()
  clrKeys()
  gState = 'title'
  tSel = 0
  initChunks(sd)
  sfxUi(0)
}

function rollSeed(val) {
  sd = val !== undefined ? ((val % 999999) + 999999) % 999999 : ((Math.random() * 999999) | 0)
  initChunks(sd)
  saveRec()
  sfxUi(0)
}

function titleItems() {
  return [
    'START RUN',
    'SEED #' + String(sd).padStart(6, '0'),
    'SOUND: ' + (muted ? 'OFF' : 'ON')
  ]
}

function pauseItems() {
  return [
    'RESUME',
    'RESTART SEED',
    'NEW SEED',
    'SOUND: ' + (muted ? 'OFF' : 'ON'),
    'TITLE'
  ]
}

function runTitleOpt(idx) {
  if (idx === 0) startRun(sd)
  else if (idx === 1) rollSeed()
  else if (idx === 2) toggleMute()
}

function runPauseOpt(idx) {
  if (idx === 0) {
    clrKeys()
    gState = 'play'
    sfxUi(1)
  } else if (idx === 1) {
    startRun(sd)
  } else if (idx === 2) {
    startRun((Math.random() * 999999) | 0)
  } else if (idx === 3) {
    toggleMute()
  } else if (idx === 4) {
    goTitle()
  }
}

const playKd = hooks.keyDown.splice(0)

hooks.keyDown.push(e => {
  if (e.code === 'KeyM' && !e.repeat) {
    toggleMute()
    return
  }

  if (gState === 'title') {
    let n = 3
    if ((e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) {
      tSel = (tSel - 1 + n) % n
      sfxUi(0)
    } else if ((e.code === 'ArrowDown' || e.code === 'KeyS') && !e.repeat) {
      tSel = (tSel + 1) % n
      sfxUi(0)
    } else if (tSel === 1 && (e.code === 'ArrowLeft' || e.code === 'KeyA')) {
      rollSeed(sd - 1)
    } else if (tSel === 1 && (e.code === 'ArrowRight' || e.code === 'KeyD')) {
      rollSeed(sd + 1)
    } else if (e.code === 'KeyN' && !e.repeat) {
      rollSeed()
    } else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
      runTitleOpt(tSel)
    }
    return
  }

  if (gState === 'pause') {
    let n = 5
    if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
      clrKeys()
      gState = 'play'
      sfxUi(1)
    } else if ((e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) {
      pSel = (pSel - 1 + n) % n
      sfxUi(0)
    } else if ((e.code === 'ArrowDown' || e.code === 'KeyS') && !e.repeat) {
      pSel = (pSel + 1) % n
      sfxUi(0)
    } else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
      runPauseOpt(pSel)
    }
    return
  }

  if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
    if (p.dead) {
      goTitle()
    } else {
      checkRec()
      clrKeys()
      gState = 'pause'
      pSel = 0
      sfxUi(0)
    }
    return
  }

  for (let i = 0; i < playKd.length; i++) {
    if (e.code === 'KeyM') continue
    playKd[i](e)
  }
})

cvs.addEventListener('mousedown', e => {
  if (e.button !== 0) return
  setMs(e)
  if (gState === 'title') {
    let items = titleItems()
    for (let i = 0; i < items.length; i++) {
      let y0 = 92 + i * 16
      if (ms.sx >= 88 && ms.sx <= 232 && ms.sy >= y0 && ms.sy <= y0 + 13) {
        tSel = i
        runTitleOpt(i)
        break
      }
    }
  } else if (gState === 'pause') {
    let items = pauseItems()
    for (let i = 0; i < items.length; i++) {
      let y0 = 62 + i * 15
      if (ms.sx >= 96 && ms.sx <= 224 && ms.sy >= y0 && ms.sy <= y0 + 12) {
        pSel = i
        runPauseOpt(i)
        break
      }
    }
  }
})

const _paint11 = paintBrush
paintBrush = () => {
  if (gState === 'play' && !p.dead) _paint11()
}

const _hurt11 = hurt
hurt = (dmg, kx, ky, col) => {
  let d0 = p.dead
  _hurt11(dmg, kx, ky, col)
  if (!d0 && p.dead) checkRec()
}

const _upd11 = updateBase
updateBase = dt => {
  uiT += dt

  if (gState === 'title') {
    camX += 14 * dt
    let cc = Math.floor(camX / CELL)
    while (cc > origin * CHUNK + GW - VW - 24) shiftR()

    for (let k = 0; k < motes.length; k++) {
      let m = motes[k]
      m.ph += dt * 1.6
      m.x += m.vx * dt
      m.y += Math.sin(m.ph) * 4 * dt
      if (m.x < 0) {
        m.x += W
        m.y = Math.random() * (H * 0.7)
      }
    }

    acc += dt
    if (acc > STEP * 3) acc = STEP * 3
    while (acc >= STEP) {
      stepSim()
      acc -= STEP
    }
    updRwSfx(dt)
    return
  }

  if (gState === 'pause') {
    rwOn = false
    updRwSfx(dt)
    return
  }

  _upd11(dt)
  if (!p.dead && (distPts + relPts > rec.sc)) newBest = true
}

function drawTitle() {
  let cx = Math.floor(camX)
  hooks.drawWorld[0](cx)
  drawGrid(cx)

  for (let k = 0; k < motes.length; k++) {
    let m = motes[k]
    ctx.fillStyle = 'rgba(217, 203, 184, 0.22)'
    ctx.fillRect(Math.round(m.x), Math.round(m.y), 1, 1)
  }

  ctx.fillStyle = 'rgba(18, 14, 16, 0.56)'
  ctx.fillRect(0, 0, W, H)

  let bob = Math.round(Math.sin(uiT * 2.4) * 2)
  drawTxt('SANDBACK', W >> 1, 20 + bob, '#c94d3b', 3, '#100c0e', 'c')
  drawTxt('SANDBACK', W >> 1, 18 + bob, '#e8c468', 3, null, 'c')
  drawTxt('SAND + REWIND RUNNER', W >> 1, 45, '#b5a798', 1, '#100c0e', 'c')

  if (rec.sc > 0) {
    let bTxt = 'BEST ' + rec.sc + '  ' + rec.dm + 'M'
    drawTxt(bTxt, W >> 1, 61, '#a8dced', 1, '#100c0e', 'c')
  } else {
    drawTxt('HOLD R ANYTIME TO REWIND', W >> 1, 61, '#a8dced', 1, '#100c0e', 'c')
  }

  ctx.fillStyle = '#3a3134'
  ctx.fillRect(88, 76, 144, 1)

  let items = titleItems()
  for (let i = 0; i < items.length; i++) {
    let on = i === tSel
    let y = 92 + i * 16
    ctx.fillStyle = on ? 'rgba(46, 37, 40, 0.92)' : 'rgba(24, 19, 22, 0.72)'
    ctx.fillRect(88, y, 144, 13)
    ctx.strokeStyle = on ? '#e8c468' : '#4a3d39'
    ctx.strokeRect(88.5, y + 0.5, 143, 12)
    let lbl = on ? '> ' + items[i] + ' <' : items[i]
    drawTxt(lbl, W >> 1, y + 3, on ? '#fff2c2' : '#c9bdb0', 1, '#100c0e', 'c')
  }

  drawTxt('W/S:MOVE  ENTER:GO  L/R:SEED', W >> 1, H - 12, '#8c7e74', 1, '#100c0e', 'c')
}

function drawPause() {
  ctx.fillStyle = 'rgba(16, 12, 15, 0.62)'
  ctx.fillRect(0, 0, W, H)

  let bw = 152
  let bh = 114
  let bx = (W - bw) >> 1
  let by = 34

  ctx.fillStyle = '#1b1619'
  ctx.fillRect(bx, by, bw, bh)
  ctx.strokeStyle = '#736157'
  ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1)
  ctx.strokeStyle = '#33292d'
  ctx.strokeRect(bx + 2.5, by + 2.5, bw - 5, bh - 5)

  drawTxt('PAUSED', W >> 1, by + 9, '#e8dcc8', 2, '#100c0e', 'c')

  let items = pauseItems()
  for (let i = 0; i < items.length; i++) {
    let on = i === pSel
    let y = 62 + i * 15
    if (on) {
      ctx.fillStyle = '#2d2427'
      ctx.fillRect(bx + 12, y - 2, bw - 24, 11)
      ctx.strokeStyle = '#e8c468'
      ctx.strokeRect(bx + 12.5, y - 1.5, bw - 25, 10)
    }
    let lbl = on ? '> ' + items[i] : items[i]
    drawTxt(lbl, W >> 1, y, on ? '#fff2c2' : '#b5a798', 1, '#100c0e', 'c')
  }
}

drawGameOver = () => {
  let a = Math.min(0.66, p.deadT * 1.4)
  ctx.fillStyle = 'rgba(18, 14, 16, ' + a.toFixed(2) + ')'
  ctx.fillRect(0, 0, W, H)

  let bw = 224
  let bh = 112
  let bx = (W - bw) >> 1
  let by = (H - bh) >> 1

  ctx.fillStyle = '#1b1619'
  ctx.fillRect(bx, by, bw, bh)
  ctx.strokeStyle = '#736157'
  ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1)
  ctx.strokeStyle = '#33292d'
  ctx.strokeRect(bx + 2.5, by + 2.5, bw - 5, bh - 5)

  drawTxt('RUN ENDED', W >> 1, by + 8, '#e8dcc8', 2, '#100c0e', 'c')
  if (newBest && (Math.floor(p.deadT * 4) & 1) === 0) {
    drawTxt('NEW BEST!', W >> 1, by + 25, '#e8c468', 1, '#100c0e', 'c')
  } else {
    drawTxt(deathMsg, W >> 1, by + 25, '#c94d3b', 1, '#100c0e', 'c')
  }

  ctx.fillStyle = '#3a3134'
  ctx.fillRect(bx + 12, by + 35, bw - 24, 1)

  let tot = distPts + relPts
  let dm = Math.floor((bestX - 48) / 16) + 'M'
  drawTxt('SCORE', bx + 16, by + 41, '#9e9286', 1, '#100c0e', 'l')
  drawTxt(tot, bx + bw - 16, by + 41, '#e8c468', 1, '#100c0e', 'r')

  drawTxt('BEST', bx + 16, by + 52, '#9e9286', 1, '#100c0e', 'l')
  drawTxt(Math.max(tot, rec.sc), bx + bw - 16, by + 52, '#a8dced', 1, '#100c0e', 'r')

  drawTxt('DISTANCE', bx + 16, by + 63, '#9e9286', 1, '#100c0e', 'l')
  drawTxt(dm, bx + bw - 16, by + 63, '#e8dcc8', 1, '#100c0e', 'r')

  drawTxt('RELICS / KILLS', bx + 16, by + 74, '#9e9286', 1, '#100c0e', 'l')
  drawTxt(colRel.size + ' / ' + kills, bx + bw - 16, by + 74, '#e8dcc8', 1, '#100c0e', 'r')

  if ((Math.floor(p.deadT * 3) & 1) === 0) {
    drawTxt('ENTER:RETRY  R:REWIND  ESC:TITLE', W >> 1, by + 94, '#a8dced', 1, '#100c0e', 'c')
  }
}

const _drw11 = drawBase
drawBase = () => {
  if (gState === 'title') {
    drawTitle()
    return
  }
  _drw11()
  if (gState === 'pause') drawPause()
}

initChunks(sd)






