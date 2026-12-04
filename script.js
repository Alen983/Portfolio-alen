(() => {
  const $ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const desktop = () => innerWidth > 900;

  const frames = $(".home .frame");
  const bentos = $(".bento");
  const groups = $(".group");
  const marked = $("[data-section]");
  const indexLinks = $(".index a");
  const label = document.getElementById("currentSection");
  const progress = document.getElementById("progress");
  const toTop = $(".totop")[0];

  /* ---------- spinning text rings (SVG, built from data-text) ---------- */
  let ringId = 0;
  const DEFAULT_RING = "Alen Varghese • Salesforce Developer • 2026";

  function buildRing(el, text) {
    const id = "ringpath" + ++ringId;
    let t = text.toUpperCase() + " • ";
    while (t.length < 30) t += text.toUpperCase() + " • ";
    el.innerHTML =
      '<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">' +
      `<defs><path id="${id}" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0"/></defs>` +
      `<text><textPath href="#${id}" textLength="486" lengthAdjust="spacing">${t}</textPath></text>` +
      '<g class="ring__star"><path d="M100 80v40M80 100h40M86 86l28 28M114 86l-28 28"/></g>' +
      "</svg>";
  }

  // auto-add a ring to every title card that has no stamp
  $(".c-t").forEach((c) => {
    if (c.querySelector(".pstamp") || c.querySelector(".ring")) return;
    const r = document.createElement("span");
    r.className = "ring";
    r.dataset.text = c.dataset.ring || DEFAULT_RING;
    r.setAttribute("aria-hidden", "true");
    c.appendChild(r);
  });
  $(".ring[data-text]").forEach((r) => buildRing(r, r.dataset.text));

  /* ---------- pointer spotlight + tilt ---------- */
  $(".card").forEach((c) => {
    const s = document.createElement("span");
    s.className = "spot";
    s.setAttribute("aria-hidden", "true");
    c.appendChild(s);
  });

  if (finePointer && !reduce) {
    document.addEventListener(
      "pointermove",
      (e) => {
        const card = e.target.closest && e.target.closest(".card");
        if (!card) return;
        const r = card.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        card.style.setProperty("--mx", x + "px");
        card.style.setProperty("--my", y + "px");
        card.style.setProperty("--ry", ((x / r.width - 0.5) * 6).toFixed(2) + "deg");
        card.style.setProperty("--rx", ((0.5 - y / r.height) * 6).toFixed(2) + "deg");
      },
      { passive: true }
    );

    // magnetic buttons
    $(".btn, .totop").forEach((b) => {
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.25;
        const y = (e.clientY - r.top - r.height / 2) * 0.35;
        b.style.transform = `translate(${x}px, ${y}px)`;
      });
      b.addEventListener("pointerleave", () => (b.style.transform = ""));
    });
  }

  /* ---------- count-up ---------- */
  function countUp(el) {
    const end = parseInt(el.dataset.count, 10);
    if (reduce || isNaN(end)) return;
    const dur = 1400;
    const t0 = performance.now();
    (function tick(now) {
      const p = Math.min(1, (now - t0) / dur);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }
  const counted = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          countUp(e.target);
          counted.unobserve(e.target);
        }
      }),
    { threshold: 0.6 }
  );
  $(".count[data-count]").forEach((c) => counted.observe(c));

  /* ---------- reveal on enter ---------- */
  bentos.forEach((b) => Array.from(b.children).forEach((c, i) => c.style.setProperty("--i", i)));

  const reveal = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        el.classList.add("is-visible");
        if (el.classList.contains("bento")) setTimeout(() => el.classList.add("settled"), 1400);
        reveal.unobserve(el);
      });
      requestAnimationFrame(warp);
    },
    { threshold: 0.1, rootMargin: "0px 0px -6% 0px" }
  );
  [...frames, ...bentos, ...groups].forEach((el) => reveal.observe(el));

  /* ---------- active section / now showing ---------- */
  function updateActive() {
    if (!marked.length) return;
    const mid = innerHeight * 0.5;
    let current = marked[0];
    marked.forEach((el) => {
      if (el.getBoundingClientRect().top <= mid) current = el;
    });
    indexLinks.forEach((a) => a.classList.toggle("is-active", a.dataset.target === current.dataset.section));

    const home = document.getElementById("home");
    if (label && home && frames.length && home.getBoundingClientRect().bottom > mid) {
      const f = frames.filter((fr) => fr.getBoundingClientRect().top <= mid).pop() || frames[0];
      if (label.textContent !== f.dataset.label) label.textContent = f.dataset.label;
    }
  }

  /* ---------- curved carousel ---------- */
  function warp() {
    if (!frames.length) return;
    const vh = innerHeight;
    frames.forEach((f) => {
      const visible = f.classList.contains("is-visible");
      if (reduce || !desktop()) {
        f.style.transform = visible ? "none" : "";
        return;
      }
      const r = f.getBoundingClientRect();
      const d = Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / vh));
      f.style.transform = `translateY(${visible ? 0 : 40}px) rotateX(${d * -6}deg) scale(${1 - Math.abs(d) * 0.04})`;
    });
  }

  /* ---------- progress + to-top ---------- */
  function updateChrome() {
    const max = document.documentElement.scrollHeight - innerHeight;
    if (progress) progress.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    if (toTop) toTop.classList.toggle("is-on", scrollY > innerHeight * 0.9);
  }
  if (toTop) toTop.addEventListener("click", () => scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }));

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      updateActive();
      warp();
      updateChrome();
      ticking = false;
    });
  }

  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();
})();
