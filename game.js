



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

