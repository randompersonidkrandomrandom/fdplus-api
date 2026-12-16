const express=require("express");
const {getDb}=require("../db");
const router=express.Router();
router.get("/list",(req,res)=>{
  try {
    const rows=getDb().prepare(`SELECT m.id AS marketId,m.characterId,m.sellerXuid,m.price,c.name,c.blocksJson,c.animationsJson,c.steveVisibilityJson,c.defaultOverrideJson
      FROM marketplace_items m JOIN characters c ON c.id=m.characterId WHERE m.isActive=1 AND c.isPublic=1 ORDER BY m.createdAt DESC`).all();
    res.json({ok:true,items:rows.map(r=>({id:r.characterId,marketId:r.marketId,name:r.name,sellerXuid:r.sellerXuid,price:r.price,preview:{blocks:JSON.parse(r.blocksJson||"[]"),animations:JSON.parse(r.animationsJson||"[]"),steveVisibility:JSON.parse(r.steveVisibilityJson||"{}"),defaultOverride:JSON.parse(r.defaultOverrideJson||"{}")}}))});
  } catch { res.status(503).json({ok:false,error:"error_offline"}); }
});
router.post("/buy",(req,res)=>{
  try {
    const {xuid,characterId}=req.body||{};
    if(typeof xuid!=="string"||!xuid||typeof characterId!=="string"||!characterId) return res.status(400).json({ok:false,error:"error_invalid"});
    const db=getDb(); db.prepare("INSERT OR IGNORE INTO players(xuid,createdAt) VALUES(?,?)").run(xuid,Date.now());
    const item=db.prepare("SELECT m.price,m.sellerXuid FROM marketplace_items m JOIN characters c ON c.id=m.characterId WHERE m.characterId=? AND m.isActive=1 AND c.isPublic=1").get(characterId);
    if(!item) return res.status(404).json({ok:false,error:"error_not_found"});
    if(item.sellerXuid===xuid) return res.status(400).json({ok:false,error:"error_already_owned"});
    const exists=db.prepare("SELECT 1 FROM ownership WHERE xuid=? AND itemId=? AND itemType='character'").get(xuid,characterId);
    if(exists) return res.status(409).json({ok:false,error:"error_already_owned"});
    const tx=db.transaction(()=>{
      const p=db.prepare("SELECT coins FROM players WHERE xuid=?").get(xuid);
      if(!p||p.coins<item.price) throw new Error("NOT_ENOUGH");
      db.prepare("UPDATE players SET coins=coins-? WHERE xuid=?").run(item.price,xuid);
      db.prepare("INSERT INTO ownership(xuid,itemId,itemType,boughtAt) VALUES(?,?,'character',?)").run(xuid,characterId,Date.now());
    });
    try { tx(); } catch(e) { if(e.message==="NOT_ENOUGH") return res.status(400).json({ok:false,error:"error_not_enough_coins"}); throw e; }
    res.json({ok:true,characterId,price:item.price});
  } catch { res.status(503).json({ok:false,error:"error_offline"}); }
});
module.exports=router;
