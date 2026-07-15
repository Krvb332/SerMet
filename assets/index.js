/* ============================================================
   SER-MET CONSTRUCT — comportament pagină
   1. Configurație (siteConfig + estimatorConfig) — EDITABIL
   2. Funcții pure de calcul (calculateEstimate, validare)
   3. Intro GSAP (o dată per sesiune, fără reduced-motion)
   4. Navigație mobilă accesibilă
   5. UI estimator + transfer către contact
   ============================================================ */

'use strict';

/* ============================================================
   1. CONFIGURAȚIE — singurul loc care se editează cu date reale
   ============================================================ */

const siteConfig = {
  // CONFIGURABIL: date demonstrative — înlocuiește cu datele firmei
  email: 'oferte@sermet.example',
  subiectEmail: 'Cerere ofertă — Ser-Met Construct',
};

const estimatorConfig = {
  currency: 'RON',
  // Toate tarifele sunt DEMONSTRATIVE; se înlocuiesc cu tarife reale.
  services: {
    'structuri-metalice': {
      label: 'Structuri metalice',
      rate: 180,                 // manoperă RON/m² (demo)
      thicknessRange: [3, 30],   // mm
    },
    'debitare-cnc': {
      label: 'Debitare CNC (plasmă)',
      rate: 90,
      thicknessRange: [6, 30],
    },
    'debitare-laser': {
      label: 'Debitare laser',
      rate: 120,
      thicknessRange: [1, 20],
    },
    'confectii-metalice': {
      label: 'Confecții metalice',
      rate: 220,
      thicknessRange: [1, 12],
    },
  },
  materials: {
    'otel-s235':  { label: 'Oțel S235',        density: 7850, pricePerKg: 4.5 },
    'otel-s355':  { label: 'Oțel S355',        density: 7850, pricePerKg: 5.2 },
    'inox-304':   { label: 'Inox 304',         density: 7900, pricePerKg: 19 },
    'aluminiu':   { label: 'Aluminiu 5754',    density: 2700, pricePerKg: 16 },
  },
  complexity: {
    simplu:  { label: 'Simplu',  factor: 1,    desc: 'Contururi drepte, găuri simple' },
    mediu:   { label: 'Mediu',   factor: 1.35, desc: 'Decupaje multiple, îndoiri' },
    complex: { label: 'Complex', factor: 1.8,  desc: 'Toleranțe strânse, ansamblu sudat' },
  },
  finishes: {
    brut:     { label: 'Brut (fără finisaj)',    ratePerM2: 0 },
    sablat:   { label: 'Sablat',                  ratePerM2: 18 },
    grunduit: { label: 'Grunduit',                ratePerM2: 26 },
    vopsit:   { label: 'Vopsit electrostatic',    ratePerM2: 45 },
    zincat:   { label: 'Zincat termic',           ratePerM2: 60 },
  },
  limits: {
    lungime:   { min: 10, max: 6000 },  // mm
    latime:    { min: 10, max: 2500 },  // mm
    cantitate: { min: 1,  max: 500 },   // buc
  },
  thicknessDivisor: 25,   // îngroșarea crește manopera: 1 + grosime/25
  spread: { min: 0.85, max: 1.25 },
  minOrder: 150,          // comandă minimă (RON, demo)
};

/* ============================================================
   2. FUNCȚII PURE — validare și calcul
   ============================================================ */

function validateEstimateInput(input, config = estimatorConfig) {
  const errors = {};
  const num = (v) => (typeof v === 'number' ? v : parseFloat(v));

  const service = config.services[input.serviciu];
  if (!service) errors.serviciu = 'Alege un serviciu.';
  if (!config.materials[input.material]) errors.material = 'Alege un material.';
  if (!config.complexity[input.complexitate]) errors.complexitate = 'Alege complexitatea.';
  if (!config.finishes[input.finisaj]) errors.finisaj = 'Alege un finisaj.';

  for (const key of ['lungime', 'latime', 'cantitate']) {
    const { min, max } = config.limits[key];
    const value = num(input[key]);
    if (!Number.isFinite(value)) {
      errors[key] = 'Introdu o valoare numerică.';
    } else if (value < min || value > max) {
      errors[key] = `Valoare între ${min} și ${max}.`;
    }
  }

  if (service) {
    const t = num(input.grosime);
    const [tMin, tMax] = service.thicknessRange;
    if (!Number.isFinite(t) || t < tMin || t > tMax) {
      errors.grosime = `Pentru ${service.label}: grosime între ${tMin} și ${tMax} mm.`;
    }
  }

  return errors;
}

