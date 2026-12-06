// Texts of the page: applies the texts of the selected interface language.
export function createUiLabels(ctx) {
  const { elements: E, langLoader } = ctx;

  const currentLang = () => E.uiLangSelect?.value || "en";
  const getTexts = (lang = currentLang()) => langLoader.getTexts(lang);

  // Shows a window with a message (key = key in the UI texts); `detail` is added after it
  function showAlert(key, detail = "") {
    alert(getTexts()[key] + detail);
  }

  function updateUILabels(lang = currentLang()) {
    const t = getTexts(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";

    const setText = (el, value) => {
      if (el && value) el.textContent = value;
    };
    const setTitle = (el, value) => {
      if (el && value) {
        el.title = value;
        el.setAttribute("aria-label", value);
      }
    };

    if (E.verbInput) {
      E.verbInput.placeholder = t.verbPlaceholder;
      E.verbInput.setAttribute("aria-label", t.verbPlaceholder);
    }
    setText(E.searchBtn, t.searchBtnLabel);
    setText(E.tabsLabel, t.tabsTitle);
    setTitle(E.micBtn, t.micBtnTitle);

    setTitle(E.helpAppBtn, t.helpBtnTitle);
    setTitle(E.settingsAppBtn, t.settingsBtnTitle);
    setTitle(E.helpAppCloseBtn, t.closeBtnTitle);
    setTitle(E.settingsAppCloseBtn, t.closeBtnTitle);
    setText(E.uiLangLabel, t.interfaceLabel);
    setText(E.labelThemaMode, t.themaModeLabel);
    setText(E.labelThema, t.themaLabel);
    setText(E.resetSettingsText, t.resetSettingsLabel);
    setTitle(E.resetSettingsBtn, t.resetSettingsLabel);
    setText(E.settingsTitle, t.settingsTitle);
    setText(E.helpTitle, t.helpBtnTitle);

    // The theme and the menu follow the texts
    ctx.onLabelsUpdated?.(t, lang);
  }

  return { getTexts, showAlert, updateUILabels };
}
