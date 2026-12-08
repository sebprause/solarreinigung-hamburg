/* Consent banner – shared by every page.
   Cloudflare Web Analytics is loaded only after the visitor agrees to "Statistik".
   Nothing else on the site needs consent.

   Placement: a centred dialog that has to be answered. On the legal pages
   (<body data-cc-position="corner">) it sits in the corner instead and leaves the
   page usable, so Impressum and Datenschutz can be read before deciding. */
(function () {
  'use strict';

  const CONFIG = {
    // Site-Token aus Cloudflare → Web Analytics → Site hinzufügen → „Manuelle Einrichtung“.
    // Leer = es wird nie ein Analyse-Skript geladen (der Banner erscheint trotzdem).
    // Die automatische Einbindung („Automatic setup“ / Web Analytics im Pages-Projekt) muss AUS bleiben,
    // sonst lädt Cloudflare das Skript ohne Einwilligung.
    cfToken: 'ac22869040884a8393ac150db73aee66',
    // Erhöhen, wenn sich die abgefragten Dienste ändern – dann werden alle Besucher neu gefragt.
    version: 1,
    // Danach wird erneut gefragt.
    maxAgeDays: 365
  };
  const KEY = 'sh-consent';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  /* --- Stored choice ---------------------------------------------------- */

  function readChoice() {
    try {
      const c = JSON.parse(localStorage.getItem(KEY));
      if (!c || c.v !== CONFIG.version) return null;
      if (!(Date.now() - Date.parse(c.ts) < CONFIG.maxAgeDays * 864e5)) return null;
      return c;
    } catch (e) { return null; }
  }

  function saveChoice(statistik) {
    const c = { v: CONFIG.version, statistik: !!statistik, ts: new Date().toISOString() };
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* private mode: ask again next time */ }
    return c;
  }

  /* --- Services that need consent --------------------------------------- */

  let analyticsLoaded = false;
  function loadAnalytics() {
    if (analyticsLoaded || !CONFIG.cfToken) return;
    analyticsLoaded = true;
    const s = document.createElement('script');
    s.defer = true;
    s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    s.setAttribute('data-cf-beacon', JSON.stringify({ token: CONFIG.cfToken }));
    document.body.appendChild(s);
  }

  function apply(choice) {
    if (choice && choice.statistik) loadAnalytics();
  }

  /* --- Banner ------------------------------------------------------------ */

  const modal = document.body.dataset.ccPosition !== 'corner';

  const wrap = document.createElement('div');
  wrap.className = 'cc-wrap' + (modal ? ' is-modal' : '');
  wrap.hidden = true;
  wrap.innerHTML =
    '<section class="cc" role="dialog" aria-modal="' + modal + '" aria-labelledby="cc-title" aria-describedby="cc-text">' +
      '<img class="cc-signet" src="/favicon.svg" width="40" height="40" alt="">' +
      '<h2 class="cc-title" id="cc-title" tabindex="-1">Datenschutz-Einstellungen</h2>' +
      '<p id="cc-text">Wir möchten mit Cloudflare Web Analytics messen, wie unsere Website genutzt wird – etwa welche Seiten aufgerufen werden, woher Besucher kommen und wie schnell die Seite lädt. Dafür wird ein Skript von Cloudflare (USA) geladen; es setzt keine Cookies. Das geschieht nur, wenn Sie zustimmen. Ihre Auswahl können Sie jederzeit über „Datenschutz-Einstellungen“ im Seitenfuß ändern.</p>' +
      '<div class="cc-settings" id="cc-settings" hidden>' +
        '<div class="cc-opt">' +
          '<input type="checkbox" id="cc-necessary" checked disabled>' +
          '<label for="cc-necessary"><strong>Notwendig</strong> <span class="cc-tag">immer aktiv</span>' +
          '<small>Speichert nur Ihre Auswahl in diesem Browser, damit wir nicht erneut fragen.</small></label>' +
        '</div>' +
        '<div class="cc-opt">' +
          '<input type="checkbox" id="cc-statistik">' +
          '<label for="cc-statistik"><strong>Statistik</strong> · Cloudflare Web Analytics' +
          '<small>Aufgerufene Seiten, Herkunft (Referrer), Browser und Gerätetyp, Ladezeiten. Anbieter: Cloudflare, Inc., USA.</small></label>' +
        '</div>' +
      '</div>' +
      '<div class="cc-actions">' +
        '<button type="button" class="btn btn-ink" data-cc="reject">Alle ablehnen</button>' +
        '<button type="button" class="btn btn-ink" data-cc="accept">Alle akzeptieren</button>' +
        '<button type="button" class="btn btn-line" data-cc="save" hidden>Auswahl speichern</button>' +
      '</div>' +
      '<div class="cc-foot">' +
        '<button type="button" class="cc-more" data-cc="settings" aria-expanded="false" aria-controls="cc-settings">Einstellungen</button>' +
        '<span class="cc-links"><a href="/datenschutz/">Datenschutzerklärung</a><a href="/impressum/">Impressum</a></span>' +
      '</div>' +
    '</section>';

  const settings = $('#cc-settings', wrap);
  const statBox = $('#cc-statistik', wrap);
  const moreBtn = $('[data-cc="settings"]', wrap);
  const saveBtn = $('[data-cc="save"]', wrap);
  let opener = null;
  let inerted = [];

  function showSettings(open) {
    settings.hidden = !open;
    saveBtn.hidden = !open;
    moreBtn.hidden = open;
    moreBtn.setAttribute('aria-expanded', String(open));
  }

  // a modal dialog: the page behind can't be reached by keyboard, screen reader or scrolling
  function lockPage(lock) {
    if (!modal) return;
    if (lock) {
      inerted = Array.from(document.body.children).filter(el => el !== wrap && !el.inert && el.tagName !== 'SCRIPT');
      inerted.forEach(el => { el.inert = true; });
    } else {
      inerted.forEach(el => { el.inert = false; });
      inerted = [];
    }
    document.documentElement.classList.toggle('cc-locked', lock);
  }

  function openBanner(withSettings, from) {
    const c = readChoice();
    statBox.checked = !!(c && c.statistik);
    showSettings(!!withSettings);
    wrap.hidden = false;
    lockPage(true);
    opener = from || null;
    if (modal || from) $('#cc-title', wrap).focus({ preventScroll: true });
  }

  function decide(statistik) {
    const c = saveChoice(statistik);
    wrap.hidden = true;
    lockPage(false);
    if (opener) { opener.focus(); opener = null; }
    // a script that already runs can't be unloaded – reload so a withdrawal takes effect at once
    if (analyticsLoaded && !c.statistik) { window.location.reload(); return; }
    apply(c);
  }

  wrap.addEventListener('click', e => {
    const btn = e.target.closest('[data-cc]');
    if (!btn) return;
    switch (btn.dataset.cc) {
      case 'accept': decide(true); break;
      case 'reject': decide(false); break;
      case 'save': decide(statBox.checked); break;
      case 'settings': showSettings(true); statBox.focus(); break;
    }
  });

  /* --- Start ------------------------------------------------------------- */

  // right after the skip link, so keyboard users reach the corner banner early
  const skip = $('.skip');
  if (skip) skip.after(wrap); else document.body.prepend(wrap);

  $$('[data-cc-open]').forEach(btn => {
    btn.hidden = false;
    btn.addEventListener('click', () => openBanner(true, btn));
  });

  const choice = readChoice();
  if (choice) apply(choice); else openBanner(false);
})();
