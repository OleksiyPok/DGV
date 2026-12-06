// Voice input of the verb (speech recognition).
import { SPEECH_LANG } from "../core/config.js";
import { EventTypes } from "../core/event-types.js";

const Recognition = () => window.SpeechRecognition || window.webkitSpeechRecognition;

export function createSpeech({ bus, ui }) {
  let recognition = null; // SpeechRecognition instance (created on first use)
  let isRecording = false; // microphone is listening

  const button = () => ui.elements.micBtn;

  // The microphone / "stop" icons are swapped by CSS (.mic-active), so only the class changes here
  const setMicActive = (active) => button()?.classList.toggle("mic-active", active);

  function createRecognition() {
    if (!window.isSecureContext) {
      ui.showAlert("speechRecNeedsHttps");
      return null;
    }

    const rec = new (Recognition())();
    rec.lang = SPEECH_LANG;
    rec.continuous = false;
    rec.interimResults = false;
    rec.maxAlternatives = 5;

    rec.onresult = (event) => {
      // The recognised alternatives, best first; "op staan" may also be meant as one word "opstaan"
      const heard = Array.from(event.results[0], (alt) => alt.transcript.trim()).filter(Boolean);
      const candidates = heard.flatMap((text) => [text, text.replace(/\s+/g, "")]);
      if (candidates.length) bus.emit(EventTypes.VERB_SEARCH, { query: candidates[0], candidates });
    };

    rec.onerror = (event) => {
      console.error("Speech recognition error:", event.error);
      if (event.error === "not-allowed") {
        ui.showAlert("micDenied");
      } else if (event.error !== "no-speech" && event.error !== "aborted") {
        ui.showAlert("speechRecError", " " + event.error);
      }
    };

    rec.onend = () => {
      isRecording = false;
      setMicActive(false);
    };

    return rec;
  }

  // Stops listening (if it is listening)
  function abortRecognition() {
    if (isRecording && recognition) recognition.abort();
  }

  function toggleRecognition() {
    if (isRecording) {
      recognition?.abort();
      return;
    }
    recognition = recognition || createRecognition();
    if (!recognition) return;

    try {
      recognition.start();
      isRecording = true;
      setMicActive(true);
    } catch (err) {
      console.error("Failed to start speech recognition:", err);
      ui.showAlert("speechRecError", " " + err.message);
    }
  }

  // Without speech recognition in the browser there is no microphone button
  if (!Recognition()) button()?.classList.add("is-hidden");

  bus.on(EventTypes.MIC_TOGGLE, toggleRecognition);
  bus.on(EventTypes.MIC_ABORT, abortRecognition);
}
