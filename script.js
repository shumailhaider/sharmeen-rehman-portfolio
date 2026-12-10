/* ============================================================
   Sharmeen Rehman - Portfolio prototype
   GSAP + ScrollTrigger + Lenis
   ============================================================ */

gsap.registerPlugin(ScrollTrigger);

const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Lenis smooth scroll ---------- */
let lenis;
if (!prefersReduced && typeof Lenis !== "undefined") {
  try {
    lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  } catch (err) {
    console.warn("Lenis failed to init, continuing without smooth scroll:", err);
  }
}

/* ============================================================
   TEXT SPLITTING HELPERS
   ============================================================ */
function splitWordsMasked(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.innerHTML = "";
  const inners = [];
  words.forEach((w, i) => {
    const mask = document.createElement("span");
    mask.className = "mask";
    const inner = document.createElement("span");
    inner.className = "word";
    inner.textContent = w;
    mask.appendChild(inner);
    el.appendChild(mask);
    if (i < words.length - 1) el.appendChild(document.createTextNode(" "));
    inners.push(inner);
  });
  return inners;
}

/* ============================================================
   HERO DOT FIELD (canvas) - dots assemble into the name
   ============================================================ */
const canvas = document.getElementById("dots");
const ctx = canvas.getContext("2d");

let ambient = [];   // background field dots (always rest on their grid home)
let textDots = [];  // dots that fly in to form "SHARMEEN REHMAN"
let W = 0, H = 0, DPR = Math.min(window.devicePixelRatio || 1, 2);

const mouse = { x: -9999, y: -9999, active: false };

// driven by the intro timeline
//   morph  0 → scattered field      1 → letters assembled
//   energy idle vibration amount
//   repel  cursor repulsion strength
const field = { morph: 0, energy: 1, repel: 0 };

function makeDot(homeX, homeY) {
  return {
    homeX, homeY,
    tx: homeX, ty: homeY,      // morph target
    x: homeX, y: homeY,        // current
    p: 0,                      // assembled progress (0 scattered → 1 letter)
    order: 0,                  // left→right write order (0..1)
    amp: 3 + Math.random() * 4,
    sx: 0.15 + Math.random() * 0.25,
    sy: 0.15 + Math.random() * 0.25,
    px: Math.random() * Math.PI * 2,
    py: Math.random() * Math.PI * 2,
  };
}

// Even background grid - these never move (target == home)
function buildAmbient() {
  const gap = W < 600 ? 30 : 40;
  const cols = Math.floor(W / gap);
  const rows = Math.floor(H / gap);
  const offX = (W - (cols - 1) * gap) / 2;
  const offY = (H - (rows - 1) * gap) / 2;

  ambient = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ambient.push(makeDot(offX + c * gap, offY + r * gap));
    }
  }
}

// Sample the two words from the Anton font into a cloud of target points
function sampleTextPoints() {
  const off = document.createElement("canvas");
  off.width = Math.max(1, Math.floor(W));
  off.height = Math.max(1, Math.floor(H));
  const o = off.getContext("2d");

  o.fillStyle = "#fff";
  o.textAlign = "center";
  o.textBaseline = "middle";

  const lines = ["SHARMEEN", "REHMAN"];
  let size = Math.min(W * 0.15, H * 0.24);
  const setFont = () => { o.font = `400 ${size}px "Anton", sans-serif`; };
  setFont();
  // shrink until the widest word fits comfortably
  while (size > 12 && o.measureText("SHARMEEN").width > W * 0.84) {
    size -= 2; setFont();
  }

  const lineH = size * 0.94;
  const cx = W / 2;
  const cy = H * 0.42;   // sit a little above center for cleaner space above the title
  o.fillText(lines[0], cx, cy - lineH * 0.5);
  o.fillText(lines[1], cx, cy + lineH * 0.5);

  const data = o.getImageData(0, 0, off.width, off.height).data;
  // regular matrix pitch → clean evenly-spaced "LED" dots
  const step = W < 600 ? 10 : 12;
  const pts = [];
  for (let y = 0; y < off.height; y += step) {
    for (let x = 0; x < off.width; x += step) {
      if (data[(y * off.width + x) * 4 + 3] > 128) {
        pts.push({ x, y });
      }
    }
  }
  return pts;
}

