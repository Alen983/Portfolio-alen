(() => {
  const frames = Array.from(document.querySelectorAll(".home .frame"));
  const bentos = Array.from(document.querySelectorAll(".bento"));
  const groups = Array.from(document.querySelectorAll(".group"));
  const marked = Array.from(document.querySelectorAll("[data-section]"));
  const indexLinks = Array.from(document.querySelectorAll(".index a"));
  const label = document.getElementById("currentSection");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const desktop = () => window.innerWidth > 900;

  // Stagger index for bento cards
  bentos.forEach((b) => Array.from(b.children).forEach((c, i) => c.style.setProperty("--i", i)));

  // Reveal on enter
  const reveal = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) e.target.classList.add("is-visible");
      });
      requestAnimationFrame(warp);
    },
    { threshold: 0.12 }
  );
  [...frames, ...bentos, ...groups].forEach((el) => reveal.observe(el));

  // Active section for the index
  function updateActive() {
    const mid = window.innerHeight * 0.5;
    let current = marked[0];
    marked.forEach((el) => {
      if (el.getBoundingClientRect().top <= mid) current = el;
    });
    indexLinks.forEach((a) => a.classList.toggle("is-active", a.dataset.target === current.dataset.section));

    const home = document.getElementById("home");
    if (label && home && home.getBoundingClientRect().bottom > mid) {
      const f = frames.filter((fr) => fr.getBoundingClientRect().top <= mid).pop() || frames[0];
      if (label.textContent !== f.dataset.label) label.textContent = f.dataset.label;
    }
  }

  // Gentle curved-column warp on the home carousel
  function warp() {
    const vh = window.innerHeight;
    frames.forEach((f) => {
      const visible = f.classList.contains("is-visible");
      if (reduce || !desktop()) {
        f.style.transform = visible ? "none" : "";
        return;
      }
      const r = f.getBoundingClientRect();
      const d = Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / vh));
      f.style.transform =
        `translateY(${visible ? 0 : 40}px) rotateX(${d * -6}deg) scale(${1 - Math.abs(d) * 0.04})`;
    });
  }

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      updateActive();
      warp();
      ticking = false;
    });
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();
})();
