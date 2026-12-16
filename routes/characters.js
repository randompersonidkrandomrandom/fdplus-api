const express=require("express");
const {randomUUID}=require("crypto");
const {getDb}=require("../db");
const {optimize}=require("../optimizer");
const router=express.Router();
const parts=["head","body","arm_left","arm_right","leg_left","leg_right"];
const states=["idle","walk","run","jump","sneak","swim","fly"];
function safeJson(v,f){return JSON.stringify(v===undefined?f:v);}
function cleanCharacter(input) {
  const c={...input};
  for(const k of ["stats","damage","speed","health","attack","reach","maxBlocks","maxAnimations"]) delete c[k];
  c.blocks=Array.isArray(c.blocks)?c.blocks:[];
  c.animations=Array.isArray(c.animations)?c.animations:[];
  c.blocks=c.blocks.map(b=>({x:Number(b.x)||0,y:Number(b.y)||0,z:Number(b.z)||0,size:Number(b.size)||1,color:/^#[0-9a-fA-F]{6}$/.test(b.color||"")?b.color:"#FFFFFF",material:["plastic","cloth","metal","glass","wood","glow"].includes(b.material)?b.material:"plastic"}));
  const vis=c.steveVisibility||{};
  c.steveVisibility=Object.fromEntries(parts.map(p=>[p,typeof vis[p]==="boolean"?vis[p]:true]));
  const ids=new Set(c.animations.map(a=>a.id));
  const defaults=c.defaultOverride||{};
  c.defaultOverride=Object.fromEntries(states.map(s=>[s,ids.has(defaults[s])?defaults[s]:null]));
  c.isAccessory=!!c.isAccessory;
  if(c.isAccessory) c.steveVisibility=Object.fromEntries(parts.map(p=>[p,false]));
  c.accessorySlot=c.isAccessory && Number.isInteger(c.accessorySlot) && c.accessorySlot>=1 && c.accessorySlot<=32 ? c.accessorySlot : null;
  c.price=Math.max(0,Math.floor(Number(c.price)||0));
  c.isPublic=!!c.isPublic;
  return c;
}
router.post("/save",(req,res)=>{
  try {
    const {xuid,character}=req.body||{};
    if(typeof xuid!=="string"||!xuid||!character||typeof character!=="object"||!Array.isArray(character.blocks)||!Array.isArray(character.animations)) return res.status(400).json({ok:false,error:"error_invalid"});
    const db=getDb(); db.prepare("INSERT OR IGNORE INTO players(xuid,createdAt) VALUES(?,?)").run(xuid,Date.now());
    const c=cleanCharacter(character), id=typeof c.id==="string"&&c.id.startsWith("temp_")?randomUUID():((typeof c.id==="string"&&c.id)||randomUUID());
    const old=db.prepare("SELECT ownerXuid FROM characters WHERE id=?").get(id);
    if(old&&old.ownerXuid!==xuid) return res.status(403).json({ok:false,error:"error_not_owner"});
    const stats=optimize(c), now=Date.now();
    db.prepare(`INSERT INTO characters(id,ownerXuid,name,blocksJson,animationsJson,steveVisibilityJson,defaultOverrideJson,isAccessory,accessorySlot,price,isPublic,optimizerMerged,optimizerHidden,createdAt,updatedAt)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name,blocksJson=excluded.blocksJson,animationsJson=excluded.animationsJson,steveVisibilityJson=excluded.steveVisibilityJson,defaultOverrideJson=excluded.defaultOverrideJson,isAccessory=excluded.isAccessory,accessorySlot=excluded.accessorySlot,price=excluded.price,isPublic=excluded.isPublic,optimizerMerged=excluded.optimizerMerged,optimizerHidden=excluded.optimizerHidden,updatedAt=excluded.updatedAt`)
      .run(id,xuid,String(c.name||"Untitled"),safeJson(c.blocks,[]),safeJson(c.animations,[]),safeJson(c.steveVisibility,{}),safeJson(c.defaultOverride,{}),c.isAccessory?1:0,c.accessorySlot,c.price,c.isPublic?1:0,stats.merged,stats.hidden,now,now);
    res.json({ok:true,character:{...c,id,ownerXuid:xuid},optimizer:stats,warnings:["stats","damage","speed","health","attack","reach"].some(k=>Object.prototype.hasOwnProperty.call(character,k))?["no_pay_to_win"]:[]});
  } catch { res.status(503).json({ok:false,error:"error_offline"}); }
});
router.post("/publish",(req,res)=>{
  try {
    const {xuid,characterId}=req.body||{};
    if(typeof xuid!=="string"||!xuid||typeof characterId!=="string") return res.status(400).json({ok:false,error:"error_invalid"});
    const db=getDb(), c=db.prepare("SELECT * FROM characters WHERE id=? AND ownerXuid=?").get(characterId,xuid);
    if(!c) return res.status(403).json({ok:false,error:"error_not_owner"});
    const tx=db.transaction(()=>{
      db.prepare("UPDATE characters SET isPublic=1,updatedAt=? WHERE id=?").run(Date.now(),characterId);
      db.prepare("INSERT INTO marketplace_items(id,characterId,sellerXuid,price,isActive,createdAt) VALUES(?,?,?,?,1,?) ON CONFLICT(id) DO NOTHING")
        .run(randomUUID(),characterId,xuid,c.price,Date.now());
    }); tx();
    res.json({ok:true,characterId,isPublic:true});
  } catch { res.status(503).json({ok:false,error:"error_offline"}); }
});
module.exports=router;
