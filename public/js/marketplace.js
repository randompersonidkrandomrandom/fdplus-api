document.addEventListener("DOMContentLoaded",()=>{
 const load=async()=>{const x=document.getElementById("xuid").value.trim(),box=document.getElementById("items"),status=document.getElementById("status");try{
  const d=await API.get("/api/marketplace/list?lang="+(localStorage.getItem("4dplus_language")||"en"));
  box.innerHTML=d.items.map(i=>`<article class="card"><h3>${esc(i.name)}</h3><p>${t("price")}: ${i.price} · ${t("seller")}: ${esc(i.sellerXuid)}</p><button data-buy="${i.id}">${t("buy")}</button></article>`).join("")||`<p>${t("empty")}</p>`;
  box.querySelectorAll("[data-buy]").forEach(b=>b.onclick=async()=>{try{await API.post("/api/marketplace/buy",{xuid:x,characterId:b.dataset.buy});status.textContent="Purchase complete."}catch(e){status.textContent=e.message}});
 }catch(e){status.textContent=e.message}};
 document.getElementById("load").onclick=load;load();
});
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
