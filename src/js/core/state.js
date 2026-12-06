// Settings: current values, defaults and saving to localStorage
import { OVERZICHT_ITEMS, STORAGE_KEY, VIEWS } from "./config.js";
import { TENSE_IDS } from "./conjugation.js";
import { THEME_VALUES, resolveThemaKey } from "./theme-registry.js";
import { EventTypes } from "./event-types.js";

export function createState({ bus, config }) {
  const Storage = {
    save(s) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
      } catch (e) {}
    },
    load() {
      try {
        const v = localStorage.getItem(STORAGE_KEY);
        return v ? JSON.parse(v) : null;
      } catch (e) {
        return null;
      }
    },
  };

  // Defaults come from config/config.json (store.setDefaultActive)
  let defaultsActive = {};
  let current = {};

  function setDefaultActive(defs) {
    defaultsActive = { ...defaultsActive, ...(defs || {}) };
  }

  const pick = (list, value, fallback) => (list.includes(value) ? value : fallback);
  const word = (value, fallback) => (typeof value === "string" ? value : String(fallback || ""));

  // The known values of a list, in the fixed order; anything else is dropped
  const subset = (list, value, fallback) => (Array.isArray(value) ? list.filter((x) => value.includes(x)) : fallback);

  // Complete, checked settings: saved values on top of the defaults
  function mergeWithDefaults(stored, defaults) {
    const src = stored && typeof stored === "object" ? stored : {};
    const base = defaults || {};
    return {
      uiLang: pick(config.UI_LANGS, src.uiLang, base.uiLang),
      thema: pick(THEME_VALUES, resolveThemaKey(src.thema), base.thema),
      // At least one tab stays visible
      tabs: ((tabs) => (tabs.length ? tabs : VIEWS.slice()))(subset(VIEWS, src.tabs, subset(VIEWS, base.tabs, VIEWS.slice()))),
      overzichtItems: subset(OVERZICHT_ITEMS, src.overzichtItems, subset(OVERZICHT_ITEMS, base.overzichtItems, OVERZICHT_ITEMS.slice())),
      view: pick(VIEWS, src.view, base.view),
      tense: pick(TENSE_IDS, src.tense, base.tense),
      verb: word(src.verb, base.verb),
    };
  }

  function setSettings(s) {
    current = { ...current, ...(s || {}) };
    bus.emit(EventTypes.CONFIG_LOADED, current);
  }

  function getSettings() {
    return { ...current };
  }

  function saveSettings(s) {
    const toSave = mergeWithDefaults(s || {}, defaultsActive);
    current = toSave;
    Storage.save(toSave);
    bus.emit(EventTypes.SETTINGS_SAVE, toSave);
  }

  function loadSettingsFromLocal() {
    const raw = Storage.load() || {};
    return { raw, merged: mergeWithDefaults(raw, defaultsActive) };
  }

  function getDefaultActive() {
    return { ...defaultsActive };
  }

  return {
    setDefaultActive,
    setSettings,
    getSettings,
    saveSettings,
    loadSettingsFromLocal,
    getDefaultActive,
    // The settings of a state without saved data: used by "Reset defaults"
    getDefaultSettings: () => mergeWithDefaults(null, defaultsActive),
  };
}
