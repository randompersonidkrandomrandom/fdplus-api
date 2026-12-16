const express = require("express");
const { getDb } = require("../db");
const ai = require("../ai/ai_builder");
const router = express.Router();

// One AI request per Generate click: a player can only have one request in flight.
const busy = new Set();
const STATUS = { error_ai_no_key: 503, error_ai_offline: 503, error_ai_invalid: 502, error_ai_busy: 429, error_not_owner: 403, error_offline: 503, error_invalid: 400 };
const fail = (res, error) => res.status(STATUS[error] || 500).json({ ok: false, error });

function readInput(req) {
  const { xuid, prompt, language, characterId } = req.body || {};
  if (typeof xuid !== "string" || !xuid.trim() || typeof prompt !== "string" || !prompt.trim()) return null;
  return { xuid: xuid.trim(), prompt, language: typeof language === "string" ? language : "en", characterId };
}

function handler(work) {
  return async (req, res) => {
    const input = readInput(req);
    if (!input) return fail(res, "error_invalid");
    if (busy.has(input.xuid)) return fail(res, "error_ai_busy");
    busy.add(input.xuid);
    try {
      const result = await work(input);
      if (result.error) return fail(res, result.error);
      return res.json(result);
    } catch { return fail(res, "error_ai_offline"); }
    finally { busy.delete(input.xuid); }
  };
}

router.post("/generate-character", handler(input => ai.generateCharacter(input)));
router.post("/generate-emote", handler(input => ai.generateEmote(input)));
router.post("/generate-animation", handler(async input => {
  if (typeof input.characterId !== "string" || !input.characterId) return { error: "error_invalid" };
  const db = getDb();
  if (!db) return { error: "error_offline" };
  const row = db.prepare("SELECT id,name,blocksJson,animationsJson FROM characters WHERE id=? AND ownerXuid=?").get(input.characterId, input.xuid);
  if (!row) return { error: "error_not_owner" }; // animations belong to ONE character the player owns
  const parse = (s) => { try { return JSON.parse(s || "[]"); } catch { return []; } };
  const character = { id: row.id, name: row.name, blocks: parse(row.blocksJson), animations: parse(row.animationsJson) };
  return ai.generateAnimation({ ...input, character });
}));

module.exports = router;
