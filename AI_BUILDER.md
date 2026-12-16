# 4D+ AI Builder V1 - API

All endpoints are POST, JSON body (`express.json({limit:"10mb"})`), headers `X-Mod-Version: 1.0.0` / `X-4DPlus-Version: 1.0.0`.
Only one AI request per player at a time. LLM timeout 30 s. Nothing is saved by these endpoints; saving uses the existing
`/api/characters/save` and `/api/emotes/save`.

| Endpoint | Body | Success |
|---|---|---|
| `/api/ai/generate-character` | `{ xuid, prompt, language }` | `{ ok, character, optimiser:{merged,hidden,...}, warnings }` |
| `/api/ai/generate-emote` | `{ xuid, prompt, language }` | `{ ok, emote:{id,ownerId,name,keyframes,isEmote}, warnings }` |
| `/api/ai/generate-animation` | `{ xuid, prompt, language, characterId }` | `{ ok, animation:{id,name,keyframes}, characterId, warnings }` |

Errors are `{ ok:false, error }`: `error_invalid` 400, `error_not_owner` 403, `error_ai_busy` 429, `error_ai_invalid` 502,
`error_ai_offline` / `error_ai_no_key` / `error_offline` 503. Warnings: `no_pay_to_win`, `ai_empty_result`.

## Configuration (environment)
- `AI_API_KEY` (required, never hard-coded). Without it: `error_ai_no_key`; manual Studio still works.
- `AI_API_URL` (default OpenAI chat-completions URL; any OpenAI-compatible endpoint works), `AI_MODEL` (default `gpt-4o-mini`),
  `AI_MAX_TOKENS` (optional; unset = provider default).

## Files
`ai/ai_prompt.js` exact SYSTEM_PROMPT, `ai/ai_validate.js` validation, `ai/ai_builder.js` flow + LLM call, `ai/ai_optimiser.js`,
`ai/ai_lang.js`, `routes/ai.js`, `public/ai-builder.html`, `public/js/ai-builder.js`, `public/lang/{en,id}.js`.
Mod: `scripts/ai_builder.js`, `scripts/ui/ai_builder.js`; opened from the Studio **AI Builder** button.

## Patched existing files
`server.js` (mounts `/api/ai` before the DB-offline guard), `lang/en.js`, `lang/id.js`, `public/js/lang.js` (merges `AI_LANG`),
`public/studio-web.html` (AI Builder button), `public/js/studio.js` (loads "Edit in Studio" draft); Mod: `scripts/api.js`
(optional timeout + `X-4DPlus-Version`), `scripts/ui/studio.js` (button), `scripts/lang/en.js`, `scripts/lang/id.js`.
