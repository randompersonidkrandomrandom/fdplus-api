// Validation for everything the LLM returns. NOTHING from the LLM reaches the Mod/Website un-validated.
// No maximums on blocks, animations or keyframes anywhere in this file.
const { randomBytes } = require("crypto");
const { optimiseStats } = require("./ai_optimiser");

const PARTS = ["head", "body", "arm_left", "arm_right", "leg_left", "leg_right"];
const STATES = ["idle", "walk", "run", "jump", "sneak", "swim", "fly"];
const MATERIALS = ["plastic", "cloth", "metal", "glass", "wood", "glow"];
const FORBIDDEN = ["stats", "damage", "speed", "health", "attack", "reach"];
const MAXIMUMS = ["maxBlocks", "maxAnimations", "maxKeyframes", "maxEmotes", "maxPromptLength"];
const KEYFRAME_PARTS = new Set([...PARTS, "accessory_1"]);

const rid = () => randomBytes(4).toString("hex");
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const isObj = v => v && typeof v === "object" && !Array.isArray(v);

// Step 1: parse. Try raw, then strip fences, then the text between the first "{" and last "}".
function parseLLMJson(text) {
  if (isObj(text)) return text;
  if (typeof text !== "string") return null;
  const attempts = [text.trim(), text.replace(/```(?:json)?/gi, "").trim()];
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a >= 0 && b > a) attempts.push(text.slice(a, b + 1));
  for (const candidate of attempts) {
    try { const v = JSON.parse(candidate); if (isObj(v)) return v; } catch {}
  }
  return null;
}

// Steps 2 + 3: delete stats and maximums anywhere in the tree. Returns true when pay-to-win fields were found.
function strip(node) {
  let payToWin = false;
  if (Array.isArray(node)) { for (const item of node) payToWin = strip(item) || payToWin; return payToWin; }
  if (!isObj(node)) return false;
  for (const k of Object.keys(node)) {
    if (FORBIDDEN.includes(k)) { delete node[k]; payToWin = true; }
    else if (MAXIMUMS.includes(k)) delete node[k];
    else payToWin = strip(node[k]) || payToWin;
  }
  return payToWin;
}

function normalizeColor(c) {
  const s = String(c || "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) return ("#" + [...s.slice(1)].map(x => x + x).join("")).toUpperCase();
  return "#FFFFFF";
}

// Step 7: blocks. Length is never limited.
function normalizeBlocks(blocks) {
  if (!Array.isArray(blocks)) return [];
  return blocks.filter(isObj).map(b => ({
    x: Math.round(num(b.x)), y: Math.round(num(b.y)), z: Math.round(num(b.z)),
    size: Math.min(2, Math.max(0.1, num(b.size, 1))),
    color: normalizeColor(b.color),
    material: MATERIALS.includes(b.material) ? b.material : "plastic"
  }));
}

function normalizeKeyframes(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const k of list) {
    if (!isObj(k)) continue;
    let part = String(k.part ?? "body").trim().toLowerCase();
    let blockIndex = null;
    const blockMatch = /^(?:block[_ ]?)?(\d+)$/.exec(part);
    if (blockMatch) { part = "block"; blockIndex = Number(blockMatch[1]); }
    else if (!KEYFRAME_PARTS.has(part) && part !== "block") part = "body";
    if (part === "block" && blockIndex === null && Number.isInteger(k.blockIndex)) blockIndex = k.blockIndex;
    const vec = (v) => Array.isArray(v) ? [0, 1, 2].map(i => num(v[i])) : [0, 0, 0];
    const frame = { time: Math.max(0, num(k.time)), part, rotation: vec(k.rotation), position: vec(k.position) };
    if (part === "block") frame.blockIndex = blockIndex ?? 0;
    out.push(frame);
  }
  return out.sort((a, b) => a.time - b.time);
}

function slug(s) { return String(s || "anim").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 24) || "anim"; }

function normalizeAnimations(list, taken = new Set()) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const a of list) {
    if (!isObj(a)) continue;
    const name = String(a.name || "Animation").trim() || "Animation";
    let id = typeof a.id === "string" && a.id.trim() ? a.id.trim() : `anim_${slug(name)}`;
    while (taken.has(id)) id = `anim_${slug(name)}_${rid()}`;
    taken.add(id);
    out.push({ id, name, keyframes: normalizeKeyframes(a.keyframes) });
  }
  return out;
}

const ALL = v => Object.fromEntries(PARTS.map(p => [p, v]));
// Steps 4 + Section 7: guess Steve Visibility. true = Steve part stays visible.
function guessVisibility(character, prompt) {
  const p = String(prompt || "").toLowerCase();
  if (character.isAccessory) return ALL(false);
  if (/\b(hat|topi|cap|helmet|helm)\b/.test(p)) return { ...ALL(true), head: false };
  if (/\b(shirt|baju|jacket|jaket|kaos)\b/.test(p)) return { ...ALL(true), body: false };
  if (/\b(pants|celana|trousers|shorts)\b/.test(p)) return { ...ALL(true), leg_left: false, leg_right: false };
  if (character.blocks.length > 20) return ALL(false);
  return ALL(true);
}

function fixVisibility(raw, character, prompt) {
  if (character.isAccessory) return ALL(false);
  if (!isObj(raw)) return guessVisibility(character, prompt);
  return Object.fromEntries(PARTS.map(p => [p, typeof raw[p] === "boolean" ? raw[p] : true]));
}

// Step 5: defaults are per-character. Unknown ids, emote ids and other characters' ids become null.
function fixDefaults(raw, animations) {
  const ids = new Set(animations.map(a => a.id));
  const src = isObj(raw) ? raw : {};
  return Object.fromEntries(STATES.map(s => [s, typeof src[s] === "string" && ids.has(src[s]) ? src[s] : null]));
}

function failInvalid() { return { ok: false, error: "error_ai_invalid" }; }

function validateCharacter(llmOutput, ctx = {}) {
  const raw = parseLLMJson(llmOutput);
  if (!raw) return failInvalid();
  const warnings = [];
  if (strip(raw)) warnings.push("no_pay_to_win");
  const prompt = ctx.prompt || "";
  const isAccessory = typeof raw.isAccessory === "boolean" ? raw.isAccessory : /\b(sword|pedang|accessory|aksesori|aksesoris)\b/i.test(prompt);
  const blocks = normalizeBlocks(raw.blocks);
  const animations = normalizeAnimations(raw.animations);
  const character = {
    id: `temp_ai_${Date.now()}_${rid()}`,
    name: String(raw.name || "").trim() || String(prompt).trim().slice(0, 40) || "AI Character",
    blocks, animations,
    steveVisibility: {}, defaultOverride: {},
    isAccessory,
    accessorySlot: null,      // the user picks slot 1-32 later
    price: 0,                 // AI never decides price
    isPublic: false
  };
  character.steveVisibility = fixVisibility(raw.steveVisibility, character, prompt);
  character.defaultOverride = fixDefaults(raw.defaultOverride, animations);
  if (!blocks.length) warnings.push("ai_empty_result");
  return { ok: true, character, optimiser: optimiseStats(character), warnings };
}

function validateEmote(llmOutput, ctx = {}) {
  const raw = parseLLMJson(llmOutput);
  if (!raw) return failInvalid();
  const warnings = [];
  if (strip(raw)) warnings.push("no_pay_to_win");
  // Step 6: an emote is only { name, keyframes } (+ owner). Account level: no characterId, blocks, visibility or defaults.
  const keyframes = normalizeKeyframes(raw.keyframes);
  const name = String(raw.name || "").trim() || String(ctx.prompt || "").trim().slice(0, 40) || "AI Emote";
  const emote = { id: `temp_emote_${Date.now()}_${rid()}`, ownerId: ctx.xuid || null, name, keyframes, isEmote: true };
  if (!keyframes.length) warnings.push("ai_empty_result");
  return { ok: true, emote, warnings };
}

function validateAnimation(llmOutput, ctx = {}) {
  let raw = parseLLMJson(llmOutput);
  if (!raw) return failInvalid();
  if (!raw.keyframes && Array.isArray(raw.animations) && raw.animations[0]) raw = raw.animations[0]; // tolerate a wrapped animation
  const warnings = [];
  if (strip(raw)) warnings.push("no_pay_to_win");
  const taken = new Set(ctx.existingIds || []);
  const [animation] = normalizeAnimations([{ id: raw.id, name: raw.name || String(ctx.prompt || "").slice(0, 40), keyframes: raw.keyframes }], taken);
  if (!animation.keyframes.length) warnings.push("ai_empty_result");
  return { ok: true, animation, warnings };
}

module.exports = { parseLLMJson, validateCharacter, validateEmote, validateAnimation, PARTS, STATES };
