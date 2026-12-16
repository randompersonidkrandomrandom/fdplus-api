const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const dataDir = process.env.VERCEL ? path.join("/tmp", "data") : path.join(__dirname, "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

let db;
try {
  db = new Database(path.join(dataDir, "4dplus.sqlite"));
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS players (
      xuid TEXT PRIMARY KEY, username TEXT DEFAULT '', language TEXT DEFAULT 'en',
      equippedCharacterId TEXT, coins INTEGER NOT NULL DEFAULT 0,
      linkCode TEXT, linkCodeExpires INTEGER, linkedAt INTEGER,
      createdAt INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS characters (
      id TEXT PRIMARY KEY, ownerXuid TEXT NOT NULL, name TEXT NOT NULL,
      blocksJson TEXT NOT NULL DEFAULT '[]', animationsJson TEXT NOT NULL DEFAULT '[]',
      steveVisibilityJson TEXT NOT NULL DEFAULT '{"head":true,"body":true,"arm_left":true,"arm_right":true,"leg_left":true,"leg_right":true}',
      defaultOverrideJson TEXT NOT NULL DEFAULT '{"idle":null,"walk":null,"run":null,"jump":null,"sneak":null,"swim":null,"fly":null}',
      isAccessory INTEGER NOT NULL DEFAULT 0, accessorySlot INTEGER,
      price INTEGER NOT NULL DEFAULT 0, isPublic INTEGER NOT NULL DEFAULT 0,
      optimizerMerged INTEGER NOT NULL DEFAULT 0, optimizerHidden INTEGER NOT NULL DEFAULT 0,
      createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS emotes (
      id TEXT PRIMARY KEY, ownerXuid TEXT NOT NULL, name TEXT NOT NULL,
      keyframesJson TEXT NOT NULL DEFAULT '[]', isPublic INTEGER NOT NULL DEFAULT 0,
      createdAt INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS marketplace_items (
      id TEXT PRIMARY KEY, characterId TEXT NOT NULL, sellerXuid TEXT NOT NULL,
      price INTEGER NOT NULL DEFAULT 0, isActive INTEGER NOT NULL DEFAULT 1,
      createdAt INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ownership (
      xuid TEXT NOT NULL, itemId TEXT NOT NULL, itemType TEXT NOT NULL,
      boughtAt INTEGER NOT NULL, PRIMARY KEY (xuid, itemId, itemType)
    );
    CREATE TABLE IF NOT EXISTS link_codes (
      code TEXT PRIMARY KEY, xuid TEXT NOT NULL, expiresAt INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_char_owner ON characters(ownerXuid);
    CREATE INDEX IF NOT EXISTS idx_emote_owner ON emotes(ownerXuid);
    CREATE INDEX IF NOT EXISTS idx_own_xuid ON ownership(xuid);
    CREATE INDEX IF NOT EXISTS idx_market_active ON marketplace_items(isActive, createdAt);
  `);
} catch (err) {
  db = null;
  console.error("4D+ database unavailable:", err.message);
}

function getDb() { return db; }
module.exports = { getDb };
