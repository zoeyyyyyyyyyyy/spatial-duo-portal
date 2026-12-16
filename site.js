(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const bar = $(".scrollbar"), nav = $(".nav");
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty("--p", max > 0 ? Math.min(1, scrollY / max) : 0);
    nav.classList.toggle("scrolled", scrollY > 8);
  };
  addEventListener("scroll", () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(onScroll);
    }
  }, { passive: true });
  onScroll();
  const fqGroups = $$(".fq").map((g) => $$("[role=tab]", g));
  function showFinding(id, animate = true) {
    const group = fqGroups.find((g) => g.some((t) => t.getAttribute("aria-controls") === id));
    if (!group) return;
    group.forEach((t) => {
      const pid = t.getAttribute("aria-controls"), on = pid === id, panel = document.getElementById(pid);
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      if (panel.hidden === on) {
        panel.hidden = !on;
        if (on && animate && !calm) {
          panel.classList.toggle("arrive", false);
          void panel.offsetWidth;
          panel.classList.toggle("arrive", true);
        }
        if (on) panel.dispatchEvent(new CustomEvent("panel:shown", { bubbles: true }));
      }
    });
  }
  fqGroups.forEach((group) => group.forEach((t, i) => {
    t.addEventListener("click", () => showFinding(t.getAttribute("aria-controls")));
    t.addEventListener("keydown", (e) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + 1, ArrowUp: i - 1 }[e.key];
      if (to == null) return;
      e.preventDefault();
      const n = group[(to + group.length) % group.length];
      showFinding(n.getAttribute("aria-controls"));
      n.focus();
    });
  }));
  document.addEventListener("animationend", (e) => {
    if (e.animationName === "tab-arrive" && e.target.matches("[role=tabpanel]")) e.target.classList.toggle("arrive", false);
  });
  const links = new Map($$(".nav nav a").map((a) => [a.getAttribute("href").slice(1), a]));
  const spy = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      links.forEach((a) => a.classList.remove("active"));
      const link = links.get(e.target.id) || links.get("why");
      link?.classList.add("active");
      const strip2 = link?.parentElement;
      if (strip2 && strip2.scrollWidth > strip2.clientWidth) strip2.scrollTo({ left: link.offsetLeft - (strip2.clientWidth - link.offsetWidth) / 2, behavior: calm ? "auto" : "smooth" });
    }
  }, { rootMargin: "-45% 0px -50% 0px" });
  links.forEach((_, id) => {
    const s = document.getElementById(id);
    if (s) spy.observe(s);
  });
  spy.observe($(".hero"));
  const strip = $("#ev-tabs"), tabs = strip ? $$("[role=tab]", strip) : [];
  const showTab = (tab, { focus = false, settle = true } = {}) => {
    if (!tab) return;
    const fresh = tab.getAttribute("aria-selected") !== "true" || !$(".tab-panel.on");
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
    });
    $$(".tab-panel").forEach((p) => {
      const on = p.dataset.panel === tab.dataset.panel;
      if (on && !p.classList.contains("on")) p.classList.add("arrive");
      p.classList.toggle("on", on);
      if (on) p.setAttribute("aria-labelledby", tab.id);
    });
    if (tab.dataset.view) $$(".tab-view").forEach((v) => {
      const on = v.dataset.view === tab.dataset.view;
      if (on && !v.classList.contains("on")) v.classList.add("arrive");
      v.classList.toggle("on", on);
    });
    if (focus) tab.focus({ preventScroll: true });
    strip.scrollTo({ left: tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2, behavior: calm ? "instant" : "smooth" });
    if (!fresh) return;
    strip.dispatchEvent(new Event("change", { bubbles: true }));
    dispatchEvent(new Event("resize"));
    if (settle && $("#evidence").getBoundingClientRect().top < -40) {
      const panel = $(".tab-panel.on");
      if (calm) panel.scrollIntoView({ behavior: "instant", block: "start" });
      else glide(panel);
    }
  };
  const tabOf = (node) => {
    const panel = node.closest?.(".tab-panel"), view = node.closest?.(".tab-view");
    if (!panel) return null;
    const mine = tabs.filter((t) => t.dataset.panel === panel.dataset.panel);
    if (view) return mine.find((t) => t.dataset.view === view.dataset.view) || mine[0];
    return mine.find((t) => t.getAttribute("aria-selected") === "true") || mine[0];
  };
  const reveal = (node) => {
    const fp = node.closest?.("[role=tabpanel][aria-labelledby]");
    if (fp?.hidden) showFinding(fp.id, false);
    showTab(tabOf(node), { settle: false });
    for (let d = node.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
  };
  window.portalReveal = reveal;
  if (strip) {
    strip.addEventListener("click", (e) => {
      const t = e.target.closest("[role=tab]");
      if (t) showTab(t);
    });
    strip.addEventListener("keydown", (e) => {
      const i = tabs.indexOf(document.activeElement), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (i < 0 || to == null) return;
      e.preventDefault();
      showTab(tabs[(to + tabs.length) % tabs.length], { focus: true });
    });
    document.addEventListener("animationend", (e) => {
      if (e.animationName === "tab-arrive") e.target.classList.remove("arrive");
    });
    showTab(tabs.find((t) => t.getAttribute("aria-selected") === "true") || tabs[0], { settle: false });
    $$(".tab-view").forEach((v, i) => v.classList.toggle("on", i === 0));
    $$(".arrive").forEach((n) => n.classList.remove("arrive"));
  }
  const log = $("#log");
  const filterTo = (q) => {
    $$("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === q)));
    log.classList.toggle("filtered", q !== "all");
    $$("[data-q]", log).forEach((el) => {
      el.hidden = q !== "all" && el.dataset.q !== q;
    });
    $$(".log-day", log).forEach((day) => {
      day.hidden = q !== "all" && !$$("[data-q]", day).some((el) => !el.hidden);
    });
  };
  const openAt = (id, smooth) => {
    const target = id && document.getElementById(id);
    if (!target) return;
    if (log.contains(target) && target.closest("[hidden]")) $('[data-filter="all"]').click();
    reveal(target);
    if (smooth && !calm) glide(target, () => hold(target));
    else {
      glideStop?.();
      target.scrollIntoView({ behavior: "instant", block: "start" });
      hold(target);
    }
  };
  let glideStop;
  const glide = (target, done) => {
    glideStop?.();
    holding?.();
    const root = document.documentElement, from = scrollY, t0 = performance.now(), pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
    const goal = () => Math.max(0, Math.min(root.scrollHeight - innerHeight, typeof target === "number" ? target : target.getBoundingClientRect().top + scrollY - pad - (parseFloat(getComputedStyle(target).scrollMarginTop) || 0)));
    const dur = Math.min(1100, Math.max(520, 380 + Math.abs(goal() - from) * 0.14));
    const types = ["wheel", "touchstart", "keydown", "pointerdown"];
    let frame;
    const stop = () => {
      cancelAnimationFrame(frame);
      types.forEach((type) => removeEventListener(type, stop));
      root.style.scrollBehavior = "";
      glideStop = null;
    };
    const step = (now) => {
      const u = Math.min(1, (now - t0) / dur), e = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
      scrollTo(0, from + (goal() - from) * e);
      if (u < 1) frame = requestAnimationFrame(step);
      else {
        stop();
        done?.();
      }
    };
    root.style.scrollBehavior = "auto";
    types.forEach((type) => addEventListener(type, stop, { passive: true }));
    glideStop = stop;
    frame = requestAnimationFrame(step);
  };
  let holding;
  const hold = (target) => {
    holding?.();
    let checks = 0;
    const timer = setInterval(() => {
      if (++checks < 2) return;
      target.scrollIntoView({ behavior: "instant", block: "start" });
      if (checks > 20) stop();
    }, 250);
    const types = ["wheel", "touchstart", "keydown", "pointerdown"];
    const stop = () => {
      clearInterval(timer);
      types.forEach((type) => removeEventListener(type, stop));
      holding = null;
    };
    types.forEach((type) => addEventListener(type, stop, { passive: true }));
    holding = stop;
  };
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.dataset.play !== void 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const id = decodeURIComponent(a.getAttribute("href").slice(1));
    if (!document.getElementById(id)) return;
    e.preventDefault();
    go(id);
  });
  const here = () => history.replaceState({ ...history.state, y: Math.round(scrollY) }, "");
  const go = (id) => {
    if (location.hash !== "#" + id) {
      here();
      history.pushState(null, "", "#" + id);
    }
    openAt(id, true);
  };
  const openHash = () => openAt(decodeURIComponent(location.hash.slice(1)), true);
  let stepped = false;
  addEventListener("popstate", (e) => {
    stepped = true;
    setTimeout(() => {
      stepped = false;
    });
    const y = e.state?.y;
    if (y == null) openHash();
    else if (calm) scrollTo(0, y);
    else glide(y);
  });
  addEventListener("hashchange", () => {
    if (!stepped) openHash();
  });
  history.scrollRestoration = "manual";
  const spot = "portal-y" + location.pathname;
  addEventListener("pagehide", () => {
    try {
      sessionStorage.setItem(spot, Math.round(scrollY));
    } catch {
    }
  });
  if (location.hash) openAt(decodeURIComponent(location.hash.slice(1)), false);
  else if (performance.getEntriesByType("navigation")[0]?.type !== "navigate") {
    try {
      scrollTo({ top: Number(sessionStorage.getItem(spot)) || 0, behavior: "instant" });
    } catch {
    }
  }
  window.portalGo = go;
  window.portalGlide = (target) => calm ? target.scrollIntoView({ block: "start" }) : glide(target);
  $$("[data-filter]").forEach((b) => b.addEventListener("click", () => filterTo(b.dataset.filter)));
  const toggle = $("#toggle-all");
  toggle?.addEventListener("click", () => {
    const all = $$(".exp", log).filter((d) => !d.hidden);
    const open = all.some((d) => !d.open);
    all.forEach((d) => {
      d.open = open;
    });
    toggle.textContent = open ? "Close all" : "Open all";
  });
})();
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const rig = $("#rig");
  if (rig) Promise.all(["results.json", "mount-bench.json?v=20261216results3"].map(
    (file, i) => fetch("ll2-assets/" + file).then((r) => r.ok ? r.json() : Promise.reject()).catch((error) => {
      if (!i) throw error;
      return [];
    })
  )).then(([rows, audit]) => {
    const data = {};
    for (const r of rows) {
      const angle2 = r.mm > 3e3 ? 30 : 60, mm2 = r.mm % 3e3;
      const yaw = audit.find((a) => a.angle === angle2 && a.spacing_mm === mm2)?.estimated_yaw_deg;
      data[angle2 + "/" + mm2] = { angle: angle2, mm: mm2, yaw, gain: r.gain, err: r.audit?.after, speed: (r.speed[0] + r.speed[1]) / 2 };
    }
    const angles = [30, 60], spacings = [75, 90, 110, 130, 170];
    let angle = 60, mm = 75;
    rig.innerHTML = `
      <div class="rig-controls">
        <span class="rig-label" id="rig-angle">Target angle</span><div class="seg" data-k="angle" role="group" aria-labelledby="rig-angle">${angles.map((a) => `<button type="button" data-v="${a}">${a}°</button>`).join("")}</div>
        <span class="rig-label" id="rig-spacing">Spacing (mm)</span><div class="seg" data-k="mm" role="group" aria-labelledby="rig-spacing">${spacings.map((s) => `<button type="button" data-v="${s}">${s}</button>`).join("")}</div>
      </div>
      <svg viewBox="0 0 400 190" role="img" aria-label="The two phones seen from above">
        <defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#9a9aa0"/></marker></defs>
        <line x1="14" y1="150" x2="14" y2="40" stroke="#9a9aa0" stroke-width="1.5" marker-end="url(#ah)"/>
        <text x="6" y="170" font-size="11" fill="#6b6b70">walking this way</text>
        ${["zoe", "lisa"].map((who, i) => `
        <g class="phone" data-who="${who}">
          <path class="cone" d="M0 0 L-46 -96 A104 104 0 0 1 46 -96 Z" style="fill:var(${i ? "--lisa" : "--zoe"});stroke:var(${i ? "--lisa" : "--zoe"})" fill-opacity=".12" stroke-opacity=".5" stroke-dasharray="3 4"/>
          <rect x="-22" y="-11" width="44" height="44" rx="10" fill="transparent"/>
          <rect class="phone-body" x="-8" y="-4" width="16" height="26" rx="4" fill="#0b0b0c"/>
          <text font-size="12" font-weight="500" text-anchor="${i ? "start" : "end"}" x="${i ? 18 : -18}" y="16" fill="#0b0b0c">${i ? "Phone B" : "Phone A"}</text>
        </g>`).join("")}
        <text class="rig-estimate" x="220" y="51" font-size="21" font-weight="500" text-anchor="middle" fill="var(--ink)"></text>
        <text class="rig-estimate-label" x="220" y="68" font-size="11" text-anchor="middle" fill="var(--muted)"></text>
        <g class="dim"><line y1="150" y2="150" stroke="#0b0b0c"/><text y="168" font-size="12" text-anchor="middle" fill="#0b0b0c"></text></g>
      </svg>
      <dl class="rig-read" aria-live="polite" aria-atomic="true">
        <div><dt>Extra cells</dt><dd data-r="gain"></dd></div>
        <div><dt>Scan gap</dt><dd data-r="err"></dd></div>
        <div><dt>Walking speed</dt><dd data-r="speed"></dd></div>
      </dl>
      <p class="rig-note">Drag a phone to change spacing or drag its beam to change the angle. Each setting shows one walk. Misalignment can inflate coverage.</p>`;
    const set = (k, v) => {
      if (k === "angle") {
        angle = v;
        if (!data[angle + "/" + mm]) mm = spacings.find((s) => data[angle + "/" + s]);
      } else mm = v;
      render();
    };
    $$(".seg", rig).forEach((seg) => seg.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b && !b.disabled) set(seg.dataset.k, Number(b.dataset.v));
    }));
    function render() {
      const d = data[angle + "/" + mm];
      $$(".seg[data-k=angle] button", rig).forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.v) === angle));
      $$(".seg[data-k=mm] button", rig).forEach((b) => {
        b.disabled = !data[angle + "/" + b.dataset.v];
        b.setAttribute("aria-pressed", Number(b.dataset.v) === mm);
      });
      const half = mm * 0.55, cx = 220, spread = d.yaw ?? angle;
      const label = d.yaw == null ? "Target angle" : "Estimated angle";
      $(".rig-estimate", rig).textContent = spread + "°";
      $(".rig-estimate-label", rig).textContent = label;
      $("svg", rig).setAttribute("aria-label", `Phone A and Phone B from above. ${angle}° target, ${mm} mm spacing. ${label} ${spread}°.`);
      $$(".phone", rig).forEach((g, i) => {
        const x = cx + (i ? half : -half), rot = (i ? 1 : -1) * spread / 2;
        g.style.transform = `translate(${x}px, 112px) rotate(${rot}deg)`;
        g.querySelector("text").style.transform = `rotate(${-rot}deg)`;
      });
      const dim = $(".dim", rig);
      dim.querySelector("line").setAttribute("x1", cx - half);
      dim.querySelector("line").setAttribute("x2", cx + half);
      const t = dim.querySelector("text");
      t.setAttribute("x", cx);
      t.textContent = mm + " mm apart";
      const put = (k, v, na) => {
        const dd = $(`[data-r=${k}]`, rig);
        dd.textContent = v ?? "Not measured";
        dd.classList.toggle("na", v == null);
      };
      put("gain", "+" + d.gain + "%");
      put("err", Number.isFinite(d.err) ? d.err + " cm" : null);
      put("speed", d.speed.toFixed(2) + " m/s");
    }
    const plot = $("svg", rig);
    let drag;
    const horizontal = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(plot.getScreenCTM().inverse()).x;
    plot.onpointerdown = (e) => {
      const g = e.target.closest(".phone");
      if (drag || !g || e.button !== 0) return;
      drag = { id: e.pointerId, g, angle, mm, fan: e.target.matches(".cone"), x: horizontal(e), side: g.dataset.who === "zoe" ? -1 : 1 };
      plot.setPointerCapture(e.pointerId);
      g.classList.add("dragging");
    };
    plot.onpointermove = (e) => {
      if (drag?.id !== e.pointerId) return;
      const dx = (horizontal(e) - drag.x) * drag.side;
      if (drag.fan) {
        const a = drag.angle === 30 ? dx > 11 ? 60 : 30 : dx < -11 ? 30 : 60;
        if (a !== angle) {
          angle = a;
          const valid = spacings.filter((s) => data[a + "/" + s]);
          mm = valid.reduce((best, s) => Math.abs(s - drag.mm) < Math.abs(best - drag.mm) ? s : best);
          render();
        }
      } else {
        const val = drag.mm + dx / 0.55;
        const closest = spacings.filter((s) => data[angle + "/" + s]).reduce((best, s) => Math.abs(s - val) < Math.abs(best - val) ? s : best);
        if (closest !== mm) set("mm", closest);
      }
    };
    plot.onlostpointercapture = () => {
      drag?.g.classList.remove("dragging");
      drag = null;
    };
    render();
  }).catch(() => {
  });
})();
(() => {
  const fig = document.querySelector(".rig-loop");
  if (!fig) return;
  const pick = (name) => {
    fig.querySelectorAll("button[data-loop]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.loop === name)));
    fig.querySelectorAll("img[data-loop]").forEach((img) => {
      img.hidden = img.dataset.loop !== name;
    });
  };
  fig.querySelectorAll("button[data-loop]").forEach((b) => b.addEventListener("click", () => pick(b.dataset.loop)));
})();
(() => {
  const stage = document.querySelector(".stage.peers");
  const seg = stage?.querySelector(".peers-tools .seg");
  if (!seg) return;
  seg.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-row]");
    if (!b) return;
    stage.dataset.row = b.dataset.row;
    seg.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  });
})();
(() => {
  const list = document.querySelector(".data-steps");
  if (!list) return;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const items = [...list.children];
  let at = 0, timer = 0, held = false;
  const show = (n) => {
    at = n;
    items.forEach((li, k) => li.classList.toggle("on", k === n));
  };
  items.forEach((li, k) => {
    li.tabIndex = 0;
    const pick = () => {
      held = true;
      clearInterval(timer);
      show(k);
    };
    ["mouseenter", "focus", "click"].forEach((ev) => li.addEventListener(ev, pick));
  });
  show(0);
  if (calm) return;
  list.classList.add("wait");
  new IntersectionObserver(([e]) => {
    clearInterval(timer);
    if (!e.isIntersecting) return;
    list.classList.replace("wait", "go");
    if (!held) timer = setInterval(() => show((at + 1) % items.length), 3600);
  }, { threshold: 0.4 }).observe(list);
})();
(() => {
  if (!matchMedia("(hover: none)").matches) return;
  const cards = ".fact, .lineup li, .reuse dl > div, .stop";
  document.addEventListener("click", (e) => {
    if (e.target.closest("a")) return;
    const card = e.target.closest(cards);
    document.querySelectorAll(".open").forEach((c) => {
      if (c !== card && c.matches(cards)) c.classList.toggle("open", false);
    });
    if (card) card.classList.toggle("open");
  });
})();
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NUMS = ".fact b, .score-now, .stop-num";
  const countUp = (el) => {
    const nodes = [];
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n; n = walk.nextNode(); ) if (/\d/.test(n.textContent)) nodes.push([n, n.textContent]);
    if (!nodes.length) return;
    const shape = (m, u) => {
      const dec = (m.split(".")[1] || "").length, v = parseFloat(m.replace(/,/g, "")) * u;
      return m.includes(",") ? v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) : v.toFixed(dec);
    };
    const t0 = performance.now(), D = 900;
    const step = (now) => {
      const u = Math.min(1, (now - t0) / D), e = 1 - (1 - u) ** 3;
      nodes.forEach(([n, t]) => {
        n.textContent = u < 1 ? t.replace(/\d[\d,]*(\.\d+)?/g, (m) => shape(m, e)) : t;
      });
      if (u < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  document.querySelectorAll("[data-reveal]").forEach((block) => {
    [...block.children].forEach((c, i) => c.style.setProperty("--i", i));
    if (calm) return;
    block.classList.add("wait");
    new IntersectionObserver(([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      block.classList.replace("wait", "go");
      block.querySelectorAll(NUMS).forEach(countUp);
      setTimeout(() => block.classList.replace("go", "done"), 900 + block.children.length * 220);
    }, { threshold: 0.25 }).observe(block);
  });
})();
