// Story player: tap through the recap cards like an Instagram / Wrapped story.
export function createStory(root, { duration = 6000, loop = false, onChange = () => {}, onPause = () => {} } = {}) {
  root.innerHTML = `<div class="frames"></div><div class="bars"></div><div class="tapl"></div><div class="tapr"></div>`;
  const frames = root.querySelector(".frames"), bars = root.querySelector(".bars");
  let cards = [], i = 0, timer = null, started = 0, remaining = duration, paused = false;

  const scale = () => { const k = root.clientWidth / 1080; frames.querySelectorAll(".fr").forEach(f => (f.style.transform = `scale(${k})`)); };
  new ResizeObserver(scale).observe(root);

  function countUp(card) {
    const loc = card.dataset.loc || "vi-VN";
    card.querySelectorAll("[data-count]").forEach(el => {
      const target = +el.dataset.count, dp = +el.dataset.dp || 0, final = el.textContent;
      const step = +(el.closest("[data-a]")?.dataset.a || 1);
      const delay = (step - 1) * 550 + 250, len = 1400, t0 = performance.now() + delay;
      el.textContent = (0).toLocaleString(loc, { minimumFractionDigits: dp, maximumFractionDigits: dp });
      const tick = now => {
        if (!el.isConnected) return;
        if (paused) { requestAnimationFrame(tick); return; }
        const p = Math.min(1, Math.max(0, (now - t0) / len)), e = 1 - Math.pow(1 - p, 3);
        el.textContent = p >= 1 ? final : (target * e).toLocaleString(loc, { minimumFractionDigits: dp, maximumFractionDigits: dp });
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  function show(n, animate = true) {
    if (!cards.length) return;
    i = (n + cards.length) % cards.length;
    const fr = document.createElement("div");
    fr.className = "fr" + (animate && frames.children.length ? " enter" : "");
    fr.innerHTML = cards[i].html;
    fr.style.transform = `scale(${root.clientWidth / 1080})`;
    frames.append(fr);
    // never leave a card half revealed (background tab, slow phone): finish the reveal by itself
    if (fr.classList.contains("enter")) { const end = () => fr.classList.remove("enter"); fr.addEventListener("animationend", e => e.target === fr && end()); setTimeout(end, 900); }
    const card = fr.firstElementChild;
    void card.offsetWidth;
    card.classList.add("play");
    countUp(card);
    // drop old frames once the reveal is done
    setTimeout(() => { while (frames.children.length > 1 && frames.firstElementChild !== fr) frames.firstElementChild.remove(); }, 700);
    bars.innerHTML = cards.map((_, j) => `<i class="${j < i ? "done" : j === i ? "cur" : ""}"><b></b></i>`).join("");
    root.style.setProperty("--dur", duration + "ms");
    remaining = duration; arm();
    onChange(i);
  }
  function arm() {
    clearTimeout(timer);
    if (paused) return;
    started = performance.now();
    timer = setTimeout(() => { if (i < cards.length - 1 || loop) show(i + 1); }, remaining);
  }
  function pause(p) {
    if (p === paused) return;
    paused = p; root.classList.toggle("paused", p);
    if (p) { clearTimeout(timer); remaining -= performance.now() - started; } else arm();
    onPause(p);
  }

  // tap left/right, hold to pause
  let downAt = 0, holdT = null;
  const down = e => { if (e.button) return; downAt = performance.now(); holdT = setTimeout(() => pause(true), 260); };
  const up = (dir) => e => {
    if (e.button) return;
    clearTimeout(holdT);
    if (paused) { pause(false); return; }
    if (performance.now() - downAt < 300) show(i + dir);
  };
  for (const [el, dir] of [[root.querySelector(".tapl"), -1], [root.querySelector(".tapr"), 1]]) {
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up(dir));
    el.addEventListener("pointerleave", () => { clearTimeout(holdT); if (paused) pause(false); });
  }
  // no right-click / long-press menu on the story
  root.addEventListener("contextmenu", e => e.preventDefault());
  root.tabIndex = 0;
  root.addEventListener("keydown", e => { if (e.key === "ArrowRight") show(i + 1); if (e.key === "ArrowLeft") show(i - 1); if (e.key === " ") { e.preventDefault(); pause(!paused); } });

  return {
    set(list, keep = false) { cards = list; show(keep ? Math.min(i, list.length - 1) : 0, false); },
    go: n => show(n),
    next: () => show(i + 1),
    prev: () => show(i - 1),
    toggle: () => pause(!paused),
    get paused() { return paused; },
    get index() { return i; },
    pause,
  };
}
