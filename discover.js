const { matchProduct } = require('./matcher');

// candidates: [{ title, url }]
function pickCandidate(ref, candidates) {
  const scored = candidates.map((c) => ({ ...c, ...matchProduct(ref, c.title) }));
  return scored.find((c) => c.matched === 'exacto')
      || scored.find((c) => c.matched === 'aproximado')
      || null;
}

module.exports = { pickCandidate };
