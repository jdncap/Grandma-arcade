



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
  l
et m = grid[y * GW + x]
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