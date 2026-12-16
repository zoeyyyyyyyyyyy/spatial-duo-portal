(() => {
  document.querySelectorAll(".film").forEach((film) => {
    const stages = [...film.querySelectorAll(".stage")].map((stage) => {
      const video = stage.querySelector("video"), button = stage.querySelector(".film-play");
      if (!video || !button) return null;
      const rest = () => {
        video.controls = false;
        button.hidden = false;
      };
      const start = () => {
        button.hidden = true;
        video.controls = true;
        video.play().catch(rest);
      };
      const stop = () => {
        if (video.controls) {
          video.pause();
          video.load();
        }
        rest();
      };
      rest();
      button.addEventListener("click", start);
      video.addEventListener("click", () => {
        if (!video.controls) start();
      });
      video.addEventListener("ended", () => {
        video.load();
        rest();
      });
      return { stage, stop };
    }).filter(Boolean);
    const picks = film.querySelectorAll("button[data-film]");
    picks.forEach((pick) => pick.addEventListener("click", () => {
      picks.forEach((p) => p.setAttribute("aria-pressed", String(p === pick)));
      stages.forEach((s) => {
        const on = s.stage.dataset.film === pick.dataset.film;
        if (!on) s.stop();
        s.stage.hidden = !on;
      });
    }));
    film.closest("details")?.addEventListener("toggle", (e) => {
      if (!e.currentTarget.open) stages.forEach((s) => s.stop());
    });
  });
})();
