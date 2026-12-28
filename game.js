



const cvs = document.getElementById('c')
const ctx = cvs.getContext('2d')

const W = 320
const H = 180

const keys = {}

window.addEventListener('keydown', e => {
  keys[e.code] = true
  if (e.code === 'Space' || e.code.startsWith('Arrow')) {
    e.preventDefault()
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

function update(dt) {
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

function draw() {
  ctx.fillStyle = '#241e22'
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = '#473c38'
  ctx.fillRect(0, floorY, W, H - floorY)

  ctx.fillStyle = '#63534c'
  ctx.fillRect(0, floorY, W, 2)

  const px = Math.round(p.x)
  const py = Math.round(p.y)

  ctx.fillStyle = '#d9cbb8'
  ctx.fillRect(px, py, p.w, p.h)

  ctx.fillStyle = '#241e22'
  const ex = p.facing > 0 ? px + 5 : px + 1
  ctx.fillRect(ex, py + 3, 2, 2)
}

let last = 0
function loop(t) {
  if (!last) last = t
  const dt = Math.min((t - last) / 1000, 0.05)
  last = t
  update(dt)
  draw()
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