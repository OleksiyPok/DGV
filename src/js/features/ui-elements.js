// Elements of the page (found once by selector) and the state shared by the ui-*.js modules.
export const SELECTORS = {
  helpAppBtn: "#helpAppBtn",
  helpAppModal: "#helpAppModal",
  helpAppCloseBtn: "#helpAppCloseBtn",
  helpAppContent: "#helpAppContent",
  helpTitle: "#helpTitle",
  settingsAppBtn: "#settingsAppBtn",
  settingsAppModal: "#settingsAppModal",
  settingsAppCloseBtn: "#settingsAppCloseBtn",
  settingsTitle: "#settingsTitle",
  uiLangSelect: "#uiLangSelect",
  uiLangLabel: "#uiLangLabel",
  themaModeSelect: "#themaModeSelect",
  themaModeBtn: "#themaModeBtn",
  themaModeIcon: "#themaModeIcon",
  themaSelect: "#themaSelect",
  labelThema: "#labelThema",
  labelThemaMode: "#labelThemaMode",
  resetSettingsBtn: "#resetSettingsBtn",
  resetSettingsText: "#resetSettingsText",
  developerPanel: "#developer",

  // Main screen
  searchForm: "#searchForm",
  verbInput: "#verbInput",
  micBtn: "#micBtn",
  searchBtn: "#searchBtn",
  verbChoice: "#verbChoice",
  viewTabs: "#viewTabs",
  verbPanel: "#verbPanel",
  tabsLabel: "#tabsLabel",
  overzichtLabel: "#overzichtLabel",
};

// ctx = { bus, store, config, utils, langLoader, elements, view } is passed to every ui-*.js module
export function createUiContext({ bus, store, config, utils, langLoader }) {
  return {
    bus,
    store,
    config,
    utils,
    langLoader,
    elements: {},
    // What the page shows now (kept here, not read back from the DOM)
    view: {
      view: "overzicht", // active tab
      tabs: ["overzicht", "tijden", "overig"], // tabs shown
      overzichtItems: [], // rows of the second block of "Overzicht" shown
      tense: "OTT", // tense of the "Tijden" tab
      verb: "", // last found word
      entry: 0, // chosen verb if several are written alike
    },
  };
}

export function cacheElements({ elements }) {
  for (const key in SELECTORS) elements[key] = document.querySelector(SELECTORS[key]) || null;
}
