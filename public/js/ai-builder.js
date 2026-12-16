// Website AI Builder client. Text box + buttons only. Website API is the source of truth; this page only shows drafts.
document.addEventListener("DOMContentLoaded", () => {
  const $ = id => document.getElementById(id);
  const STATES = ["idle", "walk", "run", "jump", "sneak", "swim", "fly"];
  const ENDPOINT = { character: "/api/ai/generate-character", emote: "/api/ai/generate-emote", animation: "/api/ai/generate-animation" };
  const fmt = (key, vars = {}) => Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), t(key));
  const lang = () => localStorage.getItem("4dplus_language") || "en";
  let busy = false, variation = 0, draft = null, owned = [];

  $("xuid").value = localStorage.getItem("4dplus_xuid") || "";
  $("prompt").placeholder = t("ai_prompt_placeholder");
  $("defaultState").innerHTML = STATES.map(s => `<option value="${s}"${s === "run" ? " selected" : ""}>${t(s)}</option>`).join("");
  const retranslate = () => { $("prompt").placeholder = t("ai_prompt_placeholder"); $("generate").textContent = t("ai_generate"); if (draft) render(); };
  const langSel = $("language"); if (langSel) langSel.addEventListener("change", () => setTimeout(retranslate, 0));

  async function loadOwned() {
    const x = $("xuid").value.trim(); if (!x) return;
    localStorage.setItem("4dplus_xuid", x);
    try {
      const d = await API.get("/api/player/collection?xuid=" + encodeURIComponent(x));
      owned = d.characters || [];
      $("character").innerHTML = owned.map(c => `<option value="${c.id}"></option>`).join("");
      [...$("character").options].forEach((o, i) => o.textContent = owned[i].name);
    } catch { owned = []; $("character").innerHTML = ""; }
  }
  function syncType() {
    const type = $("type").value;
    $("charWrap").hidden = type !== "animation";
    if (type === "animation") loadOwned();
  }
  $("type").addEventListener("change", syncType);
  $("xuid").addEventListener("change", () => { if ($("type").value === "animation") loadOwned(); });

  function setBusy(on) { busy = on; $("generate").disabled = on; $("regenerate").disabled = on; $("generate").textContent = on ? t("ai_generating") : t("ai_generate"); }
  const status = text => { $("status").textContent = text || ""; };
  function showError(key) {
    $("result").hidden = true; $("errorBox").hidden = false;
    const msg = t(key); $("errorText").textContent = msg === key ? t("error_generic") : msg;
  }

  async function generate(isRegenerate) {
    if (busy) return;
    const type = $("type").value, xuid = $("xuid").value.trim(), prompt = $("prompt").value.trim();
    if (!xuid || !prompt) { status(t("ai_prompt_empty")); return; }
    if (type === "animation" && !$("character").value) { status(t("ai_no_characters")); return; }
    variation = isRegenerate ? variation + 1 : 0;
    const body = { xuid, language: lang(), prompt: isRegenerate ? `${prompt}\nMake it different (attempt ${variation}).` : prompt };
    if (type === "animation") body.characterId = $("character").value;
    $("errorBox").hidden = true; status(""); setBusy(true);
    try {
      const data = await API.request(ENDPOINT[type], { method: "POST", body: JSON.stringify(body) });
      draft = { type, data, characterId: body.characterId }; render();
    } catch (e) { showError(e.message === "error_offline" ? "error_ai_offline" : e.message); }
    finally { setBusy(false); }
  }

  function render() {
    const { type, data } = draft; $("errorBox").hidden = true; $("result").hidden = false;
    const warnings = (data.warnings || []).map(w => t(w)).join(" ");
    $("warnings").textContent = warnings; $("canvas").hidden = type !== "character"; $("defaultBox").hidden = type !== "animation";
    $("edit").hidden = type === "emote";
    if (type === "character") {
      const c = data.character, shown = Object.entries(c.steveVisibility).filter(([, v]) => v).map(([k]) => t(k)).join(", ") || t("ai_none");
      $("resultTitle").textContent = c.name;
      $("summary").textContent = fmt("ai_summary", { name: c.name, blocks: c.blocks.length, animations: c.animations.length, accessory: t(c.isAccessory ? "ai_yes" : "ai_no") }) + "\n" + fmt("ai_visible_parts", { parts: shown });
      $("stats").textContent = fmt("ai_stats", data.optimiser || { merged: 0, hidden: 0 });
      draw(c.blocks);
    } else {
      const item = type === "emote" ? data.emote : data.animation;
      $("resultTitle").textContent = item.name;
      $("summary").textContent = fmt(type === "emote" ? "ai_emote_summary" : "ai_animation_summary", { name: item.name, keyframes: item.keyframes.length }) + (type === "emote" ? "\n" + t("emote_note") : "");
      $("stats").textContent = type === "emote" ? t("emote_note") : t("ai_type_animation");
    }
  }

  // 2D block preview: front view (x/y), farther blocks first. Draws any number of blocks.
  function draw(blocks) {
    const cv = $("canvas"), g = cv.getContext("2d"); g.clearRect(0, 0, cv.width, cv.height);
    if (!blocks.length) return;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const b of blocks) { minX = Math.min(minX, b.x - b.size / 2); maxX = Math.max(maxX, b.x + b.size / 2); minY = Math.min(minY, b.y - b.size / 2); maxY = Math.max(maxY, b.y + b.size / 2); }
    const scale = Math.min((cv.width - 24) / Math.max(0.5, maxX - minX), (cv.height - 24) / Math.max(0.5, maxY - minY));
    for (const b of [...blocks].sort((a, c) => a.z - c.z)) {
      const px = (b.x - b.size / 2 - minX) * scale + 12, py = cv.height - ((b.y + b.size / 2 - minY) * scale + 12), s = b.size * scale;
      g.globalAlpha = b.material === "glass" ? 0.5 : 1; g.fillStyle = b.color; g.fillRect(px, py, s, s);
      g.globalAlpha = 1; g.strokeStyle = "rgba(0,0,0,.35)"; g.strokeRect(px, py, s, s);
    }
  }

  const post = (path, payload) => API.post(path, { xuid: $("xuid").value.trim(), ...payload });
  async function save() {
    if (!draft || busy) return; setBusy(true);
    try {
      let r;
      if (draft.type === "character") r = await post("/api/characters/save", { character: draft.data.character });
      else if (draft.type === "emote") r = await post("/api/emotes/save", { emote: draft.data.emote });
      else {
        const merged = await mergedCharacter(); r = await post("/api/characters/save", { character: merged });
      }
      status(t("ai_saved") + (r.optimizer ? " " + fmt("ai_stats", r.optimizer) : ""));
    } catch (e) { status(t(e.message) === e.message ? t("error_generic") : t(e.message)); }
    finally { setBusy(false); }
  }
  // Animation: add to THAT character only; optionally set ONE default for that character.
  async function mergedCharacter() {
    const d = await API.get("/api/player/collection?xuid=" + encodeURIComponent($("xuid").value.trim()));
    const c = (d.characters || []).find(x => x.id === draft.characterId); if (!c) throw new Error("error_not_owner");
    const anim = draft.data.animation, merged = { ...c, animations: [...c.animations.filter(a => a.id !== anim.id), anim] };
    if ($("setDefault").checked) merged.defaultOverride = { ...c.defaultOverride, [$("defaultState").value]: anim.id };
    return merged;
  }
  async function editInStudio() {
    if (!draft) return;
    let character = draft.data.character;
    if (draft.type === "animation") { try { character = await mergedCharacter(); } catch (e) { return status(t(e.message)); } }
    localStorage.setItem("4dplus_ai_draft", JSON.stringify(character));
    location.href = "/studio-web.html?draft=ai" + (draft.type === "animation" ? "&character=" + encodeURIComponent(draft.characterId) : "");
  }

  $("generate").onclick = () => generate(false);
  $("regenerate").onclick = () => generate(true);
  $("retry").onclick = () => generate(false);
  $("save").onclick = save;
  $("edit").onclick = editInStudio;
  syncType();
});
