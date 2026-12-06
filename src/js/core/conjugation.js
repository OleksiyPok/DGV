// Verb forms: turns the paradigm of the dictionary into the rows of the screen
// and builds the compound tenses. Pure functions, no DOM.

// The seven rows of every table, always in this order
export const PERSONS = Object.freeze(["ik", "jij", "u", "hij/zij/het", "wij", "jullie", "zij"]);

const HIJ = "hij/zij/het";
const singular = (a, b) => [a, a, a, a, b, b, b];

const ZULLEN = ["zal", "zult / zal", "zult / zal", "zal", "zullen", "zullen", "zullen"];
const ZOUDEN = singular("zou", "zouden");

const AUXILIARIES = {
  zijn: { present: ["ben", "bent", "bent / is", "is", "zijn", "zijn", "zijn"], past: singular("was", "waren") },
  hebben: { present: ["heb", "hebt", "hebt / heeft", "heeft", "hebben", "hebben", "hebben"], past: singular("had", "hadden") },
};

// Order of the buttons: first row, then second row
export const TENSES = Object.freeze([
  { id: "OVT", name: "Onvoltooid verleden tijd", latin: "imperfectum", kind: "past" },
  { id: "OTT", name: "Onvoltooid tegenwoordige tijd", latin: "presens", kind: "present" },
  { id: "OTTT", name: "Onvoltooid tegenwoordige toekomende tijd", latin: "futurum", kind: "future", will: ZULLEN },
  { id: "OVTT", name: "Onvoltooid verleden toekomende tijd", latin: "conditionalis", kind: "future", will: ZOUDEN },
  { id: "VVT", name: "Voltooid verleden tijd", latin: "plusquamperfectum", kind: "perfect", time: "past" },
  { id: "VTT", name: "Voltooid tegenwoordige tijd", latin: "perfectum", kind: "perfect", time: "present" },
  { id: "VTTT", name: "Voltooid tegenwoordige toekomende tijd", latin: "futurum exactum", kind: "futurePerfect", will: ZULLEN },
  { id: "VVTT", name: "Voltooid verleden toekomende tijd", latin: "conditionalis perfectum", kind: "futurePerfect", will: ZOUDEN },
]);

export const TENSE_IDS = Object.freeze(TENSES.map((t) => t.id));

const unique = (list) => [...new Set(list.filter(Boolean))];
const join = (list) => unique(list).join(" / ");
const isSpaced = (form) => form.includes(" ");

// "(hebben/zijn; intrans)" and the field "zijn/hebben" -> ["zijn", "hebben"]
function readAuxiliaries(entry) {
  const source = entry.auxiliary || String(entry.features || "").split(";")[0];
  return ["zijn", "hebben"].filter((name) => new RegExp(`\\b${name}\\b`).test(source));
}

// "ja" | "nee" | "ja / nee" | "" (not given by the dictionary)
function readTransitive(entry) {
  const marks = String(entry.features || "")
    .split(/[;,/\s]+/)
    .filter(Boolean);
  const yes = marks.includes("trans");
  const no = marks.includes("intrans");
  if (yes && no) return "ja / nee";
  if (yes) return "ja";
  return no ? "nee" : "";
}

// Forms of a separable verb: "sta op" in a main clause, "opsta" written as one word
function splitForms(rows, separable) {
  const forms = rows.map((r) => r.form);
  if (!separable) return { main: unique(forms), joined: [] };
  const main = unique(forms.filter(isSpaced));
  return { main: main.length ? main : unique(forms), joined: unique(forms.filter((f) => !isSpaced(f))) };
}

// One tense of the dictionary -> { main: 7 strings, joined: 7 strings, question: forms before "jij" }
function readTense(rows, separable) {
  const byPerson = (person) => rows.filter((r) => r.label === person);
  const main = [];
  const joined = [];
  let question = [];

  PERSONS.forEach((person, i) => {
    let own = byPerson(person);
    // The past tense has no separate "u" in the dictionary: it is the singular form
    if (!own.length && person === "u") own = byPerson(HIJ);

    // "jij": "loopt" after the subject, "loop" before it (question)
    if (person === "jij") {
      const before = own.filter((r) => r.pos.includes("position=bs"));
      const after = own.filter((r) => !r.pos.includes("position=bs"));
      const asked = splitForms(before.length ? before : own, separable).main;
      question = asked;
      if (after.length) own = after;
    }

    const forms = splitForms(own, separable);
    main[i] = join(forms.main);
    joined[i] = join(forms.joined);
  });

  return { main, joined, question };
}

// "op" + "staan" for a separable verb
function separableParts(infinitive, present) {
  const words = (present.main[0] || "").split(" / ")[0].split(" ");
  const particle = words.length > 1 ? words[words.length - 1] : "";
  return particle && infinitive.startsWith(particle) ? `${particle} + ${infinitive.slice(particle.length)}` : "";
}

const INSEPARABLE_PREFIXES = ["be", "ge", "er", "her", "ont", "ver"];
const KOFSCHIP = /(t|k|f|s|ch|p|x)$/;

const firstVariant = (text) => String(text || "").split(" / ");