// One dot per sampled point; home is a random scatter point so they melt
// into the background field when morph === 0.
function buildTextDots() {
  const pts = sampleTextPoints();
  textDots = pts.map((p) => {
    const d = makeDot(Math.random() * W, Math.random() * H);
    d.tx = p.x;
    d.ty = p.y;
    d.order = W ? p.x / W : 0;   // dots on the left "write" first
    return d;
  });
}

function buildField() {
  const rect = canvas.getBoundingClientRect();
  W = rect.width; H = rect.height;
  canvas.width = W * DPR;
  canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  buildAmbient();
  buildTextDots();
}

// per-dot assemble progress, staggered left→right so the name "writes" in
function dotProgress(d) {
  const k = 0.7; // how spread out the writing is
  let p = field.morph * (1 + k) - d.order * k;
  if (p < 0) p = 0; else if (p > 1) p = 1;
  return p * p * (3 - 2 * p); // smoothstep
}

function stepDot(d, t) {
  const p = d.tx === d.homeX && d.ty === d.homeY ? field.morph : dotProgress(d);
  d.p = p;

  // position lerped from scattered home toward letter target
  const bx = d.homeX + (d.tx - d.homeX) * p;
  const by = d.homeY + (d.ty - d.homeY) * p;

  // slow wander ("here and there") - fades out as the dot locks into a letter
  const drift = field.energy * (1 - p * 0.85);
  let tx = bx + Math.sin(t * d.sx + d.px) * d.amp * drift;
  let ty = by + Math.cos(t * d.sy + d.py) * d.amp * drift;

  // cursor repulsion
  if (mouse.active && field.repel > 0) {
    const dx = d.x - mouse.x;
    const dy = d.y - mouse.y;
    const dist = Math.hypot(dx, dy);
    const repelR = 130;
    if (dist < repelR) {
      const f = (1 - dist / repelR) * 22 * field.repel;
      tx += (dx / (dist || 1)) * f;
      ty += (dy / (dist || 1)) * f;
    }
  }

  d.x += (tx - d.x) * 0.16;
  d.y += (ty - d.y) * 0.16;
}

