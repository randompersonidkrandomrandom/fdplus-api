// Language handling for the AI Builder. Never rejects a prompt because of its language.
const ID_WORDS = /\b(buatkan|buat|bikin|aku|saya|dengan|yang|dan|naga|topi|baju|celana|pedang|kucing|robot|warna|kuning|merah|biru|hijau|menari|tari|lari|jalan|lucu|untuk|tolong|jadi|kepala|tangan|kaki|sayap|ekor|besar|kecil|keren)\b/gi;
const EN_WORDS = /\b(make|me|with|the|and|a|an|dragon|hat|shirt|pants|sword|cat|color|yellow|red|blue|green|dance|run|walk|funny|please|cool|big|small|wings|tail)\b/gi;

function normalizeLanguageCode(language) {
  const raw = String(language || "").trim().toLowerCase().replace("_", "-");
  if (!raw) return "en";
  if (raw === "indonesian" || raw === "bahasa indonesia") return "id";
  if (raw === "english") return "en";
  return raw.split("-")[0].slice(0, 12);
}

function languageName(code) {
  const known = { en: "English", id: "Indonesian" };
  if (known[code]) return known[code];
  try { return new Intl.DisplayNames(["en"], { type: "language" }).of(code) || "English"; } catch { return "English"; }
}

// Returns { code, name }. Prompt wording wins when it is clearly Indonesian or English; otherwise the UI language.
function detectLanguage(prompt, uiLanguage) {
  const text = String(prompt || "");
  const idHits = (text.match(ID_WORDS) || []).length;
  const enHits = (text.match(EN_WORDS) || []).length;
  let code = normalizeLanguageCode(uiLanguage);
  if (idHits > enHits) code = "id";
  else if (enHits > idHits && idHits === 0) code = "en";
  return { code, name: languageName(code) };
}

module.exports = { detectLanguage, normalizeLanguageCode, languageName };
