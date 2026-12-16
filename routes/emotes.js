const express=require("express");
const {randomUUID}=require("crypto");
const {getDb}=require("../db");
const router=express.Router();
router.get("/list",(req,res)=>{
  try {
    const xuid=String(req.query.xuid||"").trim(); if(!xuid) return res.status(400).json({ok:false,error:"error_invalid"});
    const rows=getDb().prepare("SELECT id,ownerXuid,name,keyframesJson,isPublic,createdAt FROM emotes WHERE ownerXuid=? ORDER BY createdAt DESC").all(xuid);
    res.json({ok:true,emotes:rows.map(e=>({id:e.id,ownerXuid:e.ownerXuid,name:e.name,keyframes:JSON.parse(e.keyframesJson||"[]"),isPublic:!!e.isPublic,createdAt:e.createdAt}))});
  } catch { res.status(503).json({ok:false,error:"error_offline"}); }
});
router.post("/save",(req,res)=>{
  try {
    const {xuid,emote}=req.body||{};
    if(typeof xuid!=="string"||!xuid||!emote||typeof emote!=="object"||!Array.isArray(emote.keyframes)) return res.status(400).json({ok:false,error:"error_invalid"});
    const clean={...emote}; for(const k of ["characterId","blocks","steveVisibility","defaultOverride","stats","damage","speed","health"]) delete clean[k];
    const id=typeof clean.id==="string"&&!clean.id.startsWith("temp_")?clean.id:randomUUID(), now=Date.now(), db=getDb();
    const old=db.prepare("SELECT ownerXuid FROM emotes WHERE id=?").get(id);
    if(old&&old.ownerXuid!==xuid) return res.status(403).json({ok:false,error:"error_not_owner"});
    db.prepare("INSERT OR IGNORE INTO players(xuid,createdAt) VALUES(?,?)").run(xuid,now);
    db.prepare("INSERT INTO emotes(id,ownerXuid,name,keyframesJson,isPublic,createdAt) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,keyframesJson=excluded.keyframesJson,isPublic=excluded.isPublic")
      .run(id,xuid,String(clean.name||"Untitled Emote"),JSON.stringify(clean.keyframes),clean.isPublic?1:0,now);
    res.json({ok:true,emote:{id,ownerId:xuid,name:String(clean.name||"Untitled Emote"),keyframes:clean.keyframes,isEmote:true},warnings:[]});
  } catch { res.status(503).json({ok:false,error:"error_offline"}); }
});
router.post("/use",(req,res)=>{
  try {
    const {xuid,emoteId}=req.body||{};
    if(typeof xuid!=="string"||!xuid||typeof emoteId!=="string") return res.status(400).json({ok:false,error:"error_invalid"});
    const emote=getDb().prepare("SELECT id,name,keyframesJson FROM emotes WHERE id=? AND ownerXuid=?").get(emoteId,xuid);
    if(!emote) return res.status(403).json({ok:false,error:"error_not_owner"});
    res.json({ok:true,emote:{id:emote.id,name:emote.name,keyframes:JSON.parse(emote.keyframesJson||"[]"),isEmote:true}});
  } catch { res.status(503).json({ok:false,error:"error_offline"}); }
});
module.exports=router;
