// The main screen below the search row: choice of the verb, tabs, tense buttons and the tables.
import { OVERZICHT_ITEMS, VIEWS } from "../core/config.js";
import { PERSONS, TENSES, buildTense, buildVerb } from "../core/conjugation.js";
import { EventTypes } from "../core/event-types.js";
import { cleanQuery, lookupVerb } from "./lookup.js";

const TENSE_BUTTON_ROWS = [TENSES.slice(0, 4), TENSES.slice(4)];

function el(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

// Card with "name - value" rows
function pairCard(className, rows) {
  const card = el("div", `verb-card pair-card ${className}`);
  rows.forEach(([name, value]) => card.append(el("span", "pair-name", name), el("span", "pair-value fit", value || "—")));
  return card;
}

export function createUiVerb(ctx) {
  const { elements: E, view, bus, langLoader } = ctx;
  let verbs = [];
  let status = ""; // key of the UI text shown instead of the tables ("" = tables)
  let request = null;

  const texts = () => langLoader.getTexts(E.uiLangSelect?.value || "en");
  const verb = () => verbs[view.entry] || null;
  const save = () => bus.emit(EventTypes.SETTINGS_APPLY_TO_UI, { saveFromUI: true });

  /* ---------- Rendering ---------- */

  function renderOverview(v) {
    const rows = {
      auxiliary: ["hulpwerkwoord", v.auxiliaries.join(" / ")],
      separable: ["scheidbaar", v.separable ? (v.parts ? `ja (${v.parts})` : "ja") : "nee"],
      regularity: ["type", v.regularity],
      transitive: ["overgankelijk", v.transitive],
    };
    const info = OVERZICHT_ITEMS.filter((key) => view.overzichtItems.includes(key)).map((key) => rows[key]);
    return [
      pairCard("pair-card-main", [
        ["infinitief", v.infinitive],
        ["verleden tijd, enkelvoud", v.past.main[0]],
        ["verleden tijd, meervoud", v.past.main[4]],
        ["voltooid deelwoord", v.participle],
      ]),
      ...(info.length ? [pairCard("pair-card-info", info)] : []),
    ];
  }

  const renderOther = (v) => [
    pairCard("pair-card-main", [
      ["gebiedende wijs", v.imperative],
      ["tegenwoordig deelwoord", v.presentParticiple],
      ["aanvoegende wijs", v.subjunctive],
    ]),
  ];

  function renderTenses(v) {
    const captions = el("div", "tense-captions");
    ["verleden", "heden", "toekomst", "voorwaardelijk"].forEach((c) => captions.append(el("span", "", c)));

    const rows = TENSE_BUTTON_ROWS.map((list) => {
      const row = el("div", "tense-row");
      list.forEach((t) => {
        const button = el("button", "tense-btn", t.id);
        button.type = "button";
        button.dataset.tense = t.id;
        button.title = t.name;
        button.classList.toggle("active", t.id === view.tense);
        button.setAttribute("aria-pressed", String(t.id === view.tense));
        row.append(button);
      });
      return row;
    });

    const { tense, blocks, question } = buildTense(v, view.tense);
    const card = el("div", "verb-card tense-card");
    const head = el("div", "tense-head");
    head.append(el("b", "", tense.name), el("span", "tense-latin", tense.latin));
    card.append(head);

    blocks.forEach((block) => {
      const table = el("div", "form-table");
      PERSONS.forEach((person, i) => table.append(el("span", "form-person", person), el("span", "form-value fit", block.forms[i] || "—")));
      card.append(el("div", "form-title", block.title), table);
    });
    // The perfect tenses need the auxiliary of the verb
    if (!blocks.length) card.append(el("div", "form-title", `hulpwerkwoord: —`));
    if (question) card.append(el("div", "form-question fit", `vraag: ${question}`));

    return [captions, ...rows, card];
  }

  // Several verbs written alike ("voorkomen"): one button for each
  function renderChoice() {
    E.verbChoice.replaceChildren(
      ...(verbs.length > 1
        ? verbs.map((v, i) => {
            const note = v.gloss || (v.separable ? "scheidbaar" : "niet scheidbaar");
            const button = el("button", "choice-btn", `${v.infinitive} (${note})`);
            button.type = "button";
            button.dataset.entry = String(i);
            button.classList.toggle("active", i === view.entry);
            return button;
          })
        : []),
    );
  }

  // Long forms: the text of the whole panel gets smaller instead of wrapping
  function fit() {
    const panel = E.verbPanel;
    panel.style.removeProperty("--fit");
    let ratio = 1;
    panel.querySelectorAll(".fit").forEach((node) => {
      if (node.clientWidth && node.scrollWidth > node.clientWidth) ratio = Math.min(ratio, node.clientWidth / node.scrollWidth);
    });
    if (ratio < 1) panel.style.setProperty("--fit", (Math.floor(ratio * 97) / 100).toFixed(2));
  }

  function render() {
    const v = verb();
    renderChoice();
    // The shown tab is always one of the tabs chosen in the settings
    if (!view.tabs.includes(view.view)) view.view = view.tabs[0] || VIEWS[0];
    E.viewTabs.hidden = view.tabs.length < 2;
    E.viewTabs.querySelectorAll(".view-tab").forEach((tab) => {
      tab.hidden = !view.tabs.includes(tab.dataset.view);
      const active = tab.dataset.view === view.view;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });

    if (status || !v) {
      E.verbPanel.replaceChildren(el("div", "verb-card verb-status", texts()[status || "hintText"] || ""));
      return;
    }
    const make = { overzicht: renderOverview, tijden: renderTenses, overig: renderOther }[view.view];
    E.verbPanel.replaceChildren(...make(v));
    fit();
  }

  /* ---------- Search ---------- */

  // candidates: other spellings to try if the first one finds nothing (voice input)
  async function search(value, candidates = []) {
    const query = cleanQuery(value);
    if (!query) {
      clear();
      return;
    }
    request?.abort();

    request = new AbortController();
    const own = request;
    E.verbInput.value = query;
    verbs = [];
    status = "searchingText";
    E.searchBtn.disabled = true;
    render();

    try {
      let found = await lookupVerb(query, own.signal);
      let used = query;
      const others = [...new Set(candidates.map(cleanQuery))].filter((c) => c && c !== query).slice(0, 5);
      for (const other of others) {
        if (found.length) break;
        if (own !== request) return;
        found = await lookupVerb(other, own.signal);
        used = other;
      }
      if (own !== request) return; // a newer search has been started
      if (found.length) E.verbInput.value = used;
      verbs = found.map(buildVerb);
      view.entry = 0;
      status = verbs.length ? "" : "notFoundText";
      if (verbs.length) {
        view.verb = used;
        save();
      }
    } catch (err) {
      if (own !== request) return;
      console.warn("Lookup failed:", err);
      status = navigator.onLine === false ? "offlineText" : "lookupError";
    }
    E.searchBtn.disabled = false;
    render();
  }

  function clear() {
    request?.abort();
    request = null;
    verbs = [];
    status = "";
    view.entry = 0;
    view.verb = "";
    E.verbInput.value = "";
    E.searchBtn.disabled = false;
    save();
    render();
  }

  /* ---------- Handlers ---------- */

  function bind() {
    E.searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      bus.emit(EventTypes.MIC_ABORT);
      E.verbInput.blur(); // closes the keyboard of a phone
      search(E.verbInput.value);
    });
    // A new word replaces the old one
    E.verbInput.addEventListener("focus", () => setTimeout(() => E.verbInput.select(), 0));

    E.viewTabs.addEventListener("click", (e) => {
      const tab = e.target.closest(".view-tab");
      if (!tab || !VIEWS.includes(tab.dataset.view)) return;
      view.view = tab.dataset.view;
      save();
      render();
    });

    E.verbPanel.addEventListener("click", (e) => {
      const button = e.target.closest(".tense-btn");
      if (!button) return;
      view.tense = button.dataset.tense;
      save();
      render();
    });

    E.verbChoice.addEventListener("click", (e) => {
      const button = e.target.closest(".choice-btn");
      if (!button) return;
      view.entry = Number(button.dataset.entry);
      render();
    });

    window.addEventListener("resize", () => !status && verb() && fit());

    bus.on(EventTypes.VERB_SEARCH, ({ query, candidates }) => search(query, candidates));
    bus.on(EventTypes.VERB_CLEAR, clear);
  }

  return { bind, render };
}