function calculateEstimate(input, config = estimatorConfig) {
  const service = config.services[input.serviciu];
  const material = config.materials[input.material];
  const complexity = config.complexity[input.complexitate];
  const finish = config.finishes[input.finisaj];

  const lungime = parseFloat(input.lungime);
  const latime = parseFloat(input.latime);
  const grosime = parseFloat(input.grosime);
  const cantitate = parseFloat(input.cantitate);

  const areaPiesaM2 = (lungime * latime) / 1e6;
  const areaTotalaM2 = areaPiesaM2 * cantitate;
  const masaKg = areaTotalaM2 * (grosime / 1000) * material.density;

  const costMaterial = masaKg * material.pricePerKg;
  const costManopera =
    areaTotalaM2 * service.rate * complexity.factor * (1 + grosime / config.thicknessDivisor);
  const costFinisaj = areaTotalaM2 * finish.ratePerM2;

  const subtotal = Math.max(costMaterial + costManopera + costFinisaj, config.minOrder);
  const round10 = (v) => Math.max(10, Math.round(v / 10) * 10);

  const minimum = round10(subtotal * config.spread.min);
  const maximum = Math.max(round10(subtotal * config.spread.max), minimum + 10);

  return {
    minimum,
    maximum,
    currency: config.currency,
    summary: {
      serviciu: service.label,
      material: material.label,
      grosime: `${String(grosime).replace('.', ',')} mm`,
      dimensiuni: `${lungime} × ${latime} mm`,
      cantitate: `${cantitate} buc`,
      complexitate: complexity.label,
      finisaj: finish.label,
      suprafata: `${areaTotalaM2.toFixed(2).replace('.', ',')} m²`,
      masa: `~${Math.round(masaKg)} kg`,
    },
  };
}

/* ============================================================
   3. INTRO GSAP — o singură timeline, transform/clip-path/autoAlpha
   ============================================================ */

function initIntro() {
  const root = document.documentElement;
  let tl = null;
  let targets = [];

  const markDone = () => {
    try { sessionStorage.setItem('sermet:intro', '1'); } catch (e) { /* ignorat */ }
    if (tl) { tl.kill(); tl = null; }
    // Curăță stilurile inline ca hero-ul să nu rămână ascuns dacă animația e întreruptă
    if (typeof window.gsap !== 'undefined') {
      gsap.set([...targets, '#intro-overlay', '.intro-logo', '.intro-rule'], { clearProps: 'all' });
    }
    root.setAttribute('data-intro', 'done');
  };

  if (root.getAttribute('data-intro') !== 'pending') return;
  // Fără GSAP sau cu tab-ul în fundal (rAF suspendat) sărim direct la starea finală.
  if (typeof window.gsap === 'undefined' || document.visibilityState === 'hidden') {
    markDone();
    return;
  }

  targets = gsap.utils.toArray('.hero .intro-target');
  gsap.set(targets, { autoAlpha: 0, y: 24 });

  tl = gsap.timeline({
    defaults: { ease: 'power3.out' },
    onComplete: markDone,
  });

  tl.fromTo('.intro-logo',
      { clipPath: 'inset(0 100% 0 0)' },
      { clipPath: 'inset(0 0% 0 0)', duration: 0.5 })
    .to('.intro-rule', { scaleX: 1, duration: 0.3, ease: 'power2.out' }, '-=0.1')
    .to('#intro-overlay', { yPercent: -100, duration: 0.5, ease: 'power4.inOut' }, '+=0.1')
    .to(targets, { autoAlpha: 1, y: 0, duration: 0.55, stagger: 0.06 }, '-=0.25');

  // Failsafe propriu, înaintea celui din <head> (2600 ms): dacă timeline-ul
  // nu s-a terminat (tab ascuns între timp), sărim la final și curățăm.
  setTimeout(() => {
    if (root.getAttribute('data-intro') !== 'done') markDone();
  }, 2400);
}

/* ============================================================
   4. NAVIGAȚIE MOBILĂ — aria-expanded, Escape, focus
   ============================================================ */

function initNav() {
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('nav-principal');
  if (!toggle || !nav) return;

  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  const isOpen = () => nav.classList.contains('is-open');

  toggle.addEventListener('click', () => setOpen(!isOpen()));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) {
      setOpen(false);
      toggle.focus();
    }
  });

  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false);
  });

  document.addEventListener('click', (event) => {
    if (isOpen() && !nav.contains(event.target) && !toggle.contains(event.target)) {
      setOpen(false);
    }
  });
}

/* ============================================================
   5. ESTIMATOR — populare din config, validare, rezultat
   ============================================================ */

