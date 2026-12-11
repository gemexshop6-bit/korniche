const { q } = require('./db');

async function activeDiscounts(enabled) {
  if (!enabled) return { items: new Map(), restaurants: new Map() };
  const rows = (await q('select * from discounts where is_active = true')).rows;
  const items = new Map();
  const restaurants = new Map();
  for (const d of rows) {
    if (d.scope === 'item' && d.item_id) items.set(d.item_id, d);
    else if (d.scope === 'restaurant' && d.restaurant_id) restaurants.set(d.restaurant_id, d);
  }
  return { items, restaurants };
}

function applyDiscount(price, d) {
  if (!d) return null;
  const base = Number(price);
  let out = d.kind === 'percent' ? base - (base * Number(d.value)) / 100 : base - Number(d.value);
  out = Math.max(0, Math.round(out * 100) / 100);
  if (out >= base) return null;
  return out;
}

function priceFor(itemId, restaurantId, listPrice, disc) {
  const itemDisc = disc.items.get(Number(itemId));
  const restDisc = disc.restaurants.get(restaurantId);
  const byItem = applyDiscount(listPrice, itemDisc);
  const byRest = applyDiscount(listPrice, restDisc);
  const best = [byItem, byRest].filter(v => v !== null);
  if (!best.length) return { price: Number(listPrice), oldPrice: null };
  const price = Math.min.apply(null, best);
  return { price, oldPrice: Number(listPrice) };
}

module.exports = { activeDiscounts, priceFor, applyDiscount };
