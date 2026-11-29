/* Wiederverwendbares Quiz: Multiple Choice und Kurven-Klickaufgaben.
   Daten in <script type="application/json" id="quiz-data">:
   [{ "q": "...", "options": ["..",".."], "answer": 1, "why": "...", "src": "..." },
    { "type": "zone", "q": "...", "curve": {CT..}, "answer": "ml", "why": "...", "src": "..." }] */
(function () {
  function init() {
    const dataEl = document.getElementById("quiz-data");
    const root = document.getElementById("quiz");
    if (!dataEl || !root) return;
    const items = JSON.parse(dataEl.textContent);
    let done = 0, right = 0;
    const scoreEl = document.createElement("div");
    scoreEl.className = "score";

    const finish = (ok, box, item) => {
      done++; if (ok) right++;
      const fb = document.createElement("div");
      fb.className = "fb " + (ok ? "right" : "wrong");
      fb.innerHTML = (ok ? "Richtig. " : "Nicht ganz. ") + item.why + (item.src ? ` <span class="src">${item.src}</span>` : "");
      box.appendChild(fb);
      scoreEl.textContent = `${right} von ${done} richtig` + (done === items.length ? (right === items.length ? ". Sauber." : ". Die falschen morgen noch einmal aus dem Kopf beantworten.") : "");
    };

    items.forEach((item, i) => {
      const box = document.createElement("div");
      box.className = "q" + (item.type === "zone" ? " zone-task" : "");
      box.innerHTML = `<div class="q-text">${i + 1}. ${item.q}</div>`;
      root.appendChild(box);

      if (item.type === "zone") {
        const wrap = document.createElement("div");
        wrap.className = "curve-wrap";
        box.appendChild(wrap);
        let answered = false;
        window.ROTEMCurve.render(wrap, item.curve, {
          zones: true, zoneLabels: false, height: 200,
          onZoneClick: (z, rect) => {
            if (answered) return;
            answered = true;
            const ok = z === item.answer;
            rect.setAttribute("stroke", ok ? "var(--ok)" : "var(--bad)");
            rect.setAttribute("stroke-width", "3");
            if (!ok) wrap.querySelector(`[data-zone="${item.answer}"]`).setAttribute("stroke", "var(--ok)");
            wrap.querySelectorAll("[data-zone]").forEach((r) => r.setAttribute("stroke-width", r.getAttribute("stroke") ? "3" : "0"));
            finish(ok, box, item);
          },
        });
      } else {
        if (item.panel) {
          const pw = document.createElement("div");
          box.appendChild(pw);
          window.ROTEMCurve.panel(pw, item.panel, item.panelOpt || {});
        }
        if (item.info) {
          const inf = document.createElement("div");
          inf.className = "meta"; inf.style.margin = "6px 0"; inf.innerHTML = item.info;
          box.appendChild(inf);
        }
        item.options.forEach((o, j) => {
          const b = document.createElement("button");
          b.className = "opt"; b.type = "button"; b.textContent = o;
          b.addEventListener("click", () => {
            box.querySelectorAll("button.opt").forEach((x, k) => {
              x.disabled = true;
              if (k === item.answer) x.classList.add("right");
            });
            if (j !== item.answer) b.classList.add("wrong");
            finish(j === item.answer, box, item);
          });
          box.appendChild(b);
        });
      }
    });
    root.appendChild(scoreEl);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
