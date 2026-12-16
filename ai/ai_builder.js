// 4D+ AI Builder core: prompt -> LLM (1 request) -> validate -> optimiser stats -> JSON for Mod/Website.
// The Website stays the source of truth: nothing here saves, prices or grants ownership.
const { SYSTEM_PROMPT, STEVE_VISIBILITY_TABLE, MODE_INSTRUCTIONS } = require("./ai_prompt");
const { detectLanguage } = require("./ai_lang");
const { validateCharacter, validateEmote, validateAnimation } = require("./ai_validate");

const TIMEOUT_MS = 30000;
class AIError extends Error { constructor(code) { super(code); this.code = code; } }

// Default provider: any OpenAI-compatible chat-completions endpoint.
// Env: AI_API_KEY (required), AI_API_URL, AI_MODEL, AI_MAX_TOKENS (optional; unset = provider default).
async function defaultLLM(fullPrompt) {
  const key = process.env.AI_API_KEY;
  if (!key) throw new AIError("error_ai_no_key");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const body = {
      model: process.env.AI_MODEL || "gpt-4o-mini",
      messages: [{ role: "user", content: fullPrompt }],
      response_format: { type: "json_object" }
    };
    if (process.env.AI_MAX_TOKENS) body.max_tokens = Number(process.env.AI_MAX_TOKENS);
    const res = await fetch(process.env.AI_API_URL || "https://api.openai.com/v1/chat/completions", {
      method: "POST", signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new AIError("error_ai_offline");
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== "string") throw new AIError("error_ai_invalid");
    return text;
  } catch (e) {
    if (e instanceof AIError) throw e;
    throw new AIError("error_ai_offline");
  } finally { clearTimeout(timer); }
}

let llm = defaultLLM;
function setLLM(fn) { llm = typeof fn === "function" ? fn : defaultLLM; } // used by tests

// Required form: SYSTEM_PROMPT + "\nUser prompt: " + userPrompt, with language/mode context in between.
function buildPrompt(mode, userPrompt, language, extra = "") {
  const lang = detectLanguage(userPrompt, language);
  return [
    SYSTEM_PROMPT,
    STEVE_VISIBILITY_TABLE,
    `User language is ${lang.name}.`,
    MODE_INSTRUCTIONS[mode],
    extra,
    "User prompt: " + userPrompt
  ].filter(Boolean).join("\n");
}

async function run(mode, prompt, language, extra) {
  try { return await llm(buildPrompt(mode, prompt, language, extra)); }
  catch (e) { return { __error: e instanceof AIError ? e.code : "error_ai_offline" }; }
}

async function generateCharacter({ xuid, prompt, language }) {
  const out = await run("character", prompt, language);
  if (out && out.__error) return { ok: false, error: out.__error };
  return validateCharacter(out, { prompt, xuid });
}

async function generateEmote({ xuid, prompt, language }) {
  const out = await run("emote", prompt, language);
  if (out && out.__error) return { ok: false, error: out.__error };
  return validateEmote(out, { prompt, xuid });
}

// character = the owner's existing character row (already ownership-checked by the route).
async function generateAnimation({ xuid, prompt, language, character }) {
  const info = `Character: "${character?.name || "Character"}" (${(character?.blocks || []).length} blocks). Animate this character only.`;
  const out = await run("animation", prompt, language, info);
  if (out && out.__error) return { ok: false, error: out.__error };
  const existingIds = (character?.animations || []).map(a => a.id);
  const result = validateAnimation(out, { prompt, existingIds });
  return result.ok ? { ...result, characterId: character?.id } : result;
}

module.exports = { generateCharacter, generateEmote, generateAnimation, setLLM, buildPrompt, AIError };
