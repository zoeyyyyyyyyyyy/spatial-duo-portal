/* System map: who takes part in the last-mile map, what flows between them, and the loop that
   turns one delivery into guidance for the next.

   One portrait drawing (1040 x 1380) serves three outputs: this page, the plotter poster and the deck.
   Everything is drawn from DATA below, so edit words and links there.

   On the page: tap a part to see what it gives and gets; filter by flow; play the loop. */
(() => {
  const host = document.getElementById('sysmap');
  if (!host) return;
  const NS = 'http://www.w3.org/2000/svg';
  const W = 1040, H = 1380, CX = 520, CY = 650, R = 255;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

  /* ------------------------------------------------------------------ data */
  // status: ok = tested in our field work, warn = partly works, na = not built or not tested yet
  const STEPS = [
    { id: 'walk', n: 1, a: 150, title: 'Walk and record', status: ['ok', 'Tested on 10 walks'],
      what: 'A courier walks from the curb to the door, as they already do. A phone or our wearable two-view rig records camera, depth and motion on the way.',
      research: 'Two phones on one mount, eight angle and spacing settings, ten field recordings in LL2.',
      links: [['RQ 01 · sensor setup', '#progress'], ['Hardware prototype', '#sensor-rig']] },
    { id: 'clean', n: 2, a: 210, title: 'Clean on the phone', status: ['warn', 'Partly'],
      what: 'The phone tracks its own motion and turns depth into walls, openings and free space. Faces, badges and address labels are blurred before anything leaves the device.',
      research: 'Motion tracking and the local shape work in field replays. On-device blurring is proposed and not yet verified.',
      links: [['Algorithm', '#algorithm'], ['Storage and privacy', '#storage-privacy']] },
    { id: 'merge', n: 3, a: 270, title: 'Merge into the map', status: ['warn', 'Partly'],
      what: 'The walk is placed on the floor plan, or on earlier walks through the same building. New entrances, doors and corridors are added; parts that changed are marked.',
      research: 'Placing a walk on the floor plan works for the phone the matcher was built on and only partly for the second phone. One earlier walk let us recognize the place on 6 of 7 return walks.',
      links: [['Algorithm', '#algorithm'], ['RQ 03 · repeat visits', '#progress']] },
    { id: 'serve', n: 4, a: 330, title: 'Serve to apps', status: ['na', 'Not built'],
      what: 'A delivery app sends an address and unit number. The map answers with the entrance to use, the door and the route. Apps pay per delivery, the way they pay for street maps today.',
      research: 'Not built. This is the business model we are proposing, not something we have tested.',
      links: [] },
    { id: 'guide', n: 5, a: 30, title: 'Guide the next courier', status: ['warn', 'Partly'],
      what: 'Inside the courier’s own delivery app: which entrance, then each turn to the door. When the map is unsure, it says nothing rather than guess.',
      research: 'On the November 29 walk the system picked the south entrance 1.2–2.7 s after the courier crossed it. Guidance at the first indoor junction is still open.',
      links: [['RQ 02 · first visit', '#progress']] },
    { id: 'door', n: 6, a: 90, title: 'Right door, confirmed', status: ['na', 'Not tested'],
      what: 'The order reaches the right door. The drop-off photo or the customer confirms it, and that walk confirms or corrects the map. The next walk starts the loop again.',
      research: 'Not tested yet. Next: give a courier a destination and score correct, false and early cues.',
      links: [['Next tests', '#progress']] },
  ];

  const ACTORS = {
    buildings: { x: 160, y: 104, glyph: 'building', name: 'Buildings', sub: 'Property managers, front desks',
      role: 'Grants access',
      gives: ['Floor plans and entrance rules', 'Permission to record common areas', 'Entry for couriers: door codes, front desk'],
      gets: ['Fewer lost couriers in the lobby', 'Fewer misdelivered parcels', 'An up-to-date map of their own building'],
      ask: 'Who owns a scan of their building, and can they take it down?' },
    public: { x: 520, y: 104, glyph: 'map', name: 'Public map data', sub: 'Open street and city data',
      role: 'Starting layer',
      gives: ['Street network to the curb', 'Building footprints and address points', 'Existing floor plans, where published'],
      gets: ['Corrections where entrances are wrong, if licences allow'],
      ask: 'Which sources can be licensed for commercial use?' },
    others: { x: 880, y: 104, glyph: 'others', name: 'Other map users', sub: 'Responders, wheelchair users, robots',
      role: 'Later customers',
      gives: ['Licence fees'],
      gets: ['Door-level routes: the unit, not the street', 'Step-free and elevator routes', 'A map delivery robots can read'],
      ask: 'Which of them would pay first?' },
    couriers: { x: 86, y: 594, glyph: 'courier', name: 'Couriers', sub: 'On any delivery app',
      role: 'Contributes and uses',
      gives: ['Walks they already make, recorded on the way', 'A pause button: nothing is kept from private spaces'],
      gets: ['The right entrance and door on a first visit', 'Fewer unpaid minutes at the door'],
      ask: 'Will couriers accept recording if it pays back in time saved?' },
    platforms: { x: 954, y: 520, glyph: 'phone', name: 'Delivery apps', sub: 'DoorDash, Uber Eats,|Amazon Flex',
      role: 'Pays and distributes',
      gives: ['Address and unit for each order', 'A fee per delivery', 'Their courier app, where our cues appear'],
      gets: ['Door-level location and route', 'Fewer failed and late deliveries', 'Fewer support tickets'],
      ask: 'Will competing apps share one map, the way they all use the same street maps?' },
    merchants: { x: 214, y: 1064, glyph: 'store', name: 'Restaurants, stores', sub: 'Pickup in malls, food halls',
      role: 'Contributes',
      gives: ['Pickup walks: couriers map their buildings too'],
      gets: ['Couriers find the pickup counter faster'],
      ask: 'Do food halls and malls want their pickup points on the map?' },
    customers: { x: 520, y: 1064, glyph: 'door', name: 'Customers, residents', sub: 'The person at the door',
      role: 'Receives',
      gives: ['Delivery notes and unit number', 'Confirmation, and consent for a drop-off photo', 'The order and the delivery fee'],
      gets: ['Food and parcels at the right door, on time'],
      ask: 'What do residents accept being recorded near their door?' },
  };

  // flow types: data in, guidance out (ours, blue), money, access and permission
  const FLOWS = {
    data: 'Data in', guide: 'Guidance out', money: 'Money', access: 'Access and permission',
  };
  // from, to, type, label lines, path, label x, y, anchor
  const EDGES = [
    ['couriers', 'walk', 'data', ['Walks they', 'already make'], 'M118 704 C138 740 150 772 174 777', 58, 806, 'start'],
    ['merchants', 'walk', 'data', ['Pickup walks'], 'M226 1012 C230 930 270 870 286 812', 236, 900, 'start'],
    ['buildings', 'couriers', 'access', ['Entry, door codes'], 'M104 214 C70 320 66 450 78 548', 24, 330, 'start'],
    ['buildings', 'clean', 'access', ['Permission to record', 'common areas'], 'M186 214 C212 310 252 410 276 486', 232, 392, 'end'],
    ['buildings', 'merge', 'data', ['Floor plans,', 'entrance rules'], 'M236 150 C320 170 372 280 404 366', 324, 240, 'end'],
    ['public', 'merge', 'data', ['Streets, footprints,', 'addresses'], 'M520 214 L520 360', 532, 282, 'start'],
    ['serve', 'others', 'guide', ['Licensed map access'], 'M712 490 C740 380 810 300 852 216', 764, 346, 'end'],
    ['others', 'serve', 'money', ['Licence fees'], 'M902 216 C880 320 820 420 772 488', 846, 400, 'start'],
    ['platforms', 'serve', 'data', ['Address and unit'], 'M926 506 L868 506', 872, 432, 'start'],
    ['platforms', 'serve', 'money', ['Fee per delivery'], 'M926 522 L868 522', 872, 450, 'start'],
    ['serve', 'platforms', 'guide', ['Entrance, door, route'], 'M866 538 L924 538', 872, 468, 'start'],
    ['guide', 'platforms', 'guide', ['Cues inside the', 'courier’s app'], 'M866 778 C910 778 948 720 950 652', 858, 836, 'end'],
    ['platforms', 'couriers', 'money', ['Orders and pay; our cues reach couriers through their app'],
      'M1000 646 C1036 800 1030 1210 920 1246 L120 1246 C10 1210 6 820 42 714', 520, 1270, 'middle'],
    ['door', 'customers', 'guide', ['Order at', 'the right door'], 'M506 936 L506 1006', 494, 964, 'end'],
    ['customers', 'door', 'data', ['Notes, confirmation,', 'photo consent'], 'M534 1006 L534 936', 546, 964, 'start'],
    ['customers', 'platforms', 'money', ['Order and delivery fee'], 'M596 1060 C760 1060 990 1000 976 652', 742, 1078, 'start'],
  ];

  /* ------------------------------------------------------------------ geometry helpers */
  const rad = d => d * Math.PI / 180;
  const at = a => [CX + R * Math.cos(rad(a)), CY + R * Math.sin(rad(a))];
  const PW = 240, PH = 60;
  const stepPos = Object.fromEntries(STEPS.map(s => [s.id, at(s.a)]));

  // tiny isometric projection for the glyphs
  const iso = (ox, oy, s) => (x, y, z = 0) => [ox + (x - y) * 0.866 * s, oy + ((x + y) * 0.5 - z) * s];
  const pts = (P, list) => list.map(p => P(...p).map(v => v.toFixed(1)).join(',')).join(' ');
  const poly = (P, list, cls) => `<polygon class="${cls}" points="${pts(P, list)}"/>`;
  const line = (P, a, b, cls) => { const [x1, y1] = P(...a), [x2, y2] = P(...b); return `<line class="${cls}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`; };
  function isoBox(P, x0, y0, z0, x1, y1, z1, cls) {
    return poly(P, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], cls) +
      poly(P, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], cls) +
      poly(P, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], cls);
  }

  const GLYPH = {
    building(x, y) {
      const P = iso(x, y + 16, 11);
      let s = isoBox(P, 0, 0, 0, 3, 3, 5.4, 'g-face');
      for (let z = 1.35; z < 5.3; z += 1.35) s += line(P, [3, 0, z], [3, 3, z], 'g-thin') + line(P, [0, 3, z], [3, 3, z], 'g-thin');
      for (let t = 1; t < 3; t++) s += line(P, [3, t, 0], [3, t, 5.4], 'g-thin') + line(P, [t, 3, 0], [t, 3, 5.4], 'g-thin');
      s += poly(P, [[1.1, 3, 0], [1.9, 3, 0], [1.9, 3, 1.1], [1.1, 3, 1.1]], 'g-door');
      return s;
    },
    map(x, y) {
      const P = iso(x, y + 10, 10);
      const panels = [[0, 0, 1.6, 4.6], [1.6, 0, 3.2, 4.6], [3.2, 0, 4.8, 4.6]];
      let s = '';
      panels.forEach(([a, b, c, d], i) => { s += poly(P, [[a - 2.4, b - 2.3, i % 2 ? 0.35 : 0], [c - 2.4, b - 2.3, i % 2 ? 0 : 0.35], [c - 2.4, d - 2.3, i % 2 ? 0 : 0.35], [a - 2.4, d - 2.3, i % 2 ? 0.35 : 0]], 'g-face'); });
      s += `<path class="g-thin" d="M${P(-2.1, 1.6)[0]} ${P(-2.1, 1.6)[1]} L${P(-0.4, 0.2)[0]} ${P(-0.4, 0.2)[1]} L${P(1.2, 0.9)[0]} ${P(1.2, 0.9)[1]} L${P(2.1, -1.8)[0]} ${P(2.1, -1.8)[1]}"/>`;
      const [px, py] = P(0.3, -0.4, 0.3);
      s += `<path class="g-line" d="M${px} ${py} c-7 -9 -7 -18 0 -20 c7 2 7 11 0 20z"/><circle class="g-line" cx="${px}" cy="${py - 13}" r="3"/>`;
      return s;
    },
    others(x, y) {
      let s = '';
      // responder: cross in a circle
      s += `<circle class="g-face" cx="${x - 46}" cy="${y + 26}" r="16"/><path class="g-line" d="M${x - 46} ${y + 17}v18M${x - 55} ${y + 26}h18"/>`;
      // wheelchair user
      s += `<circle class="g-face" cx="${x - 2}" cy="${y + 34}" r="11"/><circle class="g-fill" cx="${x + 2}" cy="${y + 4}" r="4.5"/>` +
           `<path class="g-line" d="M${x + 1} ${y + 11} v12 h10 l4 12"/>`;
      // delivery robot
      s += `<rect class="g-face" x="${x + 30}" y="${y + 14}" width="30" height="22" rx="5"/><circle class="g-line" cx="${x + 36}" cy="${y + 40}" r="3.5"/><circle class="g-line" cx="${x + 54}" cy="${y + 40}" r="3.5"/>` +
           `<path class="g-line" d="M${x + 45} ${y + 14} v-7"/><circle class="g-fill" cx="${x + 45}" cy="${y + 6}" r="2"/>`;
      return s;
    },
    courier(x, y) {
      return `<rect class="g-face" x="${x - 26}" y="${y - 2}" width="20" height="22" rx="3"/>` +
        `<rect class="g-fill" x="${x - 9}" y="${y - 10}" width="18" height="40" rx="9"/><circle class="g-fill" cx="${x}" cy="${y - 20}" r="8"/>` +
        `<rect class="g-blue" x="${x + 12}" y="${y - 2}" width="9" height="15" rx="2"/>`;
    },
    phone(x, y) {
      let s = `<rect class="g-face" x="${x - 20}" y="${y - 30}" width="40" height="66" rx="8"/><path class="g-thin" d="M${x - 6} ${y - 24} h12"/>`;
      [[-11, -14], [2, -14], [-11, -1], [2, -1]].forEach(([dx, dy]) => { s += `<rect class="g-line" x="${x + dx}" y="${y + dy}" width="9" height="9" rx="2"/>`; });
      return s + `<path class="g-blueline" d="M${x - 8} ${y + 26} v-8 h14 v-6"/>`;
    },
    store(x, y) {
      let s = `<rect class="g-face" x="${x - 34}" y="${y - 6}" width="68" height="40"/>`;
      s += `<path class="g-face" d="M${x - 38} ${y - 6} l6 -14 h64 l6 14 z"/>`;
      for (let i = -24; i <= 24; i += 12) s += `<path class="g-thin" d="M${x + i} ${y - 20} v14"/>`;
      s += `<rect class="g-line" x="${x - 26}" y="${y + 4}" width="22" height="16" rx="2"/><rect class="g-line" x="${x + 6}" y="${y + 4}" width="18" height="30"/>`;
      return s;
    },
    door(x, y) {
      return `<rect class="g-face" x="${x - 34}" y="${y - 28}" width="34" height="62"/><circle class="g-fill" cx="${x - 8}" cy="${y + 4}" r="2.5"/>` +
        `<rect class="g-blueline" x="${x - 30}" y="${y + 20}" width="12" height="11" rx="1.5"/>` +
        `<rect class="g-fill" x="${x + 10}" y="${y - 6}" width="16" height="40" rx="8"/><circle class="g-fill" cx="${x + 18}" cy="${y - 16}" r="7.5"/>`;
    },
  };

  function centerMap() {
    const P = iso(CX, CY - 86, 13);
    let s = '';
    for (const z of [-1.4, -0.7]) s += poly(P, [[-4, -3, z], [4, -3, z], [4, 3, z], [-4, 3, z]], 'm-plate-back');
    s += poly(P, [[-4, -3, 0], [4, -3, 0], [4, 3, 0], [-4, 3, 0]], 'm-plate');
    s += line(P, [-4, -0.5], [4, -0.5], 'm-wall') + line(P, [-4, 0.7], [4, 0.7], 'm-wall');
    for (const x of [-1.5, 1.5]) s += line(P, [x, -3], [x, -0.5], 'm-wall');
    for (const x of [-2.2, 1.0]) s += line(P, [x, 0.7], [x, 3], 'm-wall');
    for (const x of [-3.2, -0.6, 2.4]) s += line(P, [x, -0.5], [x + 0.8, -0.5], 'm-door');
    for (const x of [-1.6, 2.0]) s += line(P, [x, 0.7], [x + 0.8, 0.7], 'm-door');
    s += `<polyline class="m-route" points="${pts(P, [[-3.2, 3], [-3.2, 0.1], [2.4, 0.1], [2.4, -0.4]])}"/>`;
    const [dx, dy] = P(2.4, -0.7);
    s += `<circle class="m-dot" cx="${dx}" cy="${dy}" r="5"/>`;
    return s;
  }

  /* ------------------------------------------------------------------ drawing */
  const marker = (id, cls, size = 11) => `<marker id="${id}" viewBox="0 0 10 10" refX="8.5" refY="5" markerUnits="userSpaceOnUse" markerWidth="${size}" markerHeight="${size}" orient="auto-start-reverse"><path class="${cls}" d="M1.5 1.5 L8.5 5 L1.5 8.5"/></marker>`;

  const inPill = (p, id, m = 6) => { const [x, y] = stepPos[id]; return Math.abs(p[0] - x) < PW / 2 + m && Math.abs(p[1] - y) < PH / 2 + m; };
  function ringArcs() {
    // each arc runs step to step behind the pills; the arrow sits in the middle of the part you can see
    let s = '';
    STEPS.forEach((st, i) => {
      const nx = STEPS[(i + 1) % STEPS.length];
      let a0 = st.a, a1 = nx.a; if (a1 < a0) a1 += 360;
      const p0 = at(a0), p1 = at(a1);
      let v0 = a0, v1 = a1;
      while (v0 < a1 && inPill(at(v0), st.id)) v0 += 0.5;
      while (v1 > a0 && inPill(at(v1), nx.id)) v1 -= 0.5;
      const m = (v0 + v1) / 2, [mx, my] = at(m);
      const tx = -Math.sin(rad(m)), ty = Math.cos(rad(m)), nx2 = -ty, ny2 = tx, k = 9;
      const chev = `M${(mx - tx * k + nx2 * k * .8).toFixed(1)} ${(my - ty * k + ny2 * k * .8).toFixed(1)} L${(mx + tx * k * .4).toFixed(1)} ${(my + ty * k * .4).toFixed(1)} L${(mx - tx * k - nx2 * k * .8).toFixed(1)} ${(my - ty * k - ny2 * k * .8).toFixed(1)}`;
      s += `<g class="arc" data-from="${st.id}" data-to="${nx.id}"><path class="ring" d="M${p0[0].toFixed(1)} ${p0[1].toFixed(1)} A${R} ${R} 0 0 1 ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}"/><path class="chev" d="${chev}"/></g>`;
    });
    return s;
  }

  function stepPill(st) {
    const [x, y] = stepPos[st.id];
    const [tone, label] = st.status;
    return `<g class="node step" data-id="${st.id}" tabindex="0" role="button" aria-label="Step ${st.n}: ${esc(st.title)}. ${esc(label)}">
      <rect class="pill" x="${x - PW / 2}" y="${y - PH / 2}" width="${PW}" height="${PH}" rx="${PH / 2}"/>
      <circle class="num" cx="${x - PW / 2 + 30}" cy="${y}" r="17"/><text class="num-t" x="${x - PW / 2 + 30}" y="${y + 6}">${st.n}</text>
      <text class="step-t" x="${x - PW / 2 + 56}" y="${y - 3}">${esc(st.title)}</text>
      <circle class="st st-${tone}" cx="${x - PW / 2 + 61}" cy="${y + 15}" r="4"/><text class="step-s" x="${x - PW / 2 + 71}" y="${y + 19}">${esc(label)}</text>
    </g>`;
  }

  function actor(id) {
    const a = ACTORS[id];
    const subs = a.sub.split('|');
    const ny = a.y + (id === 'others' ? 78 : 76);
    return `<g class="node actor" data-id="${id}" tabindex="0" role="button" aria-label="${esc(a.name)}: ${esc(a.role)}">
      <rect class="hit" x="${a.x - 92}" y="${a.y - 44}" width="184" height="${ny - a.y + 34 + subs.length * 17}" rx="16"/>
      <g class="glyph">${GLYPH[a.glyph](a.x, a.y)}</g>
      <text class="actor-t" x="${a.x}" y="${ny}">${esc(a.name)}</text>
      ${subs.map((t, i) => `<text class="actor-s" x="${a.x}" y="${ny + 20 + i * 17}">${esc(t)}</text>`).join('')}
    </g>`;
  }

  function edge(e, i) {
    const [from, to, type, label, d, lx, ly, anchor] = e;
    return `<g class="edge t-${type}" data-i="${i}" data-from="${from}" data-to="${to}" data-type="${type}">
      <path class="e-hit" d="${d}"/><path class="e-line" d="${d}" marker-end="url(#mk-${type})"/>
      <text class="e-t" x="${lx}" y="${ly}" text-anchor="${anchor}">${label.map((t, k) => `<tspan x="${lx}" dy="${k ? 16 : 0}">${esc(t)}</tspan>`).join('')}</text>
    </g>`;
  }

  function legend() {
    const y = 1326;
    const items = [['loop', 'Our loop'], ['data', FLOWS.data], ['guide', FLOWS.guide], ['money', FLOWS.money], ['access', FLOWS.access]];
    let x = 70, s = '';
    for (const [k, t] of items) {
      s += `<g class="lg t-${k}"><path class="${k === 'loop' ? 'ring' : 'e-line'}" d="M${x} ${y} h34"/><text class="lg-t" x="${x + 44}" y="${y + 5}">${t}</text></g>`;
      x += 44 + t.length * 7.6 + 34;
    }
    let sx = 70;
    const st = [['ok', 'Tested in our field work'], ['warn', 'Partly works'], ['na', 'Not built or not tested yet']];
    for (const [k, t] of st) {
      s += `<circle class="st st-${k}" cx="${sx + 6}" cy="${y + 31}" r="4.5"/><text class="lg-t" x="${sx + 18}" y="${y + 36}">${t}</text>`;
      sx += 30 + t.length * 7.4 + 24;
    }
    return s;
  }

  const svg = `<svg class="sm-svg" viewBox="0 0 ${W} ${H}" role="group" aria-label="System map of the last-mile map: who takes part, what flows between them, and the six-step loop">
    <defs>${marker('mk-ring', 'mk-ring', 16)}${marker('mk-data', 'mk-data')}${marker('mk-guide', 'mk-guide')}${marker('mk-money', 'mk-money')}${marker('mk-access', 'mk-access')}</defs>
    <g class="arcs">${ringArcs()}</g>
    <g class="center" aria-hidden="true">${centerMap()}
      <text class="c-t" x="${CX}" y="${CY + 8}">Shared last-mile map</text>
      ${['Which entrance to use', 'Doors and unit numbers', 'Corridors, stairs, elevators', 'Access notes, last confirmed']
        .map((t, i) => `<text class="c-s" x="${CX}" y="${CY + 34 + i * 20}">${t}</text>`).join('')}
    </g>
    <g class="edges">${EDGES.map(edge).join('')}</g>
    <g class="nodes">${STEPS.map(stepPill).join('')}${Object.keys(ACTORS).map(actor).join('')}</g>
    <g class="legend" aria-hidden="true">${legend()}</g>
  </svg>`;

  /* ------------------------------------------------------------------ page chrome */
  host.innerHTML = `
    <div class="sm-tools">
      <div class="seg" role="group" aria-label="Show flows">
        <button type="button" data-flow="all" aria-pressed="true">All flows</button>
        ${Object.entries(FLOWS).map(([k, t]) => `<button type="button" data-flow="${k}" aria-pressed="false"><i class="sw sw-${k}"></i>${t}</button>`).join('')}
      </div>
      <button type="button" class="ghost sm-play" aria-pressed="false"><span class="ico" aria-hidden="true">▶</span> <span class="lbl">Play the loop</span></button>
    </div>
    <div class="sm-grid">
      <div class="sm-canvas">${svg}</div>
      <aside class="sm-panel" aria-live="polite"></aside>
    </div>`;

  const root = host.querySelector('.sm-svg');
  const panel = host.querySelector('.sm-panel');
  const nodes = [...root.querySelectorAll('.node')];
  const edges = [...root.querySelectorAll('.edge')];
  const arcs = [...root.querySelectorAll('.arc')];
  const stepIds = STEPS.map(s => s.id);

  /* ------------------------------------------------------------------ panel */
  const chipFor = ([tone, label]) => `<span class="chip ${tone === 'ok' ? 'ok' : tone === 'warn' ? 'warn' : 'na'}">${esc(label)}</span>`;
  const flowsOf = id => EDGES.filter(e => e[0] === id || e[1] === id);
  const nameOf = id => ACTORS[id]?.name || ('Step ' + STEPS.find(s => s.id === id).n + ' · ' + STEPS.find(s => s.id === id).title);
  const flowList = id => {
    const rows = flowsOf(id).map(([f, t, type, label]) => {
      const out = f === id;
      return `<li class="t-${type}"><i class="sw sw-${type}"></i><span>${out ? 'To' : 'From'} <b>${esc(nameOf(out ? t : f))}</b>: ${esc(label.join(' '))}</span></li>`;
    });
    return rows.length ? `<h5>Connections</h5><ul class="sm-flows">${rows.join('')}</ul>` : '';
  };

  function overview() {
    panel.innerHTML = `
      <span class="kicker">How to read it</span>
      <h4>Every delivery feeds the next.</h4>
      <p>The blue ring is our loop: a courier’s walk is cleaned, merged into one shared map, served to delivery apps and turned into guidance for the next courier. Each confirmed drop-off feeds the map again.</p>
      <p>Around the ring are the people and organisations it depends on. Lines show what each one gives and gets.</p>
      <p class="sm-why"><b>Why it grows.</b> More deliveries through a building make its map fresher. A fresher map is worth more to delivery apps, which put it in front of more couriers, whose walks keep it fresh.</p>
      <p class="sm-hint">Tap any part of the map, or play the loop.</p>`;
  }

  function showStep(st) {
    panel.innerHTML = `
      <span class="kicker">Step ${st.n} of 6</span>
      <h4>${esc(st.title)}</h4>
      <p>${esc(st.what)}</p>
      <div class="sm-status">${chipFor(st.status)}<p>${esc(st.research)}</p></div>
      ${st.links.length ? `<p class="sm-links">${st.links.map(([t, h]) => `<a href="${h}">${esc(t)} →</a>`).join('')}</p>` : ''}
      ${flowList(st.id)}`;
  }

  function showActor(id) {
    const a = ACTORS[id];
    panel.innerHTML = `
      <span class="kicker">${esc(a.role)}</span>
      <h4>${esc(a.name)}</h4>
      <div class="sm-gg">
        <div><h5>Gives</h5><ul>${a.gives.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
        <div><h5>Gets</h5><ul>${a.gets.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
      </div>
      <p class="sm-ask"><b>Open question.</b> ${esc(a.ask)}</p>
      ${flowList(id)}`;
  }

  /* ------------------------------------------------------------------ state */
  let current = null, flow = 'all', timer = null;

  function apply() {
    root.classList.toggle('focus', !!current);
    nodes.forEach(n => n.classList.toggle('on', n.dataset.id === current));
    const touched = new Set([current]);
    edges.forEach(e => {
      const hit = current && (e.dataset.from === current || e.dataset.to === current);
      e.classList.toggle('on', !!hit);
      if (hit) { touched.add(e.dataset.from); touched.add(e.dataset.to); }
    });
    nodes.forEach(n => n.classList.toggle('near', !!current && touched.has(n.dataset.id) && n.dataset.id !== current));
    const si = stepIds.indexOf(current);
    arcs.forEach(a => a.classList.toggle('on', si >= 0 && (a.dataset.to === current || a.dataset.from === current)));
    root.dataset.flow = flow;
    nodes.forEach(n => n.setAttribute('aria-pressed', n.dataset.id === current ? 'true' : 'false'));
    if (!current) overview();
    else if (ACTORS[current]) showActor(current);
    else showStep(STEPS[si]);
  }

  function select(id) { current = current === id ? null : id; apply(); }
  function stopPlay() {
    if (!timer) return;
    clearInterval(timer); timer = null;
    const b = host.querySelector('.sm-play');
    b.setAttribute('aria-pressed', 'false'); b.querySelector('.ico').textContent = '▶'; b.querySelector('.lbl').textContent = 'Play the loop';
  }

  nodes.forEach(n => {
    n.addEventListener('click', () => { stopPlay(); select(n.dataset.id); });
    n.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); stopPlay(); select(n.dataset.id); } });
  });
  edges.forEach(e => e.addEventListener('click', () => { stopPlay(); current = e.dataset.from === current ? e.dataset.to : e.dataset.from; apply(); }));
  root.addEventListener('click', ev => { if (ev.target === root) { stopPlay(); current = null; apply(); } });

  host.querySelectorAll('[data-flow]').forEach(b => b.addEventListener('click', () => {
    flow = b.dataset.flow;
    host.querySelectorAll('[data-flow]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    apply();
  }));

  host.querySelector('.sm-play').addEventListener('click', ev => {
    const b = ev.currentTarget;
    if (timer) { stopPlay(); return; }
    b.setAttribute('aria-pressed', 'true'); b.querySelector('.ico').textContent = '❚❚'; b.querySelector('.lbl').textContent = 'Pause';
    let i = Math.max(0, stepIds.indexOf(current));
    if (stepIds.indexOf(current) >= 0) i = (i + 1) % 6;
    current = stepIds[i]; apply();
    timer = setInterval(() => {
      i += 1;
      if (i >= stepIds.length) { stopPlay(); current = null; apply(); return; }
      current = stepIds[i]; apply();
    }, calm ? 5200 : 3800);
  });

  apply();
  window.SystemMap = { DATA: { STEPS, ACTORS, EDGES, FLOWS }, svg: () => root.outerHTML };
})();
