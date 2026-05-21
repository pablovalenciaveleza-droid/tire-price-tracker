function normalize(s) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // quita tildes
    .replace(/[^a-z0-9]/g, '');                       // solo alfanumérico
}

function sizeTriplet(s) {
  const m = (s || '').match(/(\d{3})\D{0,3}(\d{2})\D{0,3}(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

function sizeMatches(refSize, text) {
  const a = sizeTriplet(refSize);
  const b = sizeTriplet(text);
  return !!a && a === b;
}

function matchProduct(ref, title) {
  const nTitle = normalize(title);
  const brandOk = nTitle.includes(normalize(ref.brand));
  const sizeOk = sizeMatches(ref.size, title);
  const aliases = [ref.model, ...(ref.aliases || [])].map(normalize);
  const modelOk = aliases.some((a) => a && nTitle.includes(a));

  if (brandOk && sizeOk && modelOk) return { matched: 'exacto', title };
  if (brandOk && sizeOk && !modelOk) return { matched: 'aproximado', title };
  return { matched: 'ninguno', title };
}

module.exports = { normalize, sizeTriplet, sizeMatches, matchProduct };
