// AI Builder optimiser hook. Reuses the Website optimiser; it only produces stats and never removes blocks.
const { optimize } = require("../optimizer");

function optimiseStats(character) {
  const stats = optimize({ blocks: Array.isArray(character?.blocks) ? character.blocks : [] });
  return { merged: stats.merged, hidden: stats.hidden, sourceBlocks: stats.sourceBlocks, renderedGroups: stats.renderedGroups };
}

module.exports = { optimiseStats };