function initEstimator() {
  const form = document.getElementById('estimator-form');
  if (!form) return;

  const selectServiciu = document.getElementById('serviciu');
  const selectMaterial = document.getElementById('material');
  const selectFinisaj = document.getElementById('finisaj');
  const slider = document.getElementById('grosime');
  const sliderValue = document.getElementById('grosime-valoare');
  const radioGroup = document.getElementById('complexitate-group');

  const fmt = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 0 });

  /* --- populare din estimatorConfig (sursă unică de adevăr) --- */
  const fillSelect = (select, entries) => {
    select.innerHTML = '';
    for (const [value, def] of Object.entries(entries)) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = def.label;
      select.append(option);
    }
  };
  fillSelect(selectServiciu, estimatorConfig.services);
  fillSelect(selectMaterial, estimatorConfig.materials);
  fillSelect(selectFinisaj, estimatorConfig.finishes);

  Object.entries(estimatorConfig.complexity).forEach(([value, def], index) => {
    const label = document.createElement('label');
    label.className = 'radio-option';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'complexitate';
    input.value = value;
    input.checked = index === 0;
    const text = document.createElement('span');
    const title = document.createElement('span');
    title.className = 'radio-title';
    title.textContent = def.label;
    const desc = document.createElement('p');
    desc.className = 'radio-desc';
    desc.textContent = def.desc;
    text.append(title, desc);
    label.append(input, text);
    radioGroup.append(label);
  });

  /* --- slider: limite per serviciu + afișaj valoare --- */
  const updateSliderBounds = () => {
    const service = estimatorConfig.services[selectServiciu.value];
    if (!service) return;
    const [min, max] = service.thicknessRange;
    slider.min = String(min);
    slider.max = String(max);
    if (parseFloat(slider.value) < min) slider.value = String(min);
    if (parseFloat(slider.value) > max) slider.value = String(max);
    updateSliderLabel();
  };
  const updateSliderLabel = () => {
    sliderValue.textContent = `${slider.value.replace('.', ',')} mm`;
  };
  selectServiciu.addEventListener('change', updateSliderBounds);
  slider.addEventListener('input', updateSliderLabel);
  updateSliderBounds();

  /* --- erori lângă câmpuri --- */
  const errorFields = ['lungime', 'latime', 'cantitate', 'grosime'];
  const showErrors = (errors) => {
    let first = null;
    for (const key of errorFields) {
      const input = document.getElementById(key);
      const errorEl = document.getElementById(`eroare-${key}`);
      const message = errors[key];
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
      errorEl.textContent = message || '';
      errorEl.hidden = !message;
      if (message && !first) first = input;
    }
    if (first) first.focus();
    return !first;
  };

  /* --- rezultat --- */
  const resultEmpty = document.getElementById('rezultat-gol');
  const resultBody = document.getElementById('rezultat');
  const resultSummary = document.getElementById('rezultat-sumar');
  const resultRange = document.getElementById('rezultat-interval');
  let lastEstimate = null;

  const summaryLabels = {
    serviciu: 'SERVICIU',
    material: 'MATERIAL',
    grosime: 'GROSIME',
    dimensiuni: 'PIESĂ',
    cantitate: 'CANTITATE',
    complexitate: 'COMPLEXITATE',
    finisaj: 'FINISAJ',
    suprafata: 'SUPRAFAȚĂ',
    masa: 'MASĂ EST.',
  };

  const renderResult = (estimate) => {
    resultSummary.innerHTML = '';
    for (const [key, label] of Object.entries(summaryLabels)) {
      const row = document.createElement('div');
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = estimate.summary[key];
      row.append(dt, dd);
      resultSummary.append(row);
    }
    resultRange.textContent =
      `${fmt.format(estimate.minimum)} – ${fmt.format(estimate.maximum)} ${estimate.currency}`;
    resultEmpty.hidden = true;
    resultBody.hidden = false;
  };

  const readInput = () => ({
    serviciu: selectServiciu.value,
    material: selectMaterial.value,
    grosime: slider.value,
    lungime: document.getElementById('lungime').value,
    latime: document.getElementById('latime').value,
    cantitate: document.getElementById('cantitate').value,
    complexitate: (form.querySelector('input[name="complexitate"]:checked') || {}).value,
    finisaj: selectFinisaj.value,
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const input = readInput();
    const errors = validateEstimateInput(input);
    if (!showErrors(errors)) return;
    lastEstimate = calculateEstimate(input);
    renderResult(lastEstimate);
  });

  /* --- transfer către contact --- */
  const resultCta = document.getElementById('rezultat-cta');
  const contactMessage = document.getElementById('contact-mesaj');
  resultCta.addEventListener('click', () => {
    if (!lastEstimate) return;
    const s = lastEstimate.summary;
    contactMessage.value = [
      'Cerere ofertă — pe baza estimatorului (tarife demonstrative)',
      '',
      `Serviciu: ${s.serviciu}`,
      `Material: ${s.material}`,
      `Grosime: ${s.grosime}`,
      `Dimensiuni piesă: ${s.dimensiuni}`,
      `Cantitate: ${s.cantitate}`,
      `Complexitate: ${s.complexitate}`,
      `Finisaj: ${s.finisaj}`,
      `Interval estimat: ${fmt.format(lastEstimate.minimum)} – ${fmt.format(lastEstimate.maximum)} ${lastEstimate.currency}`,
      '',
      'Menționez că estimarea este orientativă; aștept oferta fermă.',
    ].join('\n');
    document.getElementById('contact').scrollIntoView();
    contactMessage.focus({ preventScroll: true });
  });

  /* --- mailto precompletat din mesaj --- */
  const sendLink = document.getElementById('contact-trimite');
  const emailLink = document.getElementById('contact-email-link');
  emailLink.href = `mailto:${siteConfig.email}`;
  emailLink.textContent = siteConfig.email;
  sendLink.addEventListener('click', () => {
    const body = encodeURIComponent(contactMessage.value || '');
    const subject = encodeURIComponent(siteConfig.subiectEmail);
    sendLink.href = `mailto:${siteConfig.email}?subject=${subject}&body=${body}`;
  });
}

/* ============================================================
   Pornire
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  initIntro();
  initNav();
  initEstimator();
});
