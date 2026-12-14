export function startCompanion() {
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  let current = 0;
  let detach;

  function stop() {
    current++;
    detach?.();
    detach = undefined;
  }

  async function sync() {
    stop();
    if (!motion.matches) return;
    const version = current;

    // Ignore stale imports if the motion preference changes during loading.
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

  motion.addEventListener("change", sync);
  sync();
  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      motion.removeEventListener("change", sync);
      stop();
    });
  }
}
