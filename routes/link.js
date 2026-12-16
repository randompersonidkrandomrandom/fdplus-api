const express=require("express");
const {getDb}=require("../db");
const router=express.Router();
router.post("/verify",(req,res)=>{
  try {
    const {code,xuid}=req.body||{};
    if(typeof code!=="string"||typeof xuid!=="string"||!code||!xuid) return res.status(400).json({ok:false,error:"error_invalid"});
    const db=getDb(), row=db.prepare("SELECT xuid,expiresAt FROM link_codes WHERE code=?").get(code);
    if(!row) return res.status(404).json({ok:false,error:"error_link_invalid"});
    if(row.expiresAt<Date.now()) { db.prepare("DELETE FROM link_codes WHERE code=?").run(code); return res.status(400).json({ok:false,error:"error_link_expired"}); }
    if(row.xuid!==xuid) return res.status(403).json({ok:false,error:"error_link_invalid"});
    const tx=db.transaction(()=>{
      db.prepare("UPDATE players SET linkedAt=?,linkCode=NULL,linkCodeExpires=NULL WHERE xuid=?").run(Date.now(),xuid);
      db.prepare("DELETE FROM link_codes WHERE code=?").run(code);
    }); tx();
    res.json({ok:true,xuid,linked:true});
  } catch { res.status(503).json({ok:false,error:"error_offline"}); }
});
module.exports=router;
