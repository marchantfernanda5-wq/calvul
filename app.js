/**
 * JJ Container — Calculadora funcional + UX
 *
 * Reglas exactas (no se negocian):
 * 6 m:
 *  - Base: $160.000
 *  - Si km <= 7: total = $160.000 (radio urbano)
 *  - Si km > 7: total = $160.000 + (km * $2.000)
 * 12 m:
 *  - Servicio de rampla (sin descarga)
 *  - total = km * $3.000
 */

(() => {
  const PRICING = {
    c6: {
      label: "Contenedor marítimo 6 m",
      base: 160000,
      perKm: 2000,
      urbanLimitKm: 7,
      ruleLabel: "Base $160.000 + $2.000/km (si > 7 km)",
      kmHelp: "Para 6 m: si es ≤ 7 km (radio urbano), se cobra solo la base."
    },
    c12: {
      label: "Contenedor marítimo 12 m",
      base: 0,
      perKm: 3000,
      urbanLimitKm: null,
      ruleLabel: "Servicio de rampla: $3.000/km (sin descarga)",
      kmHelp: "Para 12 m: total = km × $3.000 (servicio de rampla, sin descarga)."
    }
  };

  const STORAGE_KEY = "jjcontainer_calc_v4";

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  const el = {
    range: $("#containerRange"),
    btnC6: $("#btnC6"),
    btnC12: $("#btnC12"),

    containerLabel: $("#containerLabel"),
    ruleLabel: $("#ruleLabel"),
    km: $("#km"),
    kmHelp: $("#kmHelp"),

    btnMinus: $("#btnMinus"),
    btnPlus: $("#btnPlus"),
    presets: $$(".jjcalc__preset"),

    microSummary: $("#microSummary"),

    totalValue: $("#totalValue"),
    totalHint: $("#totalHint"),
    breakdown: $("#breakdownList"),
    urbanAlert: $("#urbanAlert"),

    btnReset: $("#btnReset"),
    btnCopy: $("#btnCopy"),
    btnWhatsApp: $("#btnWhatsApp"),

    toastRoot: $("#liveToast"),
    toastMsg: $("#toastMsg"),
  };

  const toast = new bootstrap.Toast(el.toastRoot, { delay: 2200 });
  const showToast = (msg) => {
    el.toastMsg.textContent = msg;
    toast.show();
  };

  const state = {
    container: "c6",
    km: ""
  };

  const moneyCLP = (n) => new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0
  }).format(Number.isFinite(n) ? n : 0);

  const parseKm = (raw) => {
    const cleaned = String(raw ?? "").replace(",", ".").trim();
    if (cleaned === "") return null;
    const x = Number.parseFloat(cleaned);
    if (!Number.isFinite(x) || x < 0) return NaN;
    return x;
  };

  const setContainer = (key) => {
    state.container = key;
    el.range.value = key === "c6" ? "0" : "1";
    paintSeg();
    renderStatic();
    render();
  };

  const paintSeg = () => {
    el.btnC6.classList.toggle("jjcalc__segbtn--active", state.container === "c6");
    el.btnC12.classList.toggle("jjcalc__segbtn--active", state.container === "c12");
  };

  const save = () => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_e) {}
  };

  const load = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved) return;
      if (saved.container === "c6" || saved.container === "c12") state.container = saved.container;
      if (typeof saved.km === "string") state.km = saved.km;
    } catch (_e) {}
  };

  const compute = () => {
    const p = PRICING[state.container];
    const km = parseKm(state.km);
    const invalid = Number.isNaN(km);

    let total = 0;
    let isUrban = false;
    const lines = [];

    // Validation UI
    el.km.classList.toggle("is-invalid", invalid);

    if (state.container === "c6") {
      lines.push(`Base carga/descarga: ${moneyCLP(p.base)}.`);

      if (km === null) {
        lines.push("Distancia: (sin ingresar).");
        total = 0;
      } else if (!invalid) {
        if (km <= p.urbanLimitKm) {
          isUrban = true;
          lines.push(`Radio urbano (≤ ${p.urbanLimitKm} km): se cobra solo base.`);
          total = p.base;
        } else {
          const distCost = Math.round(km * p.perKm);
          lines.push(`Distancia: ${km} km × ${moneyCLP(p.perKm)} = ${moneyCLP(distCost)}.`);
          total = p.base + distCost;
        }
      } else {
        lines.push("Distancia: inválida.");
        total = 0;
      }
    }

    if (state.container === "c12") {
      lines.push("Servicio: rampla (sin descarga).");

      if (km === null) {
        lines.push("Distancia: (sin ingresar).");
        total = 0;
      } else if (!invalid) {
        const distCost = Math.round(km * p.perKm);
        lines.push(`Distancia: ${km} km × ${moneyCLP(p.perKm)} = ${moneyCLP(distCost)}.`);
        total = distCost;
      } else {
        lines.push("Distancia: inválida.");
        total = 0;
      }
    }

    return { total, lines, km, invalid, isUrban };
  };

  const buildMicroSummary = (result) => {
    const p = PRICING[state.container];
    if (state.km.trim() === "") return "Elige contenedor e ingresa km para ver el total.";
    if (result.invalid) return "Corrige la distancia (km ≥ 0).";
    if (result.km === 0) return `0 km: total ${moneyCLP(result.total)} (origen Osorno).`;
    return `${p.label} · ${result.km} km · Total ${moneyCLP(result.total)} (origen Osorno)`;
  };

  const buildSummary = (result) => {
    const p = PRICING[state.container];
    const kmText =
      result.km === null ? "(sin ingresar)" :
      result.invalid ? "(inválida)" :
      `${result.km} km`;

    return [
      "JJ Container — Cálculo referencial de envío",
      `Tipo: ${p.label}`,
      "Origen: Osorno",
      `Distancia: ${kmText}`,
      `Total estimado: ${moneyCLP(result.total)}`,
      "Nota: Valor sujeto a cotización."
    ].join("\n");
  };

  const syncPresetActive = () => {
    const km = parseKm(state.km);
    el.presets.forEach((b) => {
      const v = Number(b.dataset.km);
      b.classList.toggle("jjcalc__preset--active", Number.isFinite(km) && km === v);
    });
  };

  const renderStatic = () => {
    const p = PRICING[state.container];
    el.containerLabel.textContent = p.label;
    el.ruleLabel.textContent = p.ruleLabel;
    el.kmHelp.textContent = p.kmHelp;
  };

  const render = () => {
    const result = compute();

    el.totalValue.textContent = moneyCLP(result.total);

    if (state.km.trim() === "") {
      el.totalHint.textContent = "Ingresa los km para calcular.";
    } else if (result.invalid) {
      el.totalHint.textContent = "Distancia inválida (km ≥ 0).";
    } else {
      el.totalHint.textContent = "Estimación automática (referencial).";
    }

    el.urbanAlert.classList.toggle("d-none", !(state.container === "c6" && result.isUrban && !result.invalid));

    el.breakdown.innerHTML = "";
    result.lines.forEach((t) => {
      const li = document.createElement("li");
      li.textContent = t;
      el.breakdown.appendChild(li);
    });

    el.microSummary.textContent = buildMicroSummary(result);

    const msg = buildSummary(result);
    el.btnWhatsApp.href = `https://wa.me/?text=${encodeURIComponent(msg)}`;

    syncPresetActive();
    save();
  };

  // Events: segmented buttons
  el.btnC6.addEventListener("click", () => setContainer("c6"));
  el.btnC12.addEventListener("click", () => setContainer("c12"));

  // Slider
  el.range.addEventListener("input", () => {
    state.container = el.range.value === "0" ? "c6" : "c12";
    paintSeg();
    renderStatic();
    render();
  });

  // KM input
  el.km.addEventListener("input", () => {
    state.km = el.km.value;
    render();
  });

  // +/- buttons (comfort)
  const bumpKm = (delta) => {
    const km = parseKm(state.km);
    const base = (km === null || Number.isNaN(km)) ? 0 : km;
    const next = Math.max(0, Math.round((base + delta) * 10) / 10); // keep 0.1 steps
    el.km.value = String(next);
    state.km = el.km.value;
    render();
  };
  el.btnMinus.addEventListener("click", () => bumpKm(-1));
  el.btnPlus.addEventListener("click", () => bumpKm(1));

  // Presets
  el.presets.forEach((btn) => {
    btn.addEventListener("click", () => {
      el.km.value = btn.dataset.km;
      state.km = el.km.value;
      render();
    });
  });

  // Reset
  el.btnReset.addEventListener("click", () => {
    state.container = "c6";
    state.km = "";
    el.range.value = "0";
    el.km.value = "";
    paintSeg();
    renderStatic();
    render();
    showToast("Listo: limpiado.");
  });

  // Copy
  el.btnCopy.addEventListener("click", async () => {
    const result = compute();
    const msg = buildSummary(result);
    try {
      await navigator.clipboard.writeText(msg);
      showToast("Resumen copiado.");
    } catch (_e) {
      showToast("No se pudo copiar (permiso del navegador).");
    }
  });

  // Init
  load();
  el.range.value = state.container === "c6" ? "0" : "1";
  el.km.value = state.km;
  paintSeg();
  renderStatic();
  render();
})();