function renderDots(time) {
  ctx.clearRect(0, 0, W, H);
  const t = time * 0.001;

  for (let i = 0; i < ambient.length; i++) stepDot(ambient[i], t);
  for (let i = 0; i < textDots.length; i++) stepDot(textDots[i], t);

  // background field
  ctx.fillStyle = "rgba(255,255,255,0.38)";
  for (let i = 0; i < ambient.length; i++) {
    const d = ambient[i];
    ctx.beginPath();
    ctx.arc(d.x, d.y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // letter dots - each brightens + grows as it lands in place
  for (let i = 0; i < textDots.length; i++) {
    const d = textDots[i];
    ctx.beginPath();
    ctx.arc(d.x, d.y, 1.6 + 1.8 * d.p, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${0.4 + 0.55 * d.p})`;
    ctx.fill();
  }

  requestAnimationFrame(renderDots);
}

buildField();
requestAnimationFrame(renderDots);

window.addEventListener("resize", buildField);

window.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = e.clientX - rect.left;
  mouse.y = e.clientY - rect.top;
  mouse.active = true;
});

/* ============================================================
   INTRO TIMELINE
   ============================================================ */
const heroTitle = document.querySelector(".hero__title");
const heroTitleWords = splitWordsMasked(heroTitle);
const heroLead = document.querySelector(".hero__lead");

// the dots now spell the name, so the old HTML name reveal is retired
const intro = document.getElementById("intro");
if (intro) intro.style.display = "none";

function startIntro() {
  if (prefersReduced) {
    field.repel = 1;
    gsap.set(heroTitleWords, { y: 0 });
    gsap.set([".nav", ".hero__lead", ".hero__scroll"], { opacity: 1, y: 0 });
    return;
  }

  document.body.style.overflow = "hidden";

  const tl = gsap.timeline({
    defaults: { ease: "power3.out" },
    onComplete: () => { document.body.style.overflow = ""; },
  });

  // 1. dots just drift slowly "here and there" for the first ~3 seconds
  //    (the timeline simply waits - the render loop keeps wandering)

  // 2. dots gather and "write" SHARMEEN REHMAN (left → right) - quick 1s reveal
  tl.fromTo(field, { morph: 0 }, { morph: 1, duration: 1.0, ease: "power2.inOut" }, 0.4);

  // 3. nav + hero content fade in once the name is written (name stays)
  tl.to(field, { repel: 1, duration: 0.8 }, ">-0.4");
  tl.to(".nav", { opacity: 1, y: 0, duration: 0.8 }, "<");
  tl.to(heroTitleWords, { y: 0, duration: 1.0, stagger: 0.08, ease: "power4.out" }, "<+0.1")
    .to(heroLead, { opacity: 1, duration: 0.8 }, "-=0.6")
    .to(".hero__scroll", { opacity: 1, duration: 0.6 }, "-=0.4");
}

// wait for the Anton font so the letters sample crisply, then go
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => { buildTextDots(); startIntro(); });
} else {
  startIntro();
}

/* ============================================================
   CUSTOM CURSOR
   ============================================================ */
const cursor = document.querySelector(".cursor");
if (cursor && window.matchMedia("(hover: hover)").matches) {
  const cx = gsap.quickTo(cursor, "x", { duration: 0.5, ease: "power3" });
  const cy = gsap.quickTo(cursor, "y", { duration: 0.5, ease: "power3" });
  window.addEventListener("mousemove", (e) => { cx(e.clientX); cy(e.clientY); });

  document.querySelectorAll("a, button, [data-magnetic]").forEach((el) => {
    el.addEventListener("mouseenter", () => cursor.classList.add("is-hover"));
    el.addEventListener("mouseleave", () => cursor.classList.remove("is-hover"));
  });
}

/* ============================================================
   MAGNETIC BUTTONS
   ============================================================ */
document.querySelectorAll("[data-magnetic]").forEach((el) => {
  const strength = 0.4;
  const xTo = gsap.quickTo(el, "x", { duration: 0.6, ease: "elastic.out(1,0.4)" });
  const yTo = gsap.quickTo(el, "y", { duration: 0.6, ease: "elastic.out(1,0.4)" });
  el.addEventListener("mousemove", (e) => {
    const r = el.getBoundingClientRect();
    xTo((e.clientX - (r.left + r.width / 2)) * strength);
    yTo((e.clientY - (r.top + r.height / 2)) * strength);
  });
  el.addEventListener("mouseleave", () => { xTo(0); yTo(0); });
});

/* ============================================================
   ABOUT - floating skill cards
   ============================================================ */
const SKILL_ICONS = {
  play: '<circle cx="12" cy="12" r="8.5"/><path d="M10.2 9.1l4.8 2.9-4.8 2.9V9.1z"/>',
  cube: '<path d="M12 3l7.5 4.3v8.4L12 20.4l-7.5-4.7V7.3L12 3z"/><path d="M12 11.6l7.5-4.3M12 11.6v8.8M12 11.6L4.5 7.3"/>',
  sparkle: '<path d="M12 4l1.6 4.9 4.9 1.6-4.9 1.6L12 17l-1.6-4.9-4.9-1.6 4.9-1.6L12 4z"/><path d="M18.8 15.4l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2z"/>',
  share: '<circle cx="6" cy="12" r="2.4"/><circle cx="17.5" cy="5.8" r="2.4"/><circle cx="17.5" cy="18.2" r="2.4"/><path d="M8.2 10.8l7-3.9M8.2 13.2l7 3.9"/>',
  megaphone: '<path d="M4 10.5V14h3.2l6.8 4V6.5l-6.8 4H4z"/><path d="M17.5 9.5a4 4 0 010 5.5"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.6 15.6L20 20"/>',
  pencil: '<path d="M4 20l1.2-4.2L15.8 5.2a2.15 2.15 0 013 3L8.2 18.8 4 20z"/><path d="M13.6 7.4l3 3"/>',
  brush: '<path d="M15.2 4.6a2.1 2.1 0 013 3.1L11 14.8l-4.2 1.2 1.2-4.2 7.2-7.2z"/><path d="M5 19.6c1.9-.2 3-1.1 3.5-2.6"/>',
  layers: '<path d="M12 3.5l8.5 4.7L12 12.9 3.5 8.2 12 3.5z"/><path d="M3.5 13l8.5 4.7L20.5 13"/>',
  pentool: '<path d="M12 19.5l6.5-6.5-2.7-5.6H8.2L5.5 13l6.5 6.5z"/><path d="M12 19.5v-8"/><circle cx="12" cy="9.8" r="1.6"/>',
  video: '<rect x="3" y="7" width="12" height="10" rx="2"/><path d="M15 10.5l6-3v9l-6-3"/>',
  tabletpen: '<rect x="4.5" y="3.5" width="15" height="17" rx="2.5"/><path d="M9 16.6l4.7-4.7a1.6 1.6 0 012.3 2.3l-4.7 4.7-2.9.6.6-2.9z"/>',
  orbit: '<circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="8.5"/><circle cx="18.3" cy="6.4" r="1.6"/>',
  render: '<path d="M4.5 8L12 3.7 19.5 8v8L12 20.3 4.5 16V8z"/><circle cx="12" cy="12" r="2.2"/>',
  gamepad: '<path d="M7 9h10a4.5 4.5 0 014.5 4.5v1.7a2.8 2.8 0 01-5.2 1.4L15.5 15h-7l-.8 1.6a2.8 2.8 0 01-5.2-1.4v-1.7A4.5 4.5 0 017 9z"/><path d="M8.4 12h3.2M10 10.4v3.2M15.8 11.4h.01M17.8 13.2h.01"/>',
};

// [label, icon, desktop position]
const SKILLS = [
  ["2D Illustration & Animation", "play",      "left:6%;top:13%"],
  ["3D Animation",                "cube",      "left:32%;top:7%"],
  ["Content Creation",            "sparkle",   "left:52%;top:14%"],
  ["Social Media Management",     "share",     "left:70%;top:7%"],
  ["Marketing",                   "megaphone", "right:4%;top:22%"],
  ["Research",                    "search",    "left:4%;top:33%"],
  ["Blender",                     "orbit",     "right:5%;top:38%"],
  ["Hand Drawing",                "pencil",    "left:5%;top:55%"],
  ["Unreal Engine",               "gamepad",   "right:6%;top:55%"],
  ["Digital Illustration",        "brush",     "left:9%;top:74%"],
  ["Adobe Photoshop",             "layers",    "left:29%;top:85%"],
  ["Adobe Illustrator",           "pentool",   "left:51%;top:88%"],
  ["Adobe Premiere Pro",          "video",     "left:70%;top:79%"],
  ["Procreate",                   "tabletpen", "right:5%;top:70%"],
  ["Cinema 4D",                   "render",    "left:24%;top:64%"],
];

const aboutCanvas = document.getElementById("aboutCanvas");
const skillsField = document.getElementById("skillsField");

if (skillsField) {
  skillsField.innerHTML = SKILLS.map(([label, icon, pos]) => `
    <div class="skill" role="listitem" style="${pos}" data-float="${(0.03 + Math.random() * 0.06).toFixed(3)}">
      <div class="skill__float">
        <div class="skill__card">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SKILL_ICONS[icon]}</svg>
          <span>${label}</span>
        </div>
      </div>
    </div>`).join("");

  // randomize each card's idle drift so the motion feels organic
  skillsField.querySelectorAll(".skill__float").forEach((el) => {
    el.style.setProperty("--fdur", (7 + Math.random() * 6).toFixed(2) + "s");
    el.style.setProperty("--fdel", (-Math.random() * 10).toFixed(2) + "s");
    el.style.setProperty("--fx", ((Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 6)).toFixed(1) + "px");
    el.style.setProperty("--fy", (-(6 + Math.random() * 7)).toFixed(1) + "px");
  });
}

/* mouse parallax (outer .skill layer, desktop only) */
if (aboutCanvas && !prefersReduced && window.matchMedia("(hover: hover)").matches) {
  const movers = [...aboutCanvas.querySelectorAll("[data-float]")].map((el) => ({
    depth: parseFloat(el.dataset.float) || 0.05,
    xTo: gsap.quickTo(el, "x", { duration: 1, ease: "power3" }),
    yTo: gsap.quickTo(el, "y", { duration: 1, ease: "power3" }),
  }));
  aboutCanvas.addEventListener("mousemove", (e) => {
    const r = aboutCanvas.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    movers.forEach((m) => { m.xTo(dx * m.depth); m.yTo(dy * m.depth); });
  });
}

/* scroll-linked morph on desktop; click-to-expand elsewhere */
const scrubMode = !prefersReduced && window.matchMedia("(min-width: 721px)").matches;

/* entrance - cards settle in, then the idle float takes over.
   In scrub mode the About card's size/transform belong to the scroll
   timeline, so its entrance is a pure fade (no shared properties). */
if (aboutCanvas && !prefersReduced) {
  gsap.from(scrubMode ? ".skill__float" : ".skill__float, .aboutCard", {
    opacity: 0,
    y: 26,
    scale: 0.92,
    duration: 0.9,
    ease: "power3.out",
    stagger: { each: 0.05, from: "random" },
    clearProps: "all",
    scrollTrigger: { trigger: "#about", start: "top 72%", once: true },
    onComplete: () => aboutCanvas.classList.add("has-float"),
  });
  if (scrubMode) {
    gsap.from("#aboutCard", {
      opacity: 0,
      duration: 0.8,
      ease: "power2.out",
      clearProps: "opacity",
      scrollTrigger: { trigger: "#about", start: "top 72%", once: true },
    });
  }
} else if (aboutCanvas) {
  aboutCanvas.classList.add("has-float");
}

/* ============================================================
   ABOUT - About Me card
   Desktop: cinematic scroll-linked morph (pinned + scrubbed).
   Mobile / reduced motion: click to expand.
   ============================================================ */
const aboutSection = document.querySelector(".about");
const aboutTitle = document.getElementById("aboutTitle");
const aboutCard = document.getElementById("aboutCard");
const aboutToggle = document.getElementById("aboutToggle");
const aboutBodyInner = document.querySelector(".aboutCard__bodyInner");

if (aboutCard && aboutToggle && scrubMode) {
  aboutSection.classList.add("about--scrub");
  aboutToggle.setAttribute("tabindex", "-1");

  const cardWidth = () => Math.min(620, window.innerWidth * 0.86);

  // natural body height at the card's final width (so the reveal
  // lands exactly, measured again on every ScrollTrigger refresh)
  const bodyHeight = () => {
    const prevCard = aboutCard.style.width;
    const prevBody = aboutBodyInner.style.height;
    aboutCard.style.width = cardWidth() + "px";
    aboutBodyInner.style.height = "auto";
    const h = aboutBodyInner.offsetHeight;
    aboutCard.style.width = prevCard;
    aboutBodyInner.style.height = prevBody;
    return h;
  };

  // GSAP owns the title + slot transforms from here on
  gsap.set(aboutTitle, { xPercent: -50, yPercent: -50, left: "50%", top: "40%" });
  gsap.set(".aboutSlot", { xPercent: -50, left: "50%", top: "56%" });

  const morph = gsap.timeline({
    defaults: { ease: "power2.inOut" },
    scrollTrigger: {
      trigger: "#about",
      start: "top top",
      end: "+=130%",
      scrub: 0.9,
      pin: "#aboutPin",
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) =>
        aboutToggle.setAttribute("aria-expanded", String(self.progress > 0.5)),
    },
  });

  // heading shrinks into the top-left corner, making room
  morph.to(aboutTitle, {
    left: "40px",
    top: "64px",
    xPercent: 0,
    yPercent: 0,
    fontSize: "44px",
    duration: 1,
  }, 0);

  // card grows into a panel while drifting to the true center
  morph.to(aboutCard, {
    width: cardWidth,
    borderRadius: 22,
    duration: 0.9,
  }, 0.15);
  morph.to(".aboutSlot", {
    top: "50%",
    yPercent: -50,
    duration: 0.9,
  }, 0.15);

  // body opens…
  morph.to(aboutBodyInner, { height: bodyHeight, duration: 0.7 }, 0.4);
  morph.to(".aboutCard__chev", { rotation: 180, duration: 0.5 }, 0.4);

  // …and the paragraph fades in while rising
  morph.fromTo(".aboutCard__para",
    { opacity: 0, y: 14 },
    { opacity: 1, y: 0, ease: "power2.out", duration: 0.5 },
    0.6);

  // surrounding skill cards recede to focus the text
  morph.to(".skill", { opacity: 0.3, ease: "power1.inOut", duration: 0.6 }, 0.55);
} else if (aboutCard && aboutToggle) {
  const setOpen = (open) => {
    aboutCard.classList.toggle("is-open", open);
    aboutCanvas.classList.toggle("has-open", open);
    aboutToggle.setAttribute("aria-expanded", String(open));
  };
  aboutToggle.addEventListener("click", () =>
    setOpen(!aboutCard.classList.contains("is-open"))
  );
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setOpen(false);
  });
}

/* ============================================================
   WORK - wireframe globe + card pager
   ============================================================ */
(function buildGlobe() {
  const holder = document.getElementById("workGlobe");
  if (!holder) return;

  const R = 48, cx = 50, cy = 50;
  const parts = [`<circle cx="${cx}" cy="${cy}" r="${R}"/>`];

  // meridians (vertical family) + parallels (horizontal family):
  // for a sphere viewed head-on, a meridian at longitude λ is an
  // ellipse rx = R·sin λ, ry = R.  Mirror the same set horizontally
  // to get the parallels, giving a clean symmetric wireframe ball.
  const lon = [15, 30, 45, 60, 75];
  lon.forEach((deg) => {
    const s = (R * Math.sin((deg * Math.PI) / 180)).toFixed(2);
    parts.push(`<ellipse cx="${cx}" cy="${cy}" rx="${s}" ry="${R}"/>`);   // meridian
    parts.push(`<ellipse cx="${cx}" cy="${cy}" rx="${R}" ry="${s}"/>`);   // parallel
  });
  // central axes
  parts.push(`<line x1="${cx}" y1="${cy - R}" x2="${cx}" y2="${cy + R}"/>`);
  parts.push(`<line x1="${cx - R}" y1="${cy}" x2="${cx + R}" y2="${cy}"/>`);

  holder.innerHTML =
    `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${parts.join("")}</svg>`;
})();

(function workPager() {
  const track = document.getElementById("workTrack");
  const prev = document.getElementById("workPrev");
  const next = document.getElementById("workNext");
  const count = document.getElementById("workCount");
  if (!track || !prev || !next) return;

  const total = track.children.length;
  const pad = (n) => String(n).padStart(2, "0");

  const step = () => {
    const first = track.children[0];
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    return first.getBoundingClientRect().width + gap;
  };

  const sync = () => {
    const max = track.scrollWidth - track.clientWidth - 1;
    prev.disabled = track.scrollLeft <= 1;
    next.disabled = track.scrollLeft >= max;

    // how many whole cards fit in the viewport → label the visible range
    const perView = Math.max(1, Math.round(track.clientWidth / step()));
    const startIdx = Math.round(track.scrollLeft / step());
    const from = Math.min(startIdx + 1, total);
    const to = Math.min(startIdx + perView, total);
    if (count) count.textContent = `(${pad(from)}–${pad(to)} / ${pad(total)})`;
  };

  prev.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: "smooth" }));
  next.addEventListener("click", () => track.scrollBy({ left: step(), behavior: "smooth" }));
  track.addEventListener("scroll", () => requestAnimationFrame(sync), { passive: true });
  window.addEventListener("resize", sync);
  sync();
})();

/* ============================================================
   CONTACT - reveal + mailto form
   ============================================================ */
(function contact() {
  const section = document.getElementById("contact");
  if (!section) return;

  /* gentle entrance to match the rest of the site */
  if (!prefersReduced) {
    gsap.from(section.querySelectorAll(".contact__title, .contact__rule, .contact__left, .contact__form"), {
      opacity: 0,
      y: 40,
      duration: 0.9,
      ease: "power3.out",
      stagger: 0.08,
      scrollTrigger: { trigger: section, start: "top 72%", once: true },
    });
  }

  /* no backend → build a prefilled email and hand off to the mail client */
  const form = document.getElementById("contactForm");
  const note = document.getElementById("formNote");
  if (!form) return;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const message = form.message.value.trim();

    if (!name || !email || !message) {
      note.style.color = "#ff8f8f";
      note.textContent = "Please fill in every field before sending.";
      return;
    }

    const subject = encodeURIComponent(`New project enquiry from ${name}`);
    const body = encodeURIComponent(`${message}\n\nFrom ${name}\n${email}`);
    window.location.href = `mailto:shellyhdr@gmail.com?subject=${subject}&body=${body}`;

    note.style.color = "#8fe3a6";
    note.textContent = "Opening your mail app… thanks for reaching out!";
    form.reset();
  });
})();

/* ============================================================
   PROJECT OVERLAY - mirror-glass full-screen case study
   card → expands from its own rect to full screen (clip-path)
   ============================================================ */
(function projectOverlay() {
  const overlay = document.getElementById("projectOverlay");
  const glass = document.getElementById("poGlass");
  const sheet = document.getElementById("poSheet");
  const viewport = document.getElementById("poViewport");
  const content = document.getElementById("poContent");
  const closeBtn = document.getElementById("poClose");
  const dataRoot = document.getElementById("projectData");
  if (!overlay || !dataRoot) return;

  const cards = document.querySelectorAll(".workCard__media[data-project]");
  let activeCard = null;
  let isOpen = false;
  let anim = null;

  const insetFromRect = (r, rad) =>
    `inset(${r.top}px ${window.innerWidth - r.right}px ${window.innerHeight - r.bottom}px ${r.left}px round ${rad}px)`;

  function open(card) {
    if (isOpen) return;
    const id = card.dataset.project;
    const source = dataRoot.querySelector(`[data-project="${id}"]`);
    if (!source) return;

    content.innerHTML = "";
    content.appendChild(source.cloneNode(true));
    viewport.scrollTop = 0;

    activeCard = card;
    isOpen = true;
    overlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("po-lock");
    if (lenis) lenis.stop();

    const r = card.getBoundingClientRect();

    gsap.set(overlay, { autoAlpha: 1 });
    gsap.set(sheet, { clipPath: insetFromRect(r, 18) });
    gsap.set(content, { opacity: 0 });
    gsap.set(closeBtn, { autoAlpha: 0 });

    if (prefersReduced) {
      gsap.set(sheet, { clipPath: "inset(0px round 0px)" });
      gsap.set([glass, content, closeBtn], { autoAlpha: 1, opacity: 1 });
      return;
    }

    const box = { t: r.top, rr: window.innerWidth - r.right, b: window.innerHeight - r.bottom, l: r.left, rad: 18 };
    anim = gsap.timeline();
    anim
      .to(glass, { opacity: 1, duration: 0.5, ease: "power2.out" }, 0)
      .to(box, {
        t: 0, rr: 0, b: 0, l: 0, rad: 0,
        duration: 0.7, ease: "power3.inOut",
        onUpdate: () => {
          sheet.style.clipPath = `inset(${box.t}px ${box.rr}px ${box.b}px ${box.l}px round ${box.rad}px)`;
        },
      }, 0)
      .to(content, { opacity: 1, duration: 0.55, ease: "power2.out" }, 0.28)
      .to(closeBtn, { autoAlpha: 1, duration: 0.4 }, 0.4);
  }

  function close() {
    if (!isOpen || !activeCard) return;
    if (anim) anim.kill();

    const finish = () => {
      gsap.set(overlay, { autoAlpha: 0 });
      overlay.setAttribute("aria-hidden", "true");
      document.body.classList.remove("po-lock");
      if (lenis) lenis.start();
      content.innerHTML = "";
      isOpen = false;
      activeCard = null;
    };

    if (prefersReduced) { finish(); return; }

    const r = activeCard.getBoundingClientRect();
    const box = { t: 0, rr: 0, b: 0, l: 0, rad: 0 };
    gsap.timeline({ onComplete: finish })
      .to(closeBtn, { autoAlpha: 0, duration: 0.2 }, 0)
      .to(content, { opacity: 0, duration: 0.3, ease: "power2.in" }, 0)
      .to(box, {
        t: r.top, rr: window.innerWidth - r.right, b: window.innerHeight - r.bottom, l: r.left, rad: 18,
        duration: 0.55, ease: "power3.inOut",
        onUpdate: () => {
          sheet.style.clipPath = `inset(${box.t}px ${box.rr}px ${box.b}px ${box.l}px round ${box.rad}px)`;
        },
      }, 0.08)
      .to(glass, { opacity: 0, duration: 0.4 }, 0.2);
  }

  cards.forEach((card) => card.addEventListener("click", () => open(card)));
  closeBtn.addEventListener("click", close);
  glass.addEventListener("click", close);
  window.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
})();

/* ============================================================
   GLASS NAV - smooth scroll + scrollspy
   ============================================================ */
(function glassNav() {
  const links = [...document.querySelectorAll(".navBtn[data-nav]")];
  if (!links.length) return;

  // click - smooth scroll to the section (nav buttons + the "Contact Us" CTA)
  const clickables = [...document.querySelectorAll('.navBtn[data-nav], .work__hire')];
  clickables.forEach((l) =>
    l.addEventListener("click", (e) => {
      const href = l.getAttribute("href");
      if (!href || !href.startsWith("#")) return;
      const target = document.querySelector(href);
      if (!target) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(target, { offset: 0 });
      else target.scrollIntoView({ behavior: "smooth" });
    })
  );

  // scrollspy - highlight the section currently in view
  const sections = ["hero", "about", "work", "contact"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  const setActive = (id) =>
    links.forEach((l) => l.classList.toggle("is-active", l.dataset.nav === id));

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => { if (en.isIntersecting) setActive(en.target.id); });
    },
    { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
  );
  sections.forEach((s) => io.observe(s));
})();

/* keep ScrollTrigger synced after load */
window.addEventListener("load", () => ScrollTrigger.refresh());
