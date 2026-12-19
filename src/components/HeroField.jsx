import { useEffect, useRef } from 'react'

const ORANGE = '255,107,61'
const CREAM = '245,241,232'

export default function HeroField() {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const isMobile = window.innerWidth < 768

    const N = isMobile ? 650 : 1700
    const px = new Float32Array(N), py = new Float32Array(N)
    const vx = new Float32Array(N), vy = new Float32Array(N)
    const kind = new Uint8Array(N)
    const life = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      const r = Math.random()
      kind[i] = r < 0.25 ? 0 : r < 0.6 ? 1 : 2
    }

    let w = 0, h = 0, seeded = false
    function resize() {
      w = canvas.clientWidth
      h = canvas.clientHeight
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2)
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.lineCap = 'round'
      if (!seeded) {
        for (let i = 0; i < N; i++) { px[i] = Math.random() * w; py[i] = Math.random() * h; life[i] = 120 + Math.random() * 360 }
        seeded = true
      }
    }
    resize()
    window.addEventListener('resize', resize)

    // pointer / touch
    const ptr = { x: 0, y: 0, active: false, last: -1e9 }
    const setPtr = (e) => {
      const r = canvas.getBoundingClientRect()
      ptr.x = e.clientX - r.left
      ptr.y = e.clientY - r.top
      ptr.active = ptr.y > -80 && ptr.y < r.height + 80
      ptr.last = performance.now()
    }
    const onUp = (e) => { if (e.pointerType !== 'mouse') ptr.active = false }
    const onLeaveDoc = () => { ptr.active = false }
    window.addEventListener('pointermove', setPtr)
    window.addEventListener('pointerdown', setPtr)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    document.documentElement.addEventListener('mouseleave', onLeaveDoc)

    let visible = true
    let raf = null
    let prev = performance.now()
    const obs = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && raf == null) { prev = performance.now(); raf = requestAnimationFrame(frame) }
    }, { threshold: 0.01 })
    obs.observe(canvas)

    const R = isMobile ? 110 : 160
    const R2 = R * R

    function frame(now) {
      if (!visible) { raf = null; return }
      raf = reduced ? null : requestAnimationFrame(frame)
      const dt = Math.min((now - prev) / 16.67, 2)
      prev = now
      const t = now * 0.001

      // Source of disturbance: real pointer, else a slow ghost so touch devices still feel alive
      let sx = ptr.x, sy = ptr.y, sOn = ptr.active && !reduced
      if (!ptr.active && now - ptr.last > 3000 && !reduced) {
        sx = w * (0.5 + 0.36 * Math.sin(t * 0.31))
        sy = h * (0.5 + 0.3 * Math.sin(t * 0.47 + 1))
        sOn = true
      }

      const speed = isMobile ? 0.9 : 1.2
      const bandX = w * 0.36, bandY = h * 0.2, cx = w / 2, cy = h / 2
      const buckets = [[], [], []]

      for (let i = 0; i < N; i++) {
        let x = px[i], y = py[i]
        const a = (Math.sin(x * 0.0032 + t * 0.2) + Math.cos(y * 0.0041 - t * 0.15) +
                   Math.sin((x + y) * 0.0021 + t * 0.1)) * Math.PI * 0.85
        let ux = vx[i] * 0.94 + Math.cos(a) * speed * 0.06
        let uy = vy[i] * 0.94 + Math.sin(a) * speed * 0.06

        if (sOn) {
          const dx = x - sx, dy = y - sy
          const d2 = dx * dx + dy * dy
          if (d2 < R2) {
            const d = Math.sqrt(d2) || 1
            const f = 1 - d / R
            ux += (dx / d * 1.1 - dy / d * 0.7) * f
            uy += (dy / d * 1.1 + dx / d * 0.7) * f
          }
        }

        vx[i] = ux; vy[i] = uy
        x += ux * dt * 1.6; y += uy * dt * 1.6
        if (x < 0) x += w; else if (x > w) x -= w
        if (y < 0) y += h; else if (y > h) y -= h
        life[i] -= dt
        if (life[i] < 0) {
          x = Math.random() * w; y = Math.random() * h
          vx[i] = 0; vy[i] = 0; life[i] = 180 + Math.random() * 360
        }
        px[i] = x; py[i] = y

        const inBand = Math.abs(x - cx) < bandX && Math.abs(y - cy) < bandY
        buckets[inBand ? 2 : kind[i]].push(i)
      }

      ctx.clearRect(0, 0, w, h)
      const styles = [[ORANGE, 0.65], [ORANGE, 0.32], [CREAM, 0.24]]
      ctx.lineWidth = isMobile ? 1.2 : 1.1
      for (let b = 0; b < 3; b++) {
        ctx.strokeStyle = `rgba(${styles[b][0]},${styles[b][1]})`
        ctx.beginPath()
        const list = buckets[b]
        for (let k = 0; k < list.length; k++) {
          const i = list[k]
          ctx.moveTo(px[i], py[i])
          ctx.lineTo(px[i] - vx[i] * 15, py[i] - vy[i] * 15)
        }
        ctx.stroke()
      }
    }
    raf = requestAnimationFrame(frame)

    return () => {
      obs.disconnect()
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', setPtr)
      window.removeEventListener('pointerdown', setPtr)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      document.documentElement.removeEventListener('mouseleave', onLeaveDoc)
    }
  }, [])

  return <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 0 }} />
}
