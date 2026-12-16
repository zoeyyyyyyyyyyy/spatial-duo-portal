const pair = document.querySelector("#rq3 .again-pair");
if (pair && !pair.querySelector(".return-photo")) {
  let position2 = function() {
    if (current === -1) return;
    for (const { frame, glass, points, width } of views) {
      const w = frame.clientWidth, h = frame.clientHeight;
      if (!w || !h) continue;
      const [x, y] = points[current], k = w / width;
      const size = Math.min(w * 0.62, 128), zoom = size / 55;
      const fit = (n, max) => Math.min(max - size - 4, Math.max(4, n - size / 2));
      const left = fit(x * k, w), top = fit(y * k, h);
      const ox = Math.max(size - width * zoom, Math.min(0, size / 2 - x * zoom));
      glass.style.width = size + "px";
      glass.style.left = left + "px";
      glass.style.top = top + "px";
      glass.style.backgroundSize = width * zoom + "px auto";
      glass.style.backgroundPosition = ox + "px " + (size / 2 - y * zoom) + "px";
    }
  }, show2 = function(index) {
    if (index === current) return;
    current = index;
    position2();
    pair.classList.toggle("inspecting", current !== -1);
    status.textContent = current === -1 ? "" : marks[current][0] + " in both views.";
  };
  var position = position2, show = show2;
  const marks = [
    ["Signs above the elevator", [132, 93], [108, 60]],
    ["Left edge of the doorway", [98, 127], [71, 89]],
    ["Post near the door", [67, 236], [34, 196]],
    ["Bottom of the door frame", [101, 231], [67, 194]],
    ["Corner of the next elevator", [282, 97], [249, 83]]
  ];
  const status = document.createElement("span");
  status.className = "vh";
  status.setAttribute("role", "status");
  pair.append(status);
  let current = -1, pinned = -1;
  const views = [...pair.querySelectorAll("img")].map((img, index) => {
    const frame = document.createElement("div");
    frame.className = "return-photo";
    const glass = document.createElement("span");
    glass.className = "return-glass";
    glass.setAttribute("aria-hidden", "true");
    glass.style.backgroundImage = 'url("' + img.src + '")';
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "return-zoom";
    trigger.setAttribute("aria-label", (index ? "Right" : "Left") + " photograph. Use arrow keys to compare details. Escape closes the magnifiers.");
    img.replaceWith(frame);
    frame.append(img, glass, trigger);
    const width = Number(img.getAttribute("width"));
    const points = marks.map((m) => m[index + 1]);
    const nearest = (event) => {
      const r = frame.getBoundingClientRect(), k = r.width / width;
      let best = -1, radius = Math.max(24, 26 * k);
      points.forEach(([x, y], i) => {
        const d = Math.hypot(event.clientX - r.left - x * k, event.clientY - r.top - y * k);
        if (d < radius) {
          best = i;
          radius = d;
        }
      });
      return best;
    };
    trigger.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const id = nearest(e);
      trigger.classList.toggle("near", id >= 0);
      show2(id === -1 ? pinned : id);
    });
    trigger.addEventListener("pointerleave", () => show2(pinned));
    trigger.addEventListener("click", (e) => {
      const id = e.detail ? nearest(e) : Math.max(current, 0);
      pinned = pinned === id ? -1 : id;
      show2(pinned);
    });
    trigger.addEventListener("keydown", (e) => {
      const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (dir) {
        e.preventDefault();
        pinned = current < 0 ? dir > 0 ? 0 : marks.length - 1 : (current + dir + marks.length) % marks.length;
        show2(pinned);
      }
    });
    return { frame, glass, points, width };
  });
  pair.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      pinned = -1;
      show2(-1);
    }
  });
  pair.addEventListener("focusout", (e) => {
    if (!pair.contains(e.relatedTarget)) {
      pinned = -1;
      show2(-1);
    }
  });
  new ResizeObserver(position2).observe(pair);
}
