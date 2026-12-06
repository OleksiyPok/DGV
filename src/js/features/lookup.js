// Search in the dictionary (Woordenlijst.org): request and reading of the XML answer.
import { LOOKUP_TIMEOUT_MS, LOOKUP_URL } from "../core/config.js";

const child = (node, name) => node.querySelector(`:scope > ${name}`);
const text = (node, name) => child(node, name)?.textContent.trim() || "";

function readRow(node) {
  return {
    group: text(node, "group_label"),
    label: text(node, "label"),
    form: text(node, "wordform"),
    pos: text(node, "part_of_speech"),
    arch: text(node, "arch") === "true",
  };
}

function readEntry(node) {
  const paradigm = child(node, "paradigm");
  return {
    lemma: text(node, "lemma"),
    id: text(node, "lemma_id"),
    partOfSpeech: text(node, "lemma_part_of_speech"),
    features: text(node, "verb_features"),
    auxiliary: text(node, "hulpwerkwoord"),
    gloss: text(node, "gloss"),
    rows: paradigm ? Array.from(paradigm.querySelectorAll(":scope > paradigm"), readRow) : [],
  };
}

// The verbs of the answer; the one written like the searched word comes first
export function parseAnswer(xml, query) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("Bad XML");
  return Array.from(doc.querySelectorAll(":root > found_lemmata"), readEntry)
    .filter((e) => e.partOfSpeech.startsWith("VRB") && e.rows.length)
    .sort((a, b) => Number(b.lemma === query) - Number(a.lemma === query));
}

export async function lookupVerb(query, signal) {
  const url = `${LOOKUP_URL}?${new URLSearchParams({ database: "gig_pro_wrdlst", wordform: query, paradigm: "true", diminutive: "false" })}`;
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), LOOKUP_TIMEOUT_MS);
  signal?.addEventListener("abort", () => timeout.abort(), { once: true });
  try {
    const res = await fetch(url, { signal: timeout.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseAnswer(await res.text(), query);
  } finally {
    clearTimeout(timer);
  }
}

// What the user typed or said -> the word to search
export function cleanQuery(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[.,!?;:"]/g, "")
    .trim()
    .replace(/^(te|zich)\s+/, "")
    .replace(/\s+/g, " ");
}
