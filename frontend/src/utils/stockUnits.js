/** Stock is stored in inv_stock as smallest unit: GM (weight), ML (volume), else product unit. */

export function normalizeUnit(name) {
  return (name || '').trim().toUpperCase();
}

export function unitFamily(name) {
  const u = normalizeUnit(name);
  if (['GM', 'KG', 'G', 'GRAM', 'GRAMS'].includes(u)) return 'weight';
  if (['ML', 'LTR', 'L', 'LT', 'LITER', 'LITRE', 'LITERS'].includes(u)) return 'volume';
  return 'count';
}

export function storageUnitName(productUnitName) {
  const f = unitFamily(productUnitName);
  if (f === 'weight') return 'GM';
  if (f === 'volume') return 'ML';
  return normalizeUnit(productUnitName) || 'PC';
}

/** Product unit qty → storage (GM / ML / PC) */
export function toStorageQty(productUnitName, qty) {
  const u = normalizeUnit(productUnitName);
  const n = Number(qty) || 0;
  if (u === 'KG' || u === 'LTR' || u === 'L') return n * 1000;
  return n;
}

/** Storage qty → product unit (KG↔GM, LTR↔ML, same for GM/ML/PC) */
export function fromStorageQty(productUnitName, storageQty) {
  const u = normalizeUnit(productUnitName);
  const n = Number(storageQty) || 0;
  if (u === 'KG' || u === 'LTR' || u === 'L') return n / 1000;
  return n;
}

/** DB pack_size = storage units per 1 pack */
export function packContainsFromStorage(packSizeStorage, unitName) {
  return fromStorageQty(unitName, packSizeStorage);
}

export function packSizeStorageFromContains(packContains, unitName) {
  return toStorageQty(unitName, packContains);
}

export function getStockBreakdown({ stock_qty_pack, base_stock_qty, pack_size, base_unit_name }) {
  const packSizeSt = Number(pack_size) || 1;
  const storage =
    base_stock_qty != null && base_stock_qty !== ''
      ? Number(base_stock_qty)
      : (Number(stock_qty_pack) || 0) * packSizeSt;
  const packs = packSizeSt > 0 ? storage / packSizeSt : 0;
  const unit = normalizeUnit(base_unit_name) || 'PC';
  const perPack = fromStorageQty(unit, packSizeSt);
  const totalInUnit = fromStorageQty(unit, storage);
  const storageU = storageUnitName(unit);

  let alternate = '';
  if (unitFamily(unit) === 'weight') {
    if (unit === 'KG') alternate = `${storage.toLocaleString()} GM`;
    else alternate = `${fromStorageQty('KG', storage)} KG`;
  } else if (unitFamily(unit) === 'volume') {
    if (unit === 'LTR' || unit === 'L') alternate = `${storage.toLocaleString()} ML`;
    else alternate = `${fromStorageQty('LTR', storage)} LTR`;
  }

  return { packs, perPack, totalInUnit, storage, storageU, unit, alternate };
}

function fmtQty(n) {
  const num = Number(n) || 0;
  if (Math.abs(num) >= 1 || num === 0) {
    return num.toLocaleString(undefined, { maximumFractionDigits: 3 });
  }
  return num.toLocaleString(undefined, { maximumFractionDigits: 6 });
}

/** Human-readable primary qty (prefer GM/ML when KG/LTR stock is fractional). */
export function primaryStockDisplay(b) {
  const { unit, storage, totalInUnit, storageU } = b;
  if (storage <= 0) {
    return { main: `0 ${unit}`, alt: null };
  }

  if (unit === 'KG') {
    if (storage < 1000) {
      return { main: `${fmtQty(storage)} GM`, alt: `${fmtQty(totalInUnit)} KG` };
    }
    return { main: `${fmtQty(totalInUnit)} KG`, alt: `${fmtQty(storage)} GM` };
  }
  if (unit === 'GM') {
    const kg = fromStorageQty('KG', storage);
    return storage >= 1000
      ? { main: `${fmtQty(storage)} GM`, alt: `${fmtQty(kg)} KG` }
      : { main: `${fmtQty(storage)} GM`, alt: null };
  }
  if (unit === 'LTR' || unit === 'L') {
    if (storage < 1000) {
      return { main: `${fmtQty(storage)} ML`, alt: `${fmtQty(totalInUnit)} LTR` };
    }
    return { main: `${fmtQty(totalInUnit)} LTR`, alt: `${fmtQty(storage)} ML` };
  }
  if (unit === 'ML') {
    const ltr = fromStorageQty('LTR', storage);
    return storage >= 1000
      ? { main: `${fmtQty(storage)} ML`, alt: `${fmtQty(ltr)} LTR` }
      : { main: `${fmtQty(storage)} ML`, alt: null };
  }

  return { main: `${fmtQty(totalInUnit)} ${unit}`, alt: null };
}

export function formatStockSummary(product) {
  if (!product) return '—';
  const b = getStockBreakdown({
    stock_qty_pack: product.stock_qty,
    base_stock_qty: product.base_stock_qty,
    pack_size: product.pack_size,
    base_unit_name: product.base_unit_name,
  });
  if (b.storage <= 0) {
    return `0 pack · 0 ${b.unit} · 1 pack = ${b.perPack} ${b.unit}`;
  }
  const { main, alt } = primaryStockDisplay(b);
  const altPart = alt && alt !== main ? ` · ${alt}` : '';
  return `${b.packs.toFixed(3)} pack · ${main}${altPart} · 1 pack = ${b.perPack} ${b.unit}`;
}

function breakdownFromProduct(product) {
  const p = stockDisplayProduct(product) || product;
  return getStockBreakdown({
    stock_qty_pack: p.stock_qty,
    base_stock_qty: p.base_stock_qty,
    pack_size: p.pack_size,
    base_unit_name: p.base_unit_name,
  });
}

export function formatStockShort(product) {
  const b = breakdownFromProduct(product);
  if (b.storage <= 0) return `0 pack · 0 ${b.unit}`;
  const { main } = primaryStockDisplay(b);
  return `${b.packs.toFixed(3)} pack · ${main}`;
}

/** LOV / grid: separate Pack and actual unit qty columns */
export function lovStockFields(product) {
  const b = breakdownFromProduct(product);
  const { main } = primaryStockDisplay(b);
  if (b.storage <= 0) {
    return { stock_pack: '0', stock_unit: `0 ${b.unit}` };
  }
  return {
    stock_pack: b.packs.toFixed(3),
    stock_unit: main,
  };
}

/** pack_size in DB (storage per pack) — for repack/sale base math */
export function storagePerPack(packSizeDb) {
  return Number(packSizeDb) || 1;
}

/** Normalize API / report row fields for formatStock* helpers */
export function stockDisplayProduct(row) {
  if (!row) return row;
  return {
    stock_qty: row.stock_qty ?? row.pack_stock_qty,
    base_stock_qty: row.base_stock_qty,
    pack_size: row.pack_size,
    base_unit_name: row.base_unit_name ?? row.base_unit,
  };
}
