const { q } = require('./db');
const seed = require('./seed.json');

const U = require('./util');

async function ensureSeed() {
  for (const [key, value] of Object.entries(seed.settings)) {
    await q('insert into settings(key, value) values($1,$2) on conflict (key) do nothing', [key, value]);
  }
  const { rows } = await q('select count(*)::int as n from restaurants');
  if (rows[0].n > 0) {
    const missing = await q('select id from restaurants where token is null');
    for (const r of missing.rows) await q('update restaurants set token = $2 where id = $1', [r.id, U.token()]);
    return false;
  }
  for (const r of seed.restaurants) {
    await q(
      `insert into restaurants(id,name,kind,tagline,hours,whatsapp,cover,is_open,sort)
       values($1,$2,$3,$4,$5,$6,$7,true,$8)`,
      [r.id, r.name, r.kind, r.tagline, r.hours, r.whatsapp, r.cover, r.sort]
    );
    let si = 0;
    for (const s of r.sections) {
      const sec = await q('insert into menu_sections(restaurant_id,title,sort) values($1,$2,$3) returning id', [r.id, s.title, si++]);
      let ii = 0;
      for (const it of s.items) {
        await q('insert into menu_items(section_id,name,description,price,img,sort) values($1,$2,$3,$4,$5,$6)',
          [sec.rows[0].id, it.name, it.description, it.price, it.img, ii++]);
      }
    }
  }
  return true;
}

module.exports = { ensureSeed, seed };
