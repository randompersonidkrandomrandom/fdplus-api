document.addEventListener("DOMContentLoaded",()=>{
 const parts=["head","body","arm_left","arm_right","leg_left","leg_right"],states=["idle","walk","run","jump","sneak","swim","fly"];
 const vis=document.getElementById("visibility"),defs=document.getElementById("defaults");
 vis.innerHTML=parts.map(p=>`<label><input type="checkbox" data-part="${p}" checked><span>${t(p)}</span></label>`).join("");
 defs.innerHTML=states.map(s=>`<label>${t(s)}<select data-state="${s}"><option value="">Vanilla</option></select></label>`).join("");
 document.getElementById("showAll").onclick=()=>vis.querySelectorAll("input").forEach(i=>i.checked=true);
 document.getElementById("hideAll").onclick=()=>vis.querySelectorAll("input").forEach(i=>i.checked=false);
 const params=new URLSearchParams(location.search), characterId=params.get("character");

 if(params.get("draft")==="ai"){try{
  const c=JSON.parse(localStorage.getItem("4dplus_ai_draft")||"null");
  if(c){document.getElementById("name").value=c.name||"";document.getElementById("blocks").value=JSON.stringify(c.blocks||[],null,2);document.getElementById("animations").value=JSON.stringify(c.animations||[],null,2);
   parts.forEach(p=>vis.querySelector(`[data-part="${p}"]`).checked=c.steveVisibility?c.steveVisibility[p]!==false:true);
   states.forEach(s=>{const sel=defs.querySelector(`[data-state="${s}"]`);(c.animations||[]).forEach(a=>sel.add(new Option(a.name,a.id)));sel.value=(c.defaultOverride&&c.defaultOverride[s])||"";});
   localStorage.removeItem("4dplus_ai_draft");window.__aiDraft=true;}
 }catch{}}
 async function load(){
  if(window.__aiDraft)return;
  const x=document.getElementById("xuid").value.trim(); if(!x||!characterId)return;
  try{const d=await API.get("/api/player/collection?xuid="+encodeURIComponent(x)),c=d.characters.find(c=>c.id===characterId);if(!c)return;
   document.getElementById("name").value=c.name;document.getElementById("blocks").value=JSON.stringify(c.blocks,null,2);document.getElementById("animations").value=JSON.stringify(c.animations,null,2);
   parts.forEach(p=>vis.querySelector(`[data-part="${p}"]`).checked=!!c.steveVisibility[p]);
   states.forEach(s=>{const sel=defs.querySelector(`[data-state="${s}"]`);c.animations.forEach(a=>sel.add(new Option(a.name,a.id)));sel.value=c.defaultOverride[s]||"";});
  }catch(e){document.getElementById("status").textContent=e.message;}
 }
 document.getElementById("xuid").addEventListener("change",load);
 document.getElementById("save").onclick=async()=>{
  const status=document.getElementById("status");try{
   const xuid=document.getElementById("xuid").value.trim(),blocks=JSON.parse(document.getElementById("blocks").value),animations=JSON.parse(document.getElementById("animations").value);
   const steveVisibility=Object.fromEntries(parts.map(p=>[p,vis.querySelector(`[data-part="${p}"]`).checked]));
   const defaultOverride=Object.fromEntries(states.map(s=>[s,defs.querySelector(`[data-state="${s}"]`).value||null]));
   const result=await API.post("/api/characters/save",{xuid,character:{id:characterId||undefined,name:document.getElementById("name").value,blocks,animations,steveVisibility,defaultOverride,isAccessory:false,accessorySlot:null,price:0,isPublic:false}});
   status.textContent=t("saved")+" Optimised: Merged "+result.optimizer.merged+", Hid "+result.optimizer.hidden+".";
  }catch(e){status.textContent=e.message;}
 };
});
