function normalizeUnit(name) {
  return (name || '').trim().toUpperCase();
}

function unitFamily(name) {
  const u = normalizeUnit(name);
  if (['GM', 'KG', 'G'].includes(u)) return 'weight';
  if (['ML', 'LTR', 'L', 'LT'].includes(u)) return 'volume';
  return 'count';
}

function toStorageQty(productUnitName, qty) {
  const u = normalizeUnit(productUnitName);
  const n = Number(qty) || 0;
  if (u === 'KG' || u === 'LTR' || u === 'L') return n * 1000;
  return n;
}

function fromStorageQty(productUnitName, storageQty) {
  const u = normalizeUnit(productUnitName);
  const n = Number(storageQty) || 0;
  if (u === 'KG' || u === 'LTR' || u === 'L') return n / 1000;
  return n;
}

module.exports = {
  normalizeUnit,
  unitFamily,
  toStorageQty,
  fromStorageQty,
  storageUnitName(productUnitName) {
    const f = unitFamily(productUnitName);
    if (f === 'weight') return 'GM';
    if (f === 'volume') return 'ML';
    return normalizeUnit(productUnitName) || 'PC';
  },
};
