export function startCompanion() {
  const desktop = window.matchMedia(
    "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
  );
  let current = 0;
  let detach;

  function stop() {
    current++;
    detach?.();
    detach = undefined;
  }

  async function sync() {
    stop();
    if (!desktop.matches) return;
    const version = current;

    // Avoid loading Three.js on narrow screens and discard stale imports on resize.
    try {
      const { mount } = await import("./motion.js");
      if (current !== version) return;
      const stage = document.createElement("div");
      stage.className = "companion-stage";
      stage.setAttribute("aria-hidden", "true");
      const dispose = mount(stage);
      if (!dispose) return;
      document.body.append(stage);
      detach = dispose;
    } catch (error) {
      console.warn("Could not load the site companion", error);
    }
  }

  desktop.addEventListener("change", sync);
  sync();
  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      desktop.removeEventListener("change", sync);
      stop();
    });
  }
}
