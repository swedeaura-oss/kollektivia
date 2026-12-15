/* Kollektivia – startsidan "Resa"
   Än så länge är det bara utseende och känsla som gäller.
   Sökningen visar exempeldata tills tidtabellerna är inkopplade. */

(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const from = $("#from");
  const to = $("#to");
  const hint = $("#hint");
  const go = $("#go");
  const toastEl = $("#toast");

  /* ---------- Ripple på alla knappar med data-ripple ---------- */

  document.addEventListener("pointerdown", (e) => {
    const el = e.target.closest("[data-ripple]");
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const dot = document.createElement("span");
    dot.className = "ripple";
    dot.style.width = dot.style.height = `${size}px`;
    dot.style.left = `${e.clientX - rect.left - size / 2}px`;
    dot.style.top = `${e.clientY - rect.top - size / 2}px`;
    el.appendChild(dot);
    dot.addEventListener("animationend", () => dot.remove(), { once: true });
  });

  const pop = (el) => {
    el.classList.remove("pop");
    void el.offsetWidth; // starta om animationen
    el.classList.add("pop");
  };

  /* ---------- Toast ---------- */

  let toastTimer;
  const toast = (text) => {
    toastEl.textContent = text;
    toastEl.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-on"), 2200);
  };

  /* Knappar som inte är klara än */
  $$("[data-soon]").forEach((btn) => {
    btn.addEventListener("click", () => toast(`${btn.dataset.soon} kommer snart`));
  });

  /* ---------- Min position ---------- */

  const locate = $("#locate");
  locate.addEventListener("click", (e) => {
    e.preventDefault();
    from.value = "Min position";
    locate.classList.add("is-set");
    clearError(from);
    to.focus();
  });
  from.addEventListener("input", () => locate.classList.remove("is-set"));

  /* ---------- Byt plats på Från och Till ---------- */

  const swap = $("#swap");
  swap.addEventListener("click", () => {
    [from.value, to.value] = [to.value, from.value];
    swap.classList.toggle("is-spin");
    locate.classList.toggle("is-set", from.value === "Min position");
    [from, to].forEach((i) => pop(i.closest(".field")));
  });

  /* ---------- Färdmedel ---------- */

  $$(".chip-mode").forEach((chip) => {
    chip.addEventListener("click", () => {
      const on = chip.getAttribute("aria-pressed") === "true";
      chip.setAttribute("aria-pressed", String(!on));
      pop(chip);
    });
  });

  /* ---------- Tid ---------- */

  const seg = $(".segmented");
  const timeWrap = $("#timeWrap");
  const when = $("#when");

  $$(".seg").forEach((btn) => {
    btn.addEventListener("click", () => {
      const later = btn.dataset.time === "later";
      seg.dataset.value = btn.dataset.time;
      $$(".seg").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      timeWrap.hidden = !later;
      if (later && !when.value) {
        const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
        when.value = d.toISOString().slice(0, 16);
      }
    });
  });

  /* ---------- Snabbval ---------- */

  $$("#quick .chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      to.value = chip.dataset.to;
      clearError(to);
      pop(to.closest(".field"));
      window.scrollTo({ top: 0, behavior: "smooth" });
      setTimeout(() => (from.value ? to : from).focus({ preventScroll: true }), 250);
    });
  });

  /* ---------- Felhantering ---------- */

  const clearError = (input) => {
    input.closest(".field").classList.remove("is-error");
    if (!$$(".field.is-error").length) hint.hidden = true;
  };
  [from, to].forEach((i) => i.addEventListener("input", () => clearError(i)));

  const showError = (input, text) => {
    const field = input.closest(".field");
    field.classList.remove("is-error");
    void field.offsetWidth;
    field.classList.add("is-error");
    hint.textContent = text;
    hint.hidden = false;
    input.focus();
  };

  /* ---------- Sök resa (exempeldata) ---------- */

  const icon = (id) => `<svg class="ico"><use href="#i-${id}"/></svg>`;
  const walk = (min) => `<span class="leg">${icon("walk")}${min} min</span>`;
  const line = (mode, name) => `<span class="leg">${icon(mode)}<span class="leg-line">${name}</span></span>`;
  const sep = `<svg class="ico leg-sep"><use href="#i-chevron"/></svg>`;

  const sample = [
    {
      times: "18:04 – 18:35",
      dur: "31 min",
      legs: [walk(3), line("metro", "U2"), walk(8)],
      meta: "Avgår om 6 min. Inga byten.",
    },
    {
      times: "18:11 – 18:49",
      dur: "38 min",
      legs: [walk(5), line("bus", "100"), line("tram", "M4"), walk(4)],
      meta: "Avgår om 13 min. Ett byte.",
    },
    {
      times: "18:19 – 18:58",
      dur: "39 min",
      legs: [walk(2), line("train", "S5"), walk(11)],
      meta: "Avgår om 21 min. Inga byten.",
    },
  ];

  const results = $("#results");
  const list = $("#resultList");
  const title = $("#resultsTitle");

  const render = (a, b) => {
    title.textContent = `${a} till ${b}`;
    list.innerHTML = sample
      .map(
        (t) => `
        <button class="trip" type="button" data-ripple>
          <span class="trip-top">
            <span class="trip-times">${t.times}</span>
            <span class="trip-dur">${t.dur}</span>
          </span>
          <span class="legs">${t.legs.join(sep)}</span>
          <span class="trip-meta">${t.meta}</span>
        </button>`
      )
      .join("");
    results.hidden = false;
  };

  $("#planner").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!from.value.trim()) return showError(from, "Ange var du börjar, eller välj Min position.");
    if (!to.value.trim()) return showError(to, "Ange vart du ska, så hittar vi närmaste hållplats.");

    hint.hidden = true;
    const label = $(".btn-label", go);
    go.classList.add("is-loading");
    label.textContent = "Söker";

    setTimeout(() => {
      go.classList.remove("is-loading");
      label.textContent = "Sök resa";
      render(from.value.trim(), to.value.trim());
      results.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 850);
  });
})();
