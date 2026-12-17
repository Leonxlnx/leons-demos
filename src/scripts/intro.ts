/*
 * The hero and about scene (components/home/Intro.astro).
 *
 * With motion allowed and a hero that fits the screen, html.scene pins the hero and the about
 * section as one stage (an inline script at the top of the intro sets the class before it is
 * first laid out, so the page never jumps; this module confirms it). Scrolling, the name and
 * the intro rise away and the about text comes in with the photographs and the model tiles.
 * Through the rest of the run they keep drifting up a little, so nothing stands frozen before
 * the page moves on. Everything is set from the progress, so scrolling back plays it
 * backwards. Progress is eased toward the scroll position by time, so the stage moves with the
 * same weight at any frame rate; the loop stops once it arrives.
 * Transforms and opacity only.
 */

const intro = document.querySelector<HTMLElement>("[data-intro]");
if (intro) init(intro);

function init(intro: HTMLElement) {
  const root = document.documentElement;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const hero = intro.querySelector<HTMLElement>(".hero")!;
  const about = intro.querySelector<HTMLElement>("[data-about]")!;
  const heroTop = hero.querySelector<HTMLElement>(".hero-top")!;
  const reveals = Array.from(about.querySelectorAll<HTMLElement>("[data-reveal]"));
  const copy = about.querySelector<HTMLElement>(".about-copy")!;
  // The photographs and the tiles. The right photograph comes a beat after the left. Once the
  // page is idle after its entrance they wait at a trace of opacity (below one level of grey)
  // rather than at none, so the browser paints them then instead of in the middle of the scroll.
  let floor = 0;
  const extras = [
    ...Array.from(about.querySelectorAll<HTMLElement>(".slot")).map((el) => ({ el, lag: 0 })),
    ...Array.from(about.querySelectorAll<HTMLElement>(".panel")).map((el) => ({
      el,
      lag: el.classList.contains("panel-r") ? 0.04 : 0,
    })),
  ];

  const vh = () => innerHeight;
  const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
  const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
  const ease = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);

  // The timeline, in scene progress. The phases overlap, so no frame is left half empty.
  const HERE = 0.16; // the about text comes in
  const LANDED = 0.7; // the about section is in place

  const scene = {
    on: false,
    p: 0, // eased progress, 0 = hero, 1 = about
    target: 0,
    visible: true,
    here: false,
    // Where the intro starts on the page and how far it scrolls, read only on measure.
    top: 0,
    run: 0,
  };

  /** Reads the stage's place with the scene transform cleared. */
  function measure() {
    heroTop.style.transform = "";
    scene.top = intro.getBoundingClientRect().top + scrollY;
    scene.run = intro.offsetHeight - vh();
  }

  function render() {
    const p = scene.p;
    const H = vh();
    const a = easeOut(seg(p, 0, 0.34));
    // After landing, the about section keeps drifting up through the rest of the run.
    const hold = seg(p, LANDED, 1) * H * 0.04;

    heroTop.style.transform = `translate3d(0, ${(-a * H * 0.28).toFixed(2)}px, 0)`;
    const heroOpacity = clamp(1 - seg(p, 0, 0.24) * 1.15);
    heroTop.style.opacity = String(heroOpacity);
    heroTop.style.visibility = heroOpacity < 0.01 ? "hidden" : "";

    // The about text rises in; the photographs and tiles arrive with it.
    const c = easeOut(seg(p, HERE, 0.42));
    copy.style.opacity = c.toFixed(3);
    copy.style.transform = `translate3d(0, ${((1 - c) * 24 - hold).toFixed(2)}px, 0)`;
    for (const { el, lag } of extras) {
      const s = ease(seg(p, 0.22 + lag, LANDED + lag));
      el.style.opacity = Math.max(s, floor).toFixed(3);
      el.style.translate = `0 ${((1 - s) * 28 - hold).toFixed(2)}px`;
    }

    // Classes change only when their state does.
    const here = p > HERE;
    if (here !== scene.here) {
      scene.here = here;
      about.classList.toggle("is-here", here);
      if (here) for (const el of reveals) el.classList.add("is-in");
    }
  }

  let raf = 0;
  let last = 0;
  function frame(now: number) {
    raf = 0;
    // The time since the last frame (one frame's worth on the first), capped so a stall does
    // not jump the stage.
    const dt = last ? Math.min(64, now - last) : 16.7;
    last = now;
    scene.p += (scene.target - scene.p) * (1 - Math.exp(-dt / 60));
    if (Math.abs(scene.target - scene.p) < 0.0004) scene.p = scene.target;
    render();
    if (scene.visible && scene.p !== scene.target) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  const wake = () => {
    if (scene.on && !raf && scene.visible) raf = requestAnimationFrame(frame);
  };

  /** Scroll position to progress, from the measured place: no layout read per scroll. */
  function readScroll() {
    scene.target = scene.run > 0 ? clamp((scrollY - scene.top) / scene.run) : 0;
  }

  // The stacked hero (phones, narrow tablets, portrait screens) never pins; same query as the CSS.
  const stacked = matchMedia("(max-width: 860px), (max-aspect-ratio: 4/5)");
  /** The scene runs only with motion allowed and when the hero fits the screen as it is. */
  function decide() {
    const fits = hero.offsetHeight <= vh() + 4 && !stacked.matches;
    const on = !reducedMotion && fits;
    root.classList.toggle("scene", on);
    about.toggleAttribute("data-hold", on);
    if (on !== scene.on) {
      scene.on = on;
      if (!on) {
        heroTop.style.transform = "";
        heroTop.style.opacity = "";
        heroTop.style.visibility = "";
        for (const el of [copy, ...extras.map((x) => x.el)]) {
          el.style.opacity = "";
          el.style.transform = "";
          el.style.translate = "";
        }
        about.classList.remove("is-here");
        // The about text was waiting for the scene; without it, it is simply shown.
        for (const el of reveals) el.classList.add("is-in");
        scene.here = false;
        scene.p = scene.target = 0;
      }
    }
    if (on) {
      measure();
      readScroll();
      scene.p = scene.target;
      render();
      wake();
    }
  }

  if (reducedMotion) return;
  decide();
  // The first layout can still move as the font arrives.
  document.fonts?.ready.then(decide);
  addEventListener(
    "scroll",
    () => {
      if (!scene.on || !scene.visible) return;
      readScroll();
      wake();
    },
    { passive: true },
  );
  let resizeTimer = 0;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(decide, 120);
  });
  setTimeout(() => {
    const prime = () => {
      floor = 0.002;
      if (scene.on) render();
    };
    if ("requestIdleCallback" in window) requestIdleCallback(prime, { timeout: 2000 });
    else prime();
  }, 2500);
  new IntersectionObserver(([e]) => {
    scene.visible = e.isIntersecting;
    if (!scene.visible) last = 0;
    if (scene.visible && scene.on) {
      readScroll();
      wake();
    }
  }).observe(intro);
  // Tabbing back into the hero's links while the scene has moved on scrolls back to it; tabbing
  // into the about text before the scene reaches it scrolls on to it, so focus never sits on
  // something unseen.
  heroTop.addEventListener("focusin", () => {
    if (scene.on && scene.p > 0.1) scrollTo({ top: scene.top, behavior: "instant" });
  });
  about.addEventListener("focusin", () => {
    if (scene.on && scene.p < LANDED) scrollTo({ top: scene.top + scene.run, behavior: "instant" });
  });
}
