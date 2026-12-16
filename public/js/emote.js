// Account-level emote client helpers. Emotes are never attached to a character.
window.EmoteAPI = {
  async list(xuid) {
    return API.get("/api/emotes/list?xuid=" + encodeURIComponent(xuid));
  },
  async use(xuid, emoteId) {
    return API.post("/api/emotes/use", { xuid, emoteId });
  },
  async save(xuid, emote) {
    return API.post("/api/emotes/save", { xuid, emote });
  }
};
