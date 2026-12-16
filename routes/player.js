const express = require("express");
const { randomInt } = require("crypto");
const { getDb } = require("../db");
const { getLanguage } = require("../lang/lang_manager");
const router = express.Router();
const now = () => Date.now();

function ensurePlayer(xuid) {
  const db = getDb();
  let p = db.prepare("SELECT * FROM players WHERE xuid=?").get(xuid);
  if (!p) {
    db.prepare("INSERT INTO players(xuid, createdAt) VALUES(?,?)").run(xuid, now());
    p = db.prepare("SELECT * FROM players WHERE xuid=?").get(xuid);
  }
  return p;
}
function parseJson(s, fallback) { try { return JSON.parse(s); } catch { return fallback; } }
function publicCharacter(row) {
  return {
    id: row.id, ownerXuid: row.ownerXuid, name: row.name,
    blocks: parseJson(row.blocksJson, []), animations: parseJson(row.animationsJson, []),
    steveVisibility: parseJson(row.steveVisibilityJson, {}),
    defaultOverride: parseJson(row.defaultOverrideJson, {}),
    isAccessory: !!row.isAccessory, accessorySlot: row.accessorySlot,
    price: row.price, isPublic: !!row.isPublic,
    optimizer: { merged: row.optimizerMerged, hidden: row.optimizerHidden }
  };
}
router.get("/me", (req, res) => {
  try {
    const xuid = String(req.query.xuid || "").trim();
    if (!xuid) return res.status(400).json({ok:false,error:"error_invalid"});
    const p = ensurePlayer(xuid);
    const emotes = getDb().prepare("SELECT id,name,keyframesJson,isPublic FROM emotes WHERE ownerXuid=?").all(xuid)
      .map(e => ({id:e.id,name:e.name,keyframes:parseJson(e.keyframesJson,[]),isPublic:!!e.isPublic}));
    res.json({ok:true, player:{xuid:p.xuid,username:p.username,language:p.language,equippedCharacterId:p.equippedCharacterId,coins:p.coins,ownedEmotes:emotes}});
  } catch { res.status(503).json({ok:false,error:"error_offline"}); }
});
router.get("/collection", (req, res) => {
  try {
    const xuid = String(req.query.xuid || "").trim();
    if (!xuid) return res.status(400).json({ok:false,error:"error_invalid"});
    ensurePlayer(xuid);
    const db = getDb();
    const chars = db.prepare(`
      SELECT c.* FROM characters c WHERE c.ownerXuid=?
      UNION
      SELECT c.* FROM characters c JOIN ownership o ON o.itemId=c.id AND o.itemType='character' WHERE o.xuid=?
      ORDER BY updatedAt DESC
    `).all(xuid,xuid).map(publicCharacter);
    const emotes = db.prepare("SELECT id,ownerXuid,name,keyframesJson,isPublic,createdAt FROM emotes WHERE ownerXuid=? ORDER BY createdAt DESC").all(xuid)
      .map(e => ({id:e.id,ownerXuid:e.ownerXuid,name:e.name,keyframes:parseJson(e.keyframesJson,[]),isPublic:!!e.isPublic,createdAt:e.createdAt}));
    res.json({ok:true,characters:chars,emotes});
  } catch { res.status(503).json({ok:false,error:"error_offline"}); }
});
router.post("/equip", (req,res) => {
  try {
    const {xuid,characterId}=req.body||{};
    if (typeof xuid!=="string" || !xuid || typeof characterId!=="string" || !characterId) return res.status(400).json({ok:false,error:"error_invalid"});
    const db=getDb(); ensurePlayer(xuid);
    const c=db.prepare("SELECT id,isAccessory FROM characters WHERE id=? AND ownerXuid=?").get(characterId,xuid);
    if (!c || c.isAccessory) return res.status(403).json({ok:false,error:"error_not_owner"});
    db.prepare("UPDATE players SET equippedCharacterId=? WHERE xuid=?").run(characterId,xuid);
    res.json({ok:true,equippedCharacterId:characterId});
  } catch { res.status(503).json({ok:false,error:"error_offline"}); }
});
router.post("/unequip", (req,res) => {
  try {
    const {xuid}=req.body||{};
    if (typeof xuid!=="string" || !xuid) return res.status(400).json({ok:false,error:"error_invalid"});
    ensurePlayer(xuid); getDb().prepare("UPDATE players SET equippedCharacterId=NULL WHERE xuid=?").run(xuid);
    res.json({ok:true,equippedCharacterId:null});
  } catch { res.status(503).json({ok:false,error:"error_offline"}); }
});
router.post("/language", (req,res) => {
  try {
    const {xuid,language}=req.body||{};
    if (typeof xuid!=="string" || !xuid || !["en","id"].includes(language)) return res.status(400).json({ok:false,error:"error_invalid"});
    ensurePlayer(xuid); getDb().prepare("UPDATE players SET language=? WHERE xuid=?").run(getLanguage(language),xuid);
    res.json({ok:true,language:getLanguage(language)});
  } catch { res.status(503).json({ok:false,error:"error_offline"}); }
});
router.get("/link-code", (req,res) => {
  try {
    const xuid=String(req.query.xuid||"").trim();
    if(!xuid) return res.status(400).json({ok:false,error:"error_invalid"});
    ensurePlayer(xuid);
    const code=String(randomInt(0,1000000)).padStart(6,"0"), expiresAt=now()+5*60*1000, db=getDb();
    const tx=db.transaction(()=>{
      db.prepare("DELETE FROM link_codes WHERE xuid=?").run(xuid);
      db.prepare("INSERT INTO link_codes(code,xuid,expiresAt) VALUES(?,?,?)").run(code,xuid,expiresAt);
      db.prepare("UPDATE players SET linkCode=?,linkCodeExpires=? WHERE xuid=?").run(code,expiresAt,xuid);
    }); tx();
    res.json({ok:true,code,expiresAt});
  } catch { res.status(503).json({ok:false,error:"error_offline"}); }
});
module.exports = router;
