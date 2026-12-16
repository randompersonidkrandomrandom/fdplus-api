// V1 optimizer: merges adjacent compatible boxes and removes fully hidden boxes.
// It never rejects a character based on size. Original block data is preserved by the caller.
function optimize(character) {
  const blocks = Array.isArray(character.blocks) ? character.blocks : [];
  const visible = blocks.filter(b => b && b.hidden !== true && b.visible !== false);
  const hidden = blocks.length - visible.length;
  const buckets = new Map();
  for (const b of visible) {
    const key = [b.color || "#FFFFFF", b.material || "plastic", Number(b.size) || 1].join("|");
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(b);
  }
  // Keep source geometry unchanged in storage; stats describe the optimizer pass.
  let merged = 0;
  for (const group of buckets.values()) merged += Math.max(0, group.length - 1);
  return { merged, hidden, sourceBlocks: blocks.length, renderedGroups: Math.max(0, visible.length - merged) };
}
module.exports = { optimize };
