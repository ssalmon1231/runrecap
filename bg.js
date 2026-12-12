// Animated page background: slow glowing blobs plus GPS-like routes that draw themselves and fade.
export function startBackground(canvas) {
  const ctx = canvas.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0, H = 0, dpr = 1;
  const resize = () => {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize(); addEventListener("resize", resize);

  const blobs = [
    { x: .15, y: .2, r: .45, c: "252,76,2", sx: .00011, sy: .00007, a: .22 },
    { x: .85, y: .35, r: .4, c: "255,122,61", sx: -.00008, sy: .0001, a: .14 },
    { x: .5, y: .95, r: .55, c: "180,40,0", sx: .00006, sy: -.00005, a: .18 },
  ];

  function makeRoute() {
    const pts = []; let x = Math.random() * W, y = Math.random() * H, h = Math.random() * Math.PI * 2;
    const n = 90 + Math.random() * 120, step = 6 + Math.random() * 5;
    for (let i = 0; i < n; i++) { h += (Math.random() - .5) * .45; x += Math.cos(h) * step; y += Math.sin(h) * step; pts.push([x, y]); }
    return { pts, t: 0, speed: .6 + Math.random() * .9, life: 1, w: 1.5 + Math.random() * 2 };
  }
  let routes = Array.from({ length: 5 }, makeRoute);
  routes.forEach(r => (r.t = Math.random() * r.pts.length));

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last); last = now;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#0E0E0E"; ctx.fillRect(0, 0, W, H);
    for (const b of blobs) {
      const x = (b.x + Math.sin(now * b.sx) * .12) * W, y = (b.y + Math.cos(now * b.sy) * .1) * H, r = b.r * Math.max(W, H);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${b.c},${b.a})`); g.addColorStop(1, `rgba(${b.c},0)`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    // faint grid like a map
    ctx.strokeStyle = "rgba(255,255,255,.035)"; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = (now * .004) % 80; gx < W; gx += 80) { ctx.moveTo(gx, 0); ctx.lineTo(gx, H); }
    for (let gy = (now * .004) % 80; gy < H; gy += 80) { ctx.moveTo(0, gy); ctx.lineTo(W, gy); }
    ctx.stroke();

    for (const r of routes) {
      if (!reduce) r.t += r.speed * dt / 16;
      const n = Math.min(r.pts.length, Math.floor(r.t));
      if (r.t > r.pts.length) r.life -= dt / 2500;
      if (n < 2) continue;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); ctx.moveTo(r.pts[0][0], r.pts[0][1]);
      for (let i = 1; i < n; i++) ctx.lineTo(r.pts[i][0], r.pts[i][1]);
      ctx.strokeStyle = `rgba(252,76,2,${.12 * r.life})`; ctx.lineWidth = r.w * 5; ctx.stroke();
      ctx.strokeStyle = `rgba(255,140,90,${.55 * r.life})`; ctx.lineWidth = r.w; ctx.stroke();
      const [hx, hy] = r.pts[n - 1];
      if (r.t <= r.pts.length) { ctx.fillStyle = "rgba(255,200,170,.9)"; ctx.beginPath(); ctx.arc(hx, hy, r.w + 1.5, 0, Math.PI * 2); ctx.fill(); }
    }
    routes = routes.map(r => (r.life <= 0 ? makeRoute() : r));
    if (!reduce) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
