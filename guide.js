// Step-by-step guide for getting the export zip, with drawn (not screenshotted) illustrations
// of the Strava website menus. Labels match Strava's English web UI, which is what people see.
const CURSOR = `<svg class="g-cur" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2l15 9-6.5 1.5L16 20l-3 1.5-3.5-7.5L4 18z"/></svg>`;
const win = (url, body) => `<div class="g-win"><div class="g-bar"><i></i><i></i><i></i><span>${url}</span></div><div class="g-page">${body}</div></div>`;
const lines = n => Array.from({ length: n }, (_, i) => `<i class="g-ln" style="width:${[86, 64, 92, 48, 72][i % 5]}%"></i>`).join("");

function mocks(t) {
  const [mFrom, mSubj, mBody, mBtn] = t.mockMail;
  return [
    // 1. open the download page directly and request the archive
    `<div class="g-win"><div class="g-bar"><i></i><i></i><i></i><span class="g-url"><em>strava.com/athlete/download_my_account</em></span></div><div class="g-page">
<div class="g-top"><span class="g-logo"></span><i class="g-nav"></i><i class="g-nav"></i><span class="g-sp"></span><span class="g-av"></span></div>
<div class="g-dl"><b class="g-h">Download Your Account</b><p>This archive will include your activities, photos, posts, Routes and more.</p>${lines(2)}<span class="g-btn o hl">Request Your Archive${CURSOR}</span></div>
</div></div>`,
    // 4. email
    `<div class="g-win mail"><div class="g-bar"><i></i><i></i><i></i><span>Inbox</span></div><div class="g-page">
<div class="g-mailrow"><span class="g-mav">S</span><div><b>${mFrom}</b><small>${mSubj}</small></div></div>
<div class="g-mailbody"><p>${mBody}</p><span class="g-btn o hl">${mBtn}${CURSOR}</span>
<div class="g-file"><span class="g-zip">ZIP</span><div><b>export_12345678.zip</b><small>↓ 100%</small></div></div></div>
</div></div>`,
    // 5. drop on this site
    `<div class="g-drop"><div class="g-file fly"><span class="g-zip">ZIP</span><div><b>export_12345678.zip</b></div></div><div class="g-dz"><span>${t.mockDrop}</span></div></div>`,
  ];
}

export function renderGuide(el, t) {
  const m = mocks(t);
  el.innerHTML = `
<div class="g-head"><h2>${t.guideTitle}</h2><p>${t.guideSub}</p></div>
<ol class="g-steps">${t.guide.map(([h, p], i) => `
<li class="g-step">
<div class="g-txt"><span class="g-n">${i + 1}</span><h3>${h}</h3><p>${p}</p>
${i === 0 ? `<a class="btn ghost sm" href="https://www.strava.com/athlete/download_my_account" target="_blank" rel="noopener">${t.openAccount}</a>` : ""}
${i === 2 ? `<a class="btn primary sm" href="#dropzone">${t.toDrop}</a>` : ""}
</div>
<div class="g-ill" aria-hidden="true">${m[i]}</div>
</li>`).join("")}</ol>`;
  // Play each illustration's animation when it scrolls into view.
  const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("live", e.isIntersecting)), { threshold: .35 });
  el.querySelectorAll(".g-step").forEach(s => io.observe(s));
}
