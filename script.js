(() => {
  const $ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const desktop = () => innerWidth > 900;

  const frames = $(".home .frame");
  const bentos = $(".bento");
  const reveals = $(".group, .tl-wrap");
  const marked = $("[data-section]");
  const indexLinks = $(".index a");
  const label = document.getElementById("currentSection");
  const progress = document.getElementById("progress");
  const toTop = $(".totop")[0];

  /* ---------- intro loader: 0 -> 100% ---------- */
  const loader = document.getElementById("loader");
  if (loader && root.classList.contains("loading")) {
    const num = document.getElementById("loaderNum");
    const bar = document.getElementById("loaderBar");
    const t0 = performance.now();
    const dur = 1500;
    const finish = () => {
      try { sessionStorage.setItem("seen", "1"); } catch (e) {}
      loader.classList.add("done");
      root.classList.add("go");
      setTimeout(() => root.classList.remove("loading", "go"), 1000);
    };
    (function tick(now) {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 2.2);
      num.textContent = Math.round(e * 100);
      bar.style.transform = `scaleX(${e})`;
      p < 1 ? requestAnimationFrame(tick) : finish();
    })(t0);
  }

  /* ---------- custom cursor (fine pointers only) ---------- */
  if (finePointer && !reduce) {
    const cur = document.createElement("div");
    cur.className = "cursor";
    cur.setAttribute("aria-hidden", "true");
    cur.innerHTML = "<span></span>";
    document.body.appendChild(cur);
    const lab = cur.firstChild;
    let x = -100, y = -100, tx = -100, ty = -100;

    addEventListener("pointermove", (e) => {
      tx = e.clientX; ty = e.clientY;
      if (!root.classList.contains("has-cursor")) { root.classList.add("has-cursor"); x = tx; y = ty; }
    }, { passive: true });
    document.documentElement.addEventListener("mouseleave", () => cur.classList.add("is-hidden"));
    document.documentElement.addEventListener("mouseenter", () => cur.classList.remove("is-hidden"));

    (function loop() {
      x += (tx - x) * 0.25; y += (ty - y) * 0.25;
      cur.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      requestAnimationFrame(loop);
    })();

    const setCursor = (state, text = "") => {
      cur.className = "cursor" + (state ? " " + state : "");
      lab.textContent = text;
    };
    document.addEventListener("pointerover", (e) => {
      const el = e.target.closest && e.target.closest("[data-cursor], .frame, summary, [role=tab], .link-card, .btn, .totop, a, button");
      if (!el) return setCursor("");
      let text = el.dataset.cursor;
      if (text === undefined) {
        if (el.matches(".frame")) text = "Explore";
        else if (el.matches("summary")) text = "Open";
        else if (el.matches("[role=tab]")) text = "View";
        else if (el.matches(".link-card")) text = "Open";
        else text = "";
      }
      text ? setCursor("is-link", text) : setCursor("is-hover");
    });
  }

  /* ---------- pointer spotlight + tilt ---------- */
  $(".card").forEach((c) => {
    const s = document.createElement("span");
    s.className = "spot";
    s.setAttribute("aria-hidden", "true");
    c.appendChild(s);
  });

  if (finePointer && !reduce) {
    document.addEventListener("pointermove", (e) => {
      const card = e.target.closest && e.target.closest(".card");
      if (!card) return;
      const r = card.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      card.style.setProperty("--mx", px + "px");
      card.style.setProperty("--my", py + "px");
      card.style.setProperty("--ry", ((px / r.width - 0.5) * 6).toFixed(2) + "deg");
      card.style.setProperty("--rx", ((0.5 - py / r.height) * 6).toFixed(2) + "deg");
    }, { passive: true });

    // magnetic buttons (restrained)
    $(".btn, .totop").forEach((b) => {
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.2}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
      });
      b.addEventListener("pointerleave", () => (b.style.transform = ""));
    });
  }

  /* ---------- About tiles: tap / keyboard to reveal ---------- */
  const tiles = $(".tile");
  tiles.forEach((t) => {
    t.addEventListener("click", () => {
      if (finePointer) return; // hover handles it
      tiles.forEach((o) => o !== t && o.classList.remove("is-open"));
      t.classList.toggle("is-open");
    });
    t.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); t.classList.toggle("is-open"); }
    });
  });

  /* ---------- Experience timeline (tabs) ---------- */
  const tl = $(".tl")[0];
  if (tl) {
    const tabs = $("[role=tab]", tl);
    const panels = $(".tl__panel");
    const select = (i, focus) => {
      tabs.forEach((t, j) => {
        const on = j === i;
        t.setAttribute("aria-selected", on);
        t.tabIndex = on ? 0 : -1;
        panels[j].hidden = !on;
      });
      tl.style.setProperty("--sel", i);
      if (focus) tabs[i].focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => {
        select(i);
        if (!desktop()) panels[i].scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
      });
      t.addEventListener("keydown", (e) => {
        let n = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % tabs.length;
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i - 1 + tabs.length) % tabs.length;
        if (e.key === "Home") n = 0;
        if (e.key === "End") n = tabs.length - 1;
        if (n !== null) { e.preventDefault(); select(n, true); }
      });
    });
    select(0);
  }

  /* ---------- count-up ---------- */
  function countUp(el) {
    const end = parseInt(el.dataset.count, 10);
    if (reduce || isNaN(end)) return;
    const t0 = performance.now();
    (function tick(now) {
      const p = Math.min(1, (now - t0) / 1400);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }
  const counted = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { countUp(e.target); counted.unobserve(e.target); }
  }), { threshold: 0.6 });
  $(".count[data-count]").forEach((c) => counted.observe(c));

  /* ---------- reveal on enter ---------- */
  bentos.forEach((b) => Array.from(b.children).forEach((c, i) => c.style.setProperty("--i", i)));

  const reveal = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      el.classList.add("is-visible");
      if (el.classList.contains("bento")) setTimeout(() => el.classList.add("settled"), 1400);
      reveal.unobserve(el);
    });
    requestAnimationFrame(warp);
  }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" });
  [...frames, ...bentos, ...reveals].forEach((el) => reveal.observe(el));

  /* ---------- active section / now showing ---------- */
  function updateActive() {
    if (!marked.length) return;
    const mid = innerHeight * 0.5;
    let current = marked[0];
    marked.forEach((el) => { if (el.getBoundingClientRect().top <= mid) current = el; });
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
      if (reduce || !desktop()) { f.style.transform = visible ? "none" : ""; return; }
      const r = f.getBoundingClientRect();
      const d = Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / vh));
      f.style.transform = `translateY(${visible ? 0 : 40}px) rotateX(${d * -6}deg) scale(${1 - Math.abs(d) * 0.04})`;
    });
  }

  /* ---------- progress + to-top ---------- */
  function updateChrome() {
    const max = root.scrollHeight - innerHeight;
    if (progress) progress.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    if (toTop) toTop.classList.toggle("is-on", scrollY > innerHeight * 0.9);
  }
  if (toTop) toTop.addEventListener("click", () => scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }));

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { updateActive(); warp(); updateChrome(); ticking = false; });
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();
})();
