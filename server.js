const express=require("express");
const cors=require("cors");
const path=require("path");
const {getDb}=require("./db");
const {getLanguage,dictionaries}=require("./lang/lang_manager");
const app=express();
const PORT=Number(process.env.PORT)||3000;
app.disable("x-powered-by");
app.use(cors());
app.use(express.json({limit:"10mb"}));
app.use((req,res,next)=>{
  res.setHeader("X-4DPlus-Version","1.0.0");
  const v=req.get("X-Mod-Version")||req.get("X-4DPlus-Version");
  if(v&&v!=="1.0.0") res.setHeader("X-4DPlus-Warning","UPDATE_MOD");
  next();
});
app.use(express.static(path.join(__dirname,"public")));
function offline(req,res,next){ if(!getDb()) return res.status(503).json({ok:false,error:"OFFLINE"}); next(); }
app.use("/api/ai",require("./routes/ai"));
app.use("/api",offline);
app.use("/api/player",require("./routes/player"));
app.use("/api/characters",require("./routes/characters"));
app.use("/api/marketplace",require("./routes/marketplace"));
app.use("/api/emotes",require("./routes/emotes"));
app.use("/api/link",require("./routes/link"));
app.get("/api/lang/:code",(req,res)=>{
  const code=getLanguage(req.params.code);
  res.json({ok:true,code,strings:dictionaries[code]});
});
app.get("/health",(req,res)=>res.json({ok:!!getDb(),version:"1.0.0"}));
app.use((req,res)=>res.status(404).json({ok:false,error:"error_not_found"}));
app.use((err,req,res,next)=>{
  if(err&&err.type==="entity.too.large") return res.status(413).json({ok:false,error:"error_invalid"});
  res.status(500).json({ok:false,error:"error_generic"});
});
app.listen(PORT,()=>process.stdout.write(`4D+ website listening on ${PORT}\n`));
