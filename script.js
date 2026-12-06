(() => {
  const $ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const desktop = () => innerWidth > 900;

  const frames = $(".home .frame");
  const bentos = $(".bento");
  const reveals = $(".group, .tl-wrap, .proj-index");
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
        else if (el.matches(".link-card, .rcpt")) text = "Open";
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

  /* ---------- About tiles: auto-reveal on scroll, hover / tap to toggle ---------- */
  const tiles = $(".tile");
  const toggleTile = (t) => {
    const showing = t.classList.contains("is-open") || (finePointer && t.matches(":hover") && !t.classList.contains("is-closed"));
    if (showing) { t.classList.remove("is-open"); t.classList.add("is-closed"); }
    else { t.classList.remove("is-closed"); t.classList.add("is-open"); }
  };
  tiles.forEach((t) => {
    t.addEventListener("click", () => toggleTile(t));
    t.addEventListener("mouseleave", () => t.classList.remove("is-closed"));
    t.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleTile(t); }
    });
  });
  const tileObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const t = e.target;
      tileObs.unobserve(t);
      setTimeout(() => { if (!t.classList.contains("is-closed")) t.classList.add("is-open"); }, 350 + Array.from(t.parentElement.children).filter((c) => c.classList.contains("tile")).indexOf(t) * 450);
    });
  }, { threshold: 0.7 });
  tiles.forEach((t) => tileObs.observe(t));

  /* ---------- Experience timeline: scroll-driven + tabs ---------- */
  let stepFromScroll = () => {};
  const tl = $(".tl")[0];
  if (tl) {
    const wrap = $(".tl-wrap")[0];
    const stick = $(".tl-stick")[0];
    const tabs = $("[role=tab]", tl);
    const panels = $(".tl__panel");
    let current = 0;
    let lockUntil = 0;

    const select = (i, focus) => {
      current = i;
      tabs.forEach((t, k) => {
        const on = k === i;
        t.setAttribute("aria-selected", on);
        t.tabIndex = on ? 0 : -1;
        panels[k].hidden = !on;
      });
      tl.style.setProperty("--sel", i);
      if (focus) tabs[i].focus({ preventScroll: true });
    };

    const isSticky = () => stick && getComputedStyle(stick).position === "sticky";
    const geometry = () => {
      const r = wrap.getBoundingClientRect();
      const top = parseFloat(getComputedStyle(stick).top) || 0;
      return { r, top, range: r.height - stick.offsetHeight };
    };

    stepFromScroll = () => {
      if (!isSticky() || performance.now() < lockUntil) return;
      const { r, top, range } = geometry();
      if (range <= 0) return;
      const p = Math.min(1, Math.max(0, (top - r.top) / range));
      const i = Math.min(tabs.length - 1, Math.floor(p * tabs.length));
      if (i !== current) select(i);
    };

    const goToStep = (i, focus) => {
      select(i, focus);
      if (!isSticky()) return;
      const { r, top, range } = geometry();
      lockUntil = performance.now() + 900;
      scrollTo({ top: scrollY + r.top - top + ((i + 0.5) / tabs.length) * range, behavior: reduce ? "auto" : "smooth" });
    };

    tabs.forEach((t, i) => {
      t.addEventListener("click", () => goToStep(i));
      t.addEventListener("keydown", (e) => {
        let n = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % tabs.length;
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i - 1 + tabs.length) % tabs.length;
        if (e.key === "Home") n = 0;
        if (e.key === "End") n = tabs.length - 1;
        if (n !== null) { e.preventDefault(); goToStep(n, true); }
      });
    });
    select(0);
  }

  /* ---------- case studies: open automatically when reached ---------- */
  const csObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      csObs.unobserve(e.target);
      e.target.open = true;
    });
  }, { rootMargin: "0px 0px -14% 0px", threshold: 0.9 });
  $(".c-cs").forEach((d) => csObs.observe(d));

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

  /* ---------- project receipts carousel ---------- */
  const rc = document.getElementById("rcTrack");
  if (rc) {
    const items = Array.from(rc.children);
    const count = document.getElementById("rcCount");
    const step = () => (items[1] ? items[1].offsetLeft - items[0].offsetLeft : rc.clientWidth * 0.8);
    const update = () => {
      const i = Math.min(items.length - 1, Math.max(0, Math.round(rc.scrollLeft / step())));
      if (count) count.textContent = String(i + 1).padStart(2, "0") + " / " + String(items.length).padStart(2, "0");
    };
    rc.addEventListener("scroll", update, { passive: true });
    let pending = null, pendingT = 0;
    const by = (d) => {
      const cur = pending !== null ? pending : Math.round(rc.scrollLeft / step());
      pending = Math.min(items.length - 1, Math.max(0, cur + d));
      clearTimeout(pendingT); pendingT = setTimeout(() => { pending = null; }, 700);
      rc.scrollTo({ left: pending * step(), behavior: reduce ? "auto" : "smooth" });
    };
    const prev = document.getElementById("rcPrev"), next = document.getElementById("rcNext");
    if (prev) prev.addEventListener("click", () => by(-1));
    if (next) next.addEventListener("click", () => by(1));
    // mouse drag
    let down = false, moved = false, suppress = false, sx = 0, sl = 0;
    rc.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" || e.button !== 0) return; down = true; moved = false; sx = e.clientX; sl = rc.scrollLeft; });
    addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 6) { moved = true; rc.classList.add("is-drag"); }
      if (moved) rc.scrollLeft = sl - dx;
    });
    const end = () => {
      if (!down) return;
      down = false;
      if (moved) {
        suppress = true; setTimeout(() => { suppress = false; }, 80);
        rc.classList.remove("is-drag");
        const i = Math.round(rc.scrollLeft / step());
        rc.scrollTo({ left: i * step(), behavior: reduce ? "auto" : "smooth" });
      }
    };
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
    rc.addEventListener("dragstart", (e) => e.preventDefault());
    rc.addEventListener("click", (e) => { if (suppress) { e.preventDefault(); e.stopPropagation(); } }, true);
    update();
  }

  /* ---------- content slowly fades away as it leaves the top ---------- */
  const fadeEls = $(".editorial .card, .editorial .group");
  function fadeOut() {
    const zone = innerHeight * 0.42, top = 64;
    fadeEls.forEach((el) => {
      const b = el.getBoundingClientRect().bottom;
      const o = b >= top + zone ? 1 : Math.round(Math.max(0, (b - top) / zone) * 100) / 100;
      if (el._o === o) return;
      el._o = o;
      el.style.filter = o < 1 ? "opacity(" + o + ")" : "";
      el.style.scale = o < 1 && !reduce ? String(0.95 + 0.05 * o) : "";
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
    requestAnimationFrame(() => { updateActive(); warp(); updateChrome(); stepFromScroll(); fadeOut(); ticking = false; });
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();
})();
