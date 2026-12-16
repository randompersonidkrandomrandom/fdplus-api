# 4D+ Website V1

## Run
1. Install Node.js 18+.
2. In this folder run `npm install`.
3. Run `npm start`.
4. Open `http://localhost:3000`.

SQLite is created at `data/4dplus.sqlite`. The website uses `X-4DPlus-Version: 1.0.0` and accepts `X-Mod-Version: 1.0.0`.

## API
- GET `/api/player/me?xuid=`
- GET `/api/player/collection?xuid=`
- POST `/api/player/equip` `{xuid,characterId}`
- POST `/api/player/unequip` `{xuid}`
- POST `/api/player/language` `{xuid,language}`
- GET `/api/marketplace/list?lang=`
- POST `/api/marketplace/buy` `{xuid,characterId}`
- POST `/api/characters/save` `{xuid,character}`
- POST `/api/characters/publish` `{xuid,characterId}`
- GET `/api/player/link-code?xuid=`
- POST `/api/link/verify` `{code,xuid}`
- GET `/api/emotes/list?xuid=`
- POST `/api/emotes/save` `{xuid,emote}`
- POST `/api/emotes/use` `{xuid,emoteId}`
- GET `/api/lang/:code`

All POST requests use JSON. The API has no chat-command integration. Marketplace purchases use the `players.coins` balance. V1 does not include a public payment or coin-grant endpoint.
