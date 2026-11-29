/* ROTEM-Kurve als SVG zeichnen (schematisch, wiederverwendbar).
   Parameter (Sekunden bzw. mm): CT, CFT, MCF, ML (% Abfall), lysisStart, lysisDur, tmax
   Optionen: zones (Zonen einfärben), labels (Parameter beschriften), onZoneClick(zone) */
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const smooth = (f) => f * f * (3 - 2 * f);

  function amp(t, p) {
    if (t < p.CT) return 0;
    const k = p.MCF > 20 ? -Math.log(1 - 20 / p.MCF) / p.CFT : 2 / p.CFT;
    let a = p.MCF * (1 - Math.exp(-k * (t - p.CT)));
    if (p.ML) {
      const ts = p.lysisStart ?? p.CT + p.CFT * 5;
      if (t > ts) a *= 1 - (p.ML / 100) * smooth(Math.min(1, (t - ts) / (p.lysisDur || 900)));
    }
    return a;
  }

  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function render(target, p, opt = {}) {
    const W = opt.width || 640, H = opt.height || 240, padL = 8, padR = 8, padT = 22, padB = 22;
    const tmax = p.tmax || 3600, maxMM = opt.maxMM || 75;
    const x = (t) => padL + (t / tmax) * (W - padL - padR);
    const cy = padT + (H - padT - padB) / 2;
    const s = (H - padT - padB) / 2 / maxMM;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": opt.title || "ROTEM-Kurve" });
    const css = (v) => `var(${v})`;

    const ts = p.lysisStart ?? p.CT + p.CFT * 5;
    const zones = [
      { id: "ct", from: 0, to: p.CT, label: "CT" },
      { id: "cft", from: p.CT, to: p.CT + p.CFT, label: "CFT" },
      { id: "mcf", from: p.CT + p.CFT, to: p.ML ? ts : tmax, label: "MCF" },
    ];
    if (p.ML) zones.push({ id: "ml", from: ts, to: tmax, label: "ML" });

    if (opt.zones) {
      zones.forEach((z) => {
        const r = el("rect", { x: x(z.from), y: padT - 14, width: Math.max(2, x(z.to) - x(z.from)), height: H - padT - padB + 28,
          fill: css("--zone-" + z.id), class: "zone-rect", "data-zone": z.id }, svg);
        if (opt.onZoneClick) r.addEventListener("click", () => opt.onZoneClick(z.id, r));
        if (opt.zoneLabels !== false && x(z.to) - x(z.from) >= 70) {
          const tx = el("text", { x: (x(z.from) + x(z.to)) / 2, y: padT - 4, "text-anchor": "middle",
            "font-size": 12, "font-family": "system-ui, sans-serif", fill: css("--muted"), "pointer-events": "none" }, svg);
          tx.textContent = opt.zoneNames ? opt.zoneNames[z.id] : z.label;
        }
      });
    }

    // Mittellinie
    el("line", { x1: padL, x2: W - padR, y1: cy, y2: cy, stroke: css("--rule"), "stroke-width": 1, "pointer-events": "none" }, svg);

    // Kurve (oben und gespiegelt unten, wie am ROTEM-Bildschirm)
    const N = 300, up = [], lo = [];
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * tmax, a = amp(t, p) * s;
      up.push(`${x(t).toFixed(1)},${(cy - a).toFixed(1)}`);
      lo.push(`${x(t).toFixed(1)},${(cy + a).toFixed(1)}`);
    }
    el("path", { d: "M" + up.join(" L") + " L" + lo.reverse().join(" L") + " Z",
      fill: css("--curve-fill"), stroke: css("--curve"), "stroke-width": 1.6, "pointer-events": "none" }, svg);

    // Zeitachse in Minuten
    if (opt.axis !== false) {
    const step = tmax > 2400 ? 600 : 300;
    for (let t = 0; t <= tmax; t += step) {
      const tx = el("text", { x: x(t), y: H - 6, "text-anchor": t === 0 ? "start" : "middle", "font-size": 11,
        "font-family": "system-ui, sans-serif", fill: css("--muted"), "pointer-events": "none" }, svg);
      tx.textContent = t / 60 + " min";
    }
    }

    if (opt.labels) {
      const mark = (t, txt) => {
        el("line", { x1: x(t), x2: x(t), y1: padT, y2: H - padB, stroke: css("--muted"), "stroke-dasharray": "3 3", "pointer-events": "none" }, svg);
      };
      mark(p.CT); mark(p.CT + p.CFT);
    }

    target.innerHTML = "";
    target.appendChild(svg);
    return svg;
  }


  /* Befund-Panel: mehrere Kanäle nebeneinander mit Werten.
     channels: [{name, CT, CFT, MCF, ML?, lysisStart?, lysisDur?, A10?, LI?, show:[..]}] */
  function panel(target, channels, opt = {}) {
    target.innerHTML = "";
    const grid = document.createElement("div");
    grid.className = "pair";
    channels.forEach((c) => {
      const box = document.createElement("div");
      const t = document.createElement("div"); t.className = "t"; t.textContent = c.name; box.appendChild(t);
      const cv = document.createElement("div"); box.appendChild(cv);
      const p = Object.assign({ tmax: opt.tmax || 2400 }, c);
      if (p.noClot) { p.MCF = 0.5; p.CT = p.tmax; p.CFT = 100; }
      p.CFT = Math.min(p.CFT || 200, 4000);
      p.CT = Math.min(p.CT || 60, p.tmax - 10);
      render(cv, p, { height: 110, maxMM: 75, axis: false });
      const v = document.createElement("div"); v.className = "v";
      const parts = [];
      if (c.noClot) parts.push("keine Gerinnselbildung");
      else {
        if (c.CT != null) parts.push("CT " + c.CT + " s");
        if (c.A10 != null) parts.push("A10 " + c.A10 + " mm");
        if (c.MCF != null) parts.push("MCF " + c.MCF + " mm");
        if (c.MLshow != null) parts.push("ML " + c.MLshow + " %");
      }
      v.textContent = parts.join(" · ");
      box.appendChild(v);
      grid.appendChild(box);
    });
    target.appendChild(grid);
  }

  window.ROTEMCurve = { render, amp, panel };
})();
