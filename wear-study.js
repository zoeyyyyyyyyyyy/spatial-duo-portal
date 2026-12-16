import { wakeSlider } from "./bencho.js?v=20261216results3";
const host = document.getElementById("wear-study");
if (host) {
  let update = function() {
    const top = +slider.value;
    const value = (top / 100).toFixed(2) + " m";
    find(".wear-demo output").textContent = value;
    slider.setAttribute("aria-valuetext", value);
    box.setAttribute("transform", "translate(72 " + height(top) + ")");
    let message, clearance;
    for (const row of rows) {
      const y = +row.dataset.height;
      const at = (distance) => y + (100 - y) * distance / 300;
      const margin = at(60) - top;
      const clear = margin > 0 || at(20) < top - 40;
      row.dataset.clear = String(clear);
      row.querySelector(".sight").textContent = clear ? "Clear" : "Blocked";
      if (active !== row) continue;
      find(".wear-eye").setAttribute("transform", "translate(47 " + height(y) + ")");
      ray.setAttribute("d", "M47 " + height(y) + "L422 110");
      ray.classList.toggle("blocked", !clear);
      const gap = Math.round(margin * 10) / 10;
      const msg = clear ? "The sightline clears the parcel by " + gap + " cm." : gap === 0 ? "The sightline touches the parcel." : "The parcel blocks the line of sight to the handle.";
      message = msg;
      clearance = gap;
      svg.setAttribute("aria-label", row.firstElementChild.textContent + " mount, parcel top at " + value + ". " + msg);
    }
    if (active === rows[0] && rows.filter((r) => r.dataset.clear === "true").length === 1) {
      message = "Only the head mount has a clear view (" + clearance + " cm to spare).";
    }
    find(".wear-count").textContent = message;
    wake();
  }, select = function(row) {
    active = row;
    const key = row.dataset.key;
    rows.forEach((el) => el.setAttribute("aria-pressed", String(row === el)));
    host.dataset.mount = key;
    find(".wear-drawing svg").setAttribute("aria-label", labels[key]);
    update();
  };
  const find = (s) => host.querySelector(s), rows = [...host.querySelectorAll(".wear-option")];
  const slider = find("#parcel-height"), wake = wakeSlider(slider);
  const svg = find(".wear-demo svg"), box = find(".wear-box"), ray = find(".wear-ray");
  let active = rows[0], drag;
  const height = (y) => 235 - 1.25 * y;
  const labels = {
    head: "Two phones at head height",
    neck: "Two phones on a neck mount, facing outward",
    chest: "Two phones on a chest strap, facing outward"
  };
  rows.forEach((row, index) => {
    row.onclick = () => select(row);
    row.onkeydown = (e) => {
      const delta = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
      if (!delta) return;
      e.preventDefault();
      const next = rows[(index + delta + rows.length) % rows.length];
      next.focus();
      select(next);
    };
  });
  slider.oninput = update;
  box.onpointerdown = (e) => {
    drag = { y: e.clientY, top: +slider.value };
    box.setPointerCapture(e.pointerId);
  };
  box.onpointermove = (e) => {
    if (!drag) return;
    slider.value = Math.round(drag.top + (drag.y - e.clientY) / (svg.getScreenCTM().d * 1.25));
    update();
  };
  box.onlostpointercapture = () => drag = null;
  const dock = document.getElementById("ask-bar");
  if (dock) {
    let avoidSlider = function() {
      const top = slider.getBoundingClientRect().top;
      const near = top < innerHeight && options.getBoundingClientRect().bottom > innerHeight - 78;
      dock.classList.toggle("over-parcel", near);
      const lift = near ? Math.ceil(innerHeight - top + 20) : 0;
      dock.style.setProperty("--parcel-gap", lift + "px");
    };
    const options = find(".wear-options"), demo = find(".wear-demo");
    new ResizeObserver(avoidSlider).observe(demo);
    window.addEventListener("scroll", avoidSlider, { passive: true });
    window.addEventListener("resize", avoidSlider);
    avoidSlider();
  }
  select(active);
}
