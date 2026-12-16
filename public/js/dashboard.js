document.addEventListener("DOMContentLoaded",()=>{
 const xuid=document.getElementById("xuid"),load=document.getElementById("load");
 if(load) load.onclick=async()=>{
  const id=xuid.value.trim(), status=document.getElementById("status"); if(!id)return;
  try{
   const d=await API.get("/api/player/collection?xuid="+encodeURIComponent(id));
   const me=await API.get("/api/player/me?xuid="+encodeURIComponent(id));
   const chars=document.getElementById("characters"), emotes=document.getElementById("emotes");
   if(chars) chars.innerHTML=d.characters.map(c=>`<article class="card"><h3>${escapeHtml(c.name)}</h3><p>${c.blocks.length} blocks · ${c.animations.length} animations</p><p class="small">Steve visibility saved per character</p><button data-equip="${c.id}">${t("equip")}</button> <a class="button secondary" href="/studio-web.html?character=${encodeURIComponent(c.id)}">${t("edit")}</a></article>`).join("")||`<p>${t("empty")}</p>`;
   if(emotes) emotes.innerHTML=d.emotes.map(e=>`<article class="card"><h3>${escapeHtml(e.name)}</h3><p>${e.keyframes.length} keyframes</p><p class="small">${t("emote_note")}</p></article>`).join("")||`<p>${t("empty")}</p>`;
   const coins=document.getElementById("coins"); if(coins)coins.textContent=me.player.coins+" "+t("coins");
   chars?.querySelectorAll("[data-equip]").forEach(b=>b.onclick=async()=>{try{await API.post("/api/player/equip",{xuid:id,characterId:b.dataset.equip});b.textContent="Equipped";}catch(e){alert(e.message)}});
  }catch(e){if(status)status.textContent=e.message;else alert(e.message)}
 };
});
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