// Weak verb model: past = stem + te/de, participle = ge- + stem + t/d (no ge- after an inseparable prefix).
// The stem is the "ik" form of the present tense; te/de follows from the stem of the infinitive ('t kofschip).
function readRegularity(infinitive, particle, present, past, participle) {
  const base = particle && infinitive.startsWith(particle) ? infinitive.slice(particle.length) : infinitive;
  const stems = firstVariant(present).map((f) => f.split(" ")[0]).filter(Boolean);
  const pasts = firstVariant(past).map((f) => f.split(" ")[0]).filter(Boolean);
  const participles = firstVariant(participle).filter(Boolean);
  if (!base || !stems.length || !pasts.length || !participles.length) return "";

  const root = base.replace(/en$/, "").replace(/n$/, "");
  const soft = KOFSCHIP.test(root) ? "t" : "d";
  const prefixed = INSEPARABLE_PREFIXES.some((prefix) => base.startsWith(prefix));

  const weakPast = stems.some((stem) => pasts.includes(`${stem}${soft}e`));
  const weakParticiple = stems.some((stem) => {
    const ending = stem.endsWith(soft) ? "" : soft;
    const core = `${stem}${ending}`;
    const wanted = prefixed ? [core, `ge${core}`] : [`ge${core}`];
    return wanted.some((form) => participles.includes(`${particle || ""}${form}`));
  });

  return weakPast && weakParticiple ? "regelmatig" : "onregelmatig";
}

// entry = one verb of the dictionary (see features/lookup.js) -> everything the screen shows
export function buildVerb(entry) {
  const rows = entry.rows.filter((r) => !r.arch && r.form);
  const group = (name) => rows.filter((r) => r.group === name);
  const separable = /sep=yes/.test(entry.partOfSpeech);

  const infinitive = group("infinitief")[0]?.form || entry.lemma;
  const present = readTense(group("tegenwoordige tijd"), separable);
  const past = readTense(group("verleden tijd"), separable);

  // Variants of the participle have the same grammatical code; inflected forms have another one
  const participles = group("voltooid deelwoord");
  const participle = join(participles.filter((r) => r.pos === participles[0]?.pos).map((r) => r.form));

  // "lopend", "lopende" -> "lopend(e)"
  const continuous = unique(group("tegenwoordig deelwoord").map((r) => r.form));
  const presentParticiple = join(
    continuous.filter((f) => !(f.endsWith("e") && continuous.includes(f.slice(0, -1)))).map((f) => (continuous.includes(`${f}e`) ? `${f}(e)` : f)),
  );

  const imperative = splitForms(group("gebiedende wijs"), separable).main;

  const parts = separable ? separableParts(infinitive, present) : "";

  return {
    lemma: entry.lemma,
    gloss: entry.gloss,
    infinitive,
    separable,
    parts,
    transitive: readTransitive(entry),
    regularity: readRegularity(infinitive, parts.split(" + ")[0], present.main[0], past.main[0], participle),
    auxiliaries: readAuxiliaries(entry),
    present,
    past,
    participle,
    presentParticiple,
    imperative: join(imperative),
    subjunctive: join(group("aanvoegende wijs").map((r) => r.form)),
  };
}

// "kun / kan" + "jij" -> "kun / kan jij"; "sta op" -> "sta jij op"
function askJij(forms, tail = "") {
  const heads = [];
  const rests = [];
  forms
    .flatMap((f) => f.split(" / "))
    .forEach((f) => {
      const [head, ...rest] = f.split(" ");
      heads.push(head);
      rests.push(rest.join(" "));
    });
  const rest = [join(rests), tail].filter(Boolean).join(" ");
  return heads.length ? `${join(heads)} jij${rest ? ` ${rest}` : ""}?` : "";
}

// The table of one tense: { blocks: [{ title, forms }], question }
export function buildTense(verb, id) {
  const tense = TENSES.find((t) => t.id === id) || TENSES[1];
  const { infinitive, participle, auxiliaries } = verb;
  const combine = (heads, tail) => heads.map((head) => (head && tail ? `${head} ${tail}` : ""));

  if (tense.kind === "present" || tense.kind === "past") {
    const forms = verb[tense.kind];
    const blocks = [{ title: "zonder hulpwerkwoord", forms: forms.main }];
    if (verb.separable && forms.joined.some(Boolean)) blocks.push({ title: "aaneengeschreven (bijzin)", forms: forms.joined });
    return { tense, blocks, question: askJij(forms.question) };
  }

  if (tense.kind === "future") {
    return {
      tense,
      blocks: [{ title: "met zullen", forms: combine(tense.will, infinitive) }],
      question: askJij([tense.will === ZULLEN ? "zul / zal" : "zou"], infinitive),
    };
  }

  const aux = join(auxiliaries);

  if (tense.kind === "perfect") {
    return {
      tense,
      blocks: auxiliaries.map((name) => ({ title: `met ${name}`, forms: combine(AUXILIARIES[name][tense.time], participle) })),
      question: aux && participle ? askJij(auxiliaries.map((name) => (tense.time === "past" ? AUXILIARIES[name].past[1] : name === "zijn" ? "ben" : "heb")), participle) : "",
    };
  }

  return {
    tense,
    blocks: auxiliaries.map((name) => ({ title: `met ${name}`, forms: combine(tense.will, participle ? `${name} ${participle}` : "") })),
    question: aux && participle ? askJij([tense.will === ZULLEN ? "zul / zal" : "zou"], `${aux} ${participle}`) : "",
  };
}
