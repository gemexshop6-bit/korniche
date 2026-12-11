const express = require('express');
const { q } = require('./db');
const U = require('./util');
const { page } = require('./layout');

const router = express.Router();
const PIN = process.env.ADMIN_PIN || '1234';

function authed(req) { return U.verifyCookie(req, 'admin') === 'ok'; }

function requireAuth(req, res, next) {
  if (!authed(req)) return res.redirect('/admin');
  next();
}

function nav(current) {
  const items = [
    ['/admin', 'الرئيسية'],
    ['/admin/orders', 'الطلبات'],
    ['/admin/applications', 'طلبات الانضمام'],
    ['/admin/restaurants', 'المطاعم'],
    ['/admin/discounts', 'الخصومات'],
    ['/admin/drivers', 'الدليفري'],
    ['/admin/settings', 'الإعدادات']
  ];
  return '<div class="nav">' + items.map(([href, label]) =>
    `<a href="${href}" class="${current === href ? 'on' : ''}">${label}</a>`).join('') + '</div>';
}

function shell(req, res, { title, heading, body, navCurrent }) {
  res.send(page({
    title,
    heading: heading || 'لوحة التحكم',
    sub: 'طلبات الهياتم',
    nav: nav(navCurrent),
    right: `<form method="post" action="/admin/logout"><button class="btn ghost sm" type="submit">خروج</button></form>`,
    body
  }));
}

/* ---------------- login ---------------- */
router.get('/', (req, res) => {
  if (authed(req)) return res.redirect('/admin/orders');
  res.send(page({
    title: 'دخول',
    heading: 'لوحة التحكم',
    sub: 'طلبات الهياتم',
    body: `<div class="card">
      <h1>ادخل بالـ PIN</h1>
      <form method="post" action="/admin/login">
        <label for="pin">الـ PIN</label>
        <input id="pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" autofocus>
        <button class="btn wide" type="submit">دخول</button>
      </form>
    </div>`
  }));
});

router.post('/login', (req, res) => {
  const pin = String((req.body || {}).pin || '').trim();
  if (pin !== PIN) return res.status(401).send(page({ title: 'خطأ', heading: 'الـ PIN غلط', body: '<div class="card"><a class="btn" href="/admin">جرب تاني</a></div>' }));
  res.setHeader('Set-Cookie', U.makeCookie('admin', 'ok', 60 * 60 * 24 * 30));
  res.redirect('/admin/orders');
});

router.post('/logout', (req, res) => {
  res.setHeader('Set-Cookie', 'admin=; Path=/; Max-Age=0');
  res.redirect('/admin');
});

router.use(requireAuth);

/* ---------------- dashboard ---------------- */
router.get('/orders', async (req, res) => {
  const settings = {};
  for (const r of (await q('select key, value from settings')).rows) settings[r.key] = r.value;
  const drivers = (await q('select * from drivers where is_active = true order by name')).rows;

  const orders = (await q(
    `select o.*, r.name as restaurant_name, d.name as driver_name
       from orders o join restaurants r on r.id = o.restaurant_id
       left join drivers d on d.id = o.driver_id
      order by o.created_at desc limit 80`
  )).rows;
  const ids = orders.map(o => o.id);
  const items = new Map();
  if (ids.length) {
    for (const it of (await q('select order_id, name, qty from order_items where order_id = any($1::int[])', [ids])).rows) {
      if (!items.has(it.order_id)) items.set(it.order_id, []);
      items.get(it.order_id).push(it);
    }
  }

  const cards = orders.map(o => {
    const lines = (items.get(o.id) || []).map(l => `<div><span>${U.esc(l.name)} × ${l.qty}</span><span></span></div>`).join('');
    const assignForm = o.fulfilment !== 'company' ? '' : `<form method="post" action="/admin/orders/${o.id}/assign" class="row" style="margin-top:8px">
      <select name="driver_id" style="max-width:190px">
        <option value="">اختار دليفري</option>
        ${drivers.map(d => `<option value="${d.id}" ${o.driver_id === d.id ? 'selected' : ''}>${U.esc(d.name)}</option>`).join('')}
      </select>
      <button class="btn sm" type="submit">كلّف دليفري</button>
    </form>`;
    const waDriver = o.driver_id ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="${driverWa(settings, o, drivers.find(d => d.id === o.driver_id))}">رسالة واتساب للدليفري</a>` : '';
    return `<div class="card">
      <div class="row">
        <div><h3>${U.esc(o.public_id)} — ${U.esc(o.restaurant_name)}</h3>
        <div class="tiny">${U.fmtTime(o.created_at)}</div></div>
        <div class="total">${U.money(o.subtotal)}</div>
      </div>
      <div class="muted">${o.fulfilment === 'company' ? '<span class="pill warn">شركتنا</span>' : '<span class="pill">توصيل المطعم</span>'} ${statusPill(o.status)} ${o.driver_name ? '— دليفري: ' + U.esc(o.driver_name) : ''}${o.delivered_by ? ' — أكّد: ' + (o.delivered_by === 'driver' ? 'الدليفري' : 'الأدمن') + ' ' + U.fmtTime(o.delivered_at) : ''}</div>
      <div class="items">${lines}</div>
      <div class="muted" style="margin-top:6px">${U.esc(o.customer_name)} — ${U.esc(o.customer_phone)}<br>${U.esc(o.address)}${o.note ? '<br>ملاحظات: ' + U.esc(o.note) : ''}</div>
      <div class="muted">الدفع: ${o.payment === 'vodafone' ? 'فودافون كاش' + (o.transfer_ref ? ' — ' + U.esc(o.transfer_ref) : '') : 'كاش عند الاستلام'} — عمولة الموقع: ${U.money(o.commission)}</div>
      ${assignForm}
      <div class="row" style="margin-top:8px;gap:8px">
        ${o.status !== 'delivered' ? `<form method="post" action="/admin/orders/${o.id}/deliver"><button class="btn ok sm" type="submit">تم التوصيل (تعديل يدوي)</button></form>` : ''}
        ${o.status !== 'cancelled' && o.status !== 'delivered' ? `<form method="post" action="/admin/orders/${o.id}/cancel"><button class="btn ghost sm" type="submit">إلغاء</button></form>` : ''}
        ${waDriver}
        <form method="post" action="/admin/orders/${o.id}/delete" onsubmit="return confirm('متأكد إنك عايز تمسح الطلب ${U.esc(o.public_id)}؟ مش هيرجع تاني.');"><button class="btn ghost sm" type="submit">امسح الطلب</button></form>
      </div>
    </div>`;
  }).join('');

  shell(req, res, {
    title: 'الطلبات', navCurrent: '/admin/orders',
    body: `<h2>الطلبات (${orders.length})</h2>${cards || '<div class="card empty">مفيش طلبات</div>'}`
  });
});

function statusPill(s) {
  const map = { new: ['جديد', 'pill'], received: ['تم الاستلام', 'pill ok'], assigned: ['مع دليفري', 'pill warn'], delivered: ['اتوصّل', 'pill ok'], cancelled: ['ملغي', 'pill bad'] };
  const [label, cls] = map[s] || [s, 'pill'];
  return `<span class="${cls}">${label}</span>`;
}

function driverWa(settings, o, drv) {
  if (!drv) return '#';
  const msg = [
    'توصيل جديد — ' + (settings.siteName || 'طلبات الهياتم'),
    'الطلب: ' + o.public_id,
    'المطعم: ' + o.restaurant_name,
    'العنوان: ' + o.address,
    'العميل: ' + o.customer_name + ' — ' + o.customer_phone,
    'المطلوب تحصيله: ' + o.subtotal + ' ج.م (' + (o.payment === 'vodafone' ? 'مدفوع فودافون كاش' : 'كاش') + ')'
  ].join('\n');
  return U.waLink(drv.phone, msg);
}

router.post('/orders/:id/assign', async (req, res) => {
  const id = Number(req.params.id);
  const driverId = Number((req.body || {}).driver_id) || null;
  if (driverId) {
    await q(`update orders set driver_id = $1, assigned_at = now(), status = case when status in ('new','received') then 'assigned' else status end where id = $2`, [driverId, id]);
  } else {
    await q('update orders set driver_id = null, assigned_at = null where id = $1', [id]);
  }
  res.redirect('/admin/orders');
});

router.post('/orders/:id/deliver', async (req, res) => {
  await q(`update orders set status = 'delivered', delivered_at = now(), delivered_by = 'admin' where id = $1`, [Number(req.params.id)]);
  res.redirect('/admin/orders');
});

router.post('/orders/:id/delete', async (req, res) => {
  const id = Number(req.params.id);
  await q('delete from order_items where order_id = $1', [id]);
  await q('delete from orders where id = $1', [id]);
  res.redirect('/admin/orders');
});

router.post('/orders/:id/cancel', async (req, res) => {
  await q(`update orders set status = 'cancelled' where id = $1`, [Number(req.params.id)]);
  res.redirect('/admin/orders');
});

/* ---------------- applications ---------------- */
router.get('/applications', async (req, res) => {
  const apps = (await q('select id, kind, status, name, phone, payload, id_photo is not null as has_photo, created_at from applications order by created_at desc limit 100')).rows;
  const cards = apps.map(a => {
    const p = a.payload || {};
    const rows = Object.entries(p).map(([k, v]) => `<div><span>${U.esc(labelOf(k))}</span><span>${U.esc(v)}</span></div>`).join('');
    return `<div class="card">
      <div class="row"><div><h3>${a.kind === 'restaurant' ? 'مطعم' : 'دليفري'} — ${U.esc(a.name)}</h3>
      <div class="tiny">${U.fmtTime(a.created_at)}</div></div><span class="pill ${a.status === 'approved' ? 'ok' : a.status === 'rejected' ? 'bad' : ''}">${a.status === 'approved' ? 'مقبول' : a.status === 'rejected' ? 'مرفوض' : 'مستني'}</span></div>
      <div class="items">${rows}</div>
      ${a.has_photo ? `<div style="margin-top:8px"><img class="photo" src="/admin/applications/${a.id}/photo" alt="صورة" style="max-height:260px"><div class="tiny">الصورة دي محفوظة في قاعدة البيانات ومحدش يشوفها غيرك.</div></div>` : ''}
      <div class="row" style="margin-top:10px;gap:8px">
        ${a.status === 'pending' ? `<form method="post" action="/admin/applications/${a.id}/approve"><button class="btn ok sm" type="submit">موافقة</button></form>
        <form method="post" action="/admin/applications/${a.id}/reject"><button class="btn ghost sm" type="submit">رفض</button></form>` : ''}
        <form method="post" action="/admin/applications/${a.id}/delete-photo"><button class="btn ghost sm" type="submit">امسح الصورة</button></form>
        <form method="post" action="/admin/applications/${a.id}/delete"><button class="btn ghost sm" type="submit">امسح الطلب</button></form>
      </div>
    </div>`;
  }).join('');
  shell(req, res, { title: 'طلبات الانضمام', navCurrent: '/admin/applications', body: `<h2>طلبات الانضمام (${apps.length})</h2>${cards || '<div class="card empty">مفيش طلبات</div>'}` });
});

function labelOf(k) {
  const m = { restaurant_name: 'اسم المطعم', owner_name: 'اسم صاحب المطعم', phone: 'واتساب', area: 'المنطقة', food: 'نوع الأكل', hours: 'مواعيد العمل', name: 'الاسم', age: 'السن', ride: 'بيركب', licence: 'رخصة', free_time: 'فاضي إمتى' };
  return m[k] || k;
}

router.get('/applications/:id/photo', async (req, res) => {
  const row = (await q('select id_photo, id_photo_mime from applications where id = $1', [Number(req.params.id)])).rows[0];
  if (!row || !row.id_photo) return res.status(404).send('مفيش صورة');
  res.setHeader('Content-Type', row.id_photo_mime || 'image/jpeg');
  res.setHeader('Cache-Control', 'no-store');
  res.send(row.id_photo);
});

router.post('/applications/:id/approve', async (req, res) => {
  const a = (await q('select * from applications where id = $1', [Number(req.params.id)])).rows[0];
  if (!a || a.status !== 'pending') return res.redirect('/admin/applications');
  const p = a.payload || {};
  if (a.kind === 'restaurant') {
    const id = 'r-' + U.token(4).toLowerCase();
    await q(`insert into restaurants(id,name,kind,tagline,hours,whatsapp,cover,is_open,token,sort)
             values($1,$2,$3,$4,$5,$6,$7,true,$8,99)`,
      [id, p.restaurant_name || a.name, p.food || '', '', p.hours || '', a.phone || '', '', U.token()]);
  } else {
    await q(`insert into drivers(name,age,phone,ride,licence,area,free_time,is_active,token)
             values($1,$2,$3,$4,$5,$6,$7,true,$8)`,
      [a.name, Number(p.age) || null, a.phone || '', p.ride || '', p.licence || '', p.area || '', p.free_time || '', U.token()]);
  }
  await q(`update applications set status = 'approved', decided_at = now() where id = $1`, [a.id]);
  res.redirect('/admin/applications');
});

router.post('/applications/:id/reject', async (req, res) => {
  await q(`update applications set status = 'rejected', decided_at = now() where id = $1 and status = 'pending'`, [Number(req.params.id)]);
  res.redirect('/admin/applications');
});

router.post('/applications/:id/delete-photo', async (req, res) => {
  await q('update applications set id_photo = null, id_photo_mime = null where id = $1', [Number(req.params.id)]);
  res.redirect('/admin/applications');
});

router.post('/applications/:id/delete', async (req, res) => {
  await q('delete from applications where id = $1', [Number(req.params.id)]);
  res.redirect('/admin/applications');
});

/* ---------------- restaurants ---------------- */
router.get('/restaurants', async (req, res) => {
  const rows = (await q('select * from restaurants order by sort, name')).rows;
  const cards = rows.map(r => `<div class="card">
    <div class="row"><div><h3>${U.esc(r.name)}</h3><div class="tiny">${U.esc(r.kind)} — ${r.is_open ? 'مفتوح' : 'مقفول'}</div></div>
    <a class="btn sm" href="/admin/restaurants/${U.esc(r.id)}">تعديل</a></div>
    <div class="tiny" style="margin-top:6px">لينك المطعم: <a href="/r/${U.esc(r.token)}" target="_blank">/r/${U.esc(r.token)}</a></div>
  </div>`).join('');
  shell(req, res, { title: 'المطاعم', navCurrent: '/admin/restaurants', body: `<h2>المطاعم (${rows.length})</h2>${cards}` });
});

router.get('/restaurants/:id', async (req, res) => {
  const r = (await q('select * from restaurants where id = $1', [req.params.id])).rows[0];
  if (!r) return res.redirect('/admin/restaurants');
  const secs = (await q('select * from menu_sections where restaurant_id = $1 order by sort, id', [r.id])).rows;
  const items = (await q(`select mi.* from menu_items mi join menu_sections ms on ms.id = mi.section_id where ms.restaurant_id = $1 order by mi.sort, mi.id`, [r.id])).rows;

  const secHtml = secs.map(s => {
    const its = items.filter(i => i.section_id === s.id).map(i => `<form method="post" action="/admin/restaurants/${r.id}/item/${i.id}" class="card" style="padding:10px">
      <div class="grid2">
        <div><label>الاسم</label><input name="name" value="${U.esc(i.name)}"></div>
        <div><label>السعر</label><input name="price" value="${Number(i.price)}" inputmode="decimal"></div>
      </div>
      <div><label>الوصف</label><input name="description" value="${U.esc(i.description)}"></div>
      <div><label>مسار الصورة</label><input name="img" value="${U.esc(i.img)}"></div>
      <label><input type="checkbox" name="available" value="1" ${i.is_available ? 'checked' : ''} style="width:auto"> متاح</label>
      <div class="row" style="margin-top:6px"><button class="btn sm" type="submit">حفظ</button></div>
    </form>
    <form method="post" action="/admin/restaurants/${r.id}/item/${i.id}/delete" style="margin:-8px 0 10px"><button class="btn ghost sm" type="submit">امسح الصنف</button></form>`).join('');
    return `<div class="card"><h3>${U.esc(s.title)}</h3>${its}
      <form method="post" action="/admin/restaurants/${r.id}/section/${s.id}/item" class="card" style="background:#F6F8FF">
        <div class="grid2"><div><label>اسم صنف جديد</label><input name="name" placeholder="اسم الصنف"></div>
        <div><label>السعر</label><input name="price" placeholder="0" inputmode="decimal"></div></div>
        <div><label>الوصف</label><input name="description"></div>
        <div><label>مسار الصورة</label><input name="img" placeholder="/img/food-grill.jpg"></div>
        <button class="btn sm" type="submit" style="margin-top:8px">أضف صنف</button>
      </form>
    </div>`;
  }).join('');

  const body = `<div class="card">
    <h1>${U.esc(r.name)}</h1>
    <form method="post" action="/admin/restaurants/${r.id}">
      <div class="grid2">
        <div><label>الاسم</label><input name="name" value="${U.esc(r.name)}"></div>
        <div><label>النوع</label><input name="kind" value="${U.esc(r.kind)}"></div>
      </div>
      <div><label>سطر تعريفي</label><input name="tagline" value="${U.esc(r.tagline)}"></div>
      <div class="grid2">
        <div><label>المواعيد</label><input name="hours" value="${U.esc(r.hours)}"></div>
        <div><label>واتساب المطعم</label><input name="whatsapp" value="${U.esc(r.whatsapp)}" placeholder="01xxxxxxxxx"></div>
      </div>
      <div><label>صورة الغلاف</label><input name="cover" value="${U.esc(r.cover)}"></div>
      <label><input type="checkbox" name="is_open" value="1" ${r.is_open ? 'checked' : ''} style="width:auto"> المطعم مفتوح</label>
      <button class="btn wide" type="submit">حفظ بيانات المطعم</button>
    </form>
    <form method="post" action="/admin/restaurants/${r.id}/token" style="margin-top:8px"><button class="btn ghost sm" type="submit">جدّد لينك المطعم</button></form>
    <div class="tiny" style="margin-top:6px">لينك المطعم الحالي: <a href="/r/${U.esc(r.token)}" target="_blank">/r/${U.esc(r.token)}</a></div>
  </div>
  <h2>المنيو</h2>
  ${secHtml}
  <form method="post" action="/admin/restaurants/${r.id}/section" class="card">
    <label>اسم قسم جديد</label><input name="title" placeholder="مثلاً: المشروبات">
    <button class="btn sm" type="submit" style="margin-top:8px">أضف قسم</button>
  </form>`;
  shell(req, res, { title: r.name, heading: r.name, navCurrent: '/admin/restaurants', body });
});

router.post('/restaurants/:id', async (req, res) => {
  const b = req.body || {};
  await q(`update restaurants set name=$2, kind=$3, tagline=$4, hours=$5, whatsapp=$6, cover=$7, is_open=$8 where id=$1`,
    [req.params.id, String(b.name || '').trim(), String(b.kind || '').trim(), String(b.tagline || '').trim(),
     String(b.hours || '').trim(), String(b.whatsapp || '').trim(), String(b.cover || '').trim(), b.is_open === '1']);
  res.redirect('/admin/restaurants/' + req.params.id);
});

router.post('/restaurants/:id/token', async (req, res) => {
  await q('update restaurants set token = $2 where id = $1', [req.params.id, U.token()]);
  res.redirect('/admin/restaurants/' + req.params.id);
});

router.post('/restaurants/:id/section', async (req, res) => {
  const title = String((req.body || {}).title || '').trim();
  if (title) await q('insert into menu_sections(restaurant_id,title,sort) values($1,$2,99)', [req.params.id, title]);
  res.redirect('/admin/restaurants/' + req.params.id);
});

router.post('/restaurants/:id/section/:sid/item', async (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim();
  if (name) {
    await q('insert into menu_items(section_id,name,description,price,img,sort) values($1,$2,$3,$4,$5,99)',
      [Number(req.params.sid), name, String(b.description || '').trim(), Number(b.price) || 0, String(b.img || '').trim()]);
  }
  res.redirect('/admin/restaurants/' + req.params.id);
});

router.post('/restaurants/:id/item/:iid', async (req, res) => {
  const b = req.body || {};
  await q('update menu_items set name=$2, description=$3, price=$4, img=$5, is_available=$6 where id=$1',
    [Number(req.params.iid), String(b.name || '').trim(), String(b.description || '').trim(), Number(b.price) || 0, String(b.img || '').trim(), b.available === '1']);
  res.redirect('/admin/restaurants/' + req.params.id);
});

router.post('/restaurants/:id/item/:iid/delete', async (req, res) => {
  await q('delete from menu_items where id = $1', [Number(req.params.iid)]);
  res.redirect('/admin/restaurants/' + req.params.id);
});

/* ---------------- drivers ---------------- */
router.get('/drivers', async (req, res) => {
  const rows = (await q('select * from drivers order by created_at desc')).rows;
  const cards = rows.map(d => `<div class="card">
    <div class="row"><div><h3>${U.esc(d.name)}</h3><div class="tiny">${U.esc(d.phone)} — ${U.esc(d.ride)} — ${U.esc(d.area)} ${d.is_active ? '' : '(موقوف)'}</div></div></div>
    <div class="tiny" style="margin-top:6px">لينكه: <a href="/d/${U.esc(d.token)}" target="_blank">/d/${U.esc(d.token)}</a></div>
    <div class="row" style="margin-top:8px;gap:8px">
      <form method="post" action="/admin/drivers/${d.id}/token"><button class="btn ghost sm" type="submit">جدّد اللينك</button></form>
      <form method="post" action="/admin/drivers/${d.id}/toggle"><button class="btn ghost sm" type="submit">${d.is_active ? 'وقف' : 'شغّل'}</button></form>
    </div>
  </div>`).join('');
  shell(req, res, { title: 'الدليفري', navCurrent: '/admin/drivers', body: `<h2>الدليفري (${rows.length})</h2>${cards || '<div class="card empty">مفيش دليفري لسه</div>'}` });
});

router.post('/drivers/:id/token', async (req, res) => {
  await q('update drivers set token = $2 where id = $1', [Number(req.params.id), U.token()]);
  res.redirect('/admin/drivers');
});

router.post('/drivers/:id/toggle', async (req, res) => {
  await q('update drivers set is_active = not is_active where id = $1', [Number(req.params.id)]);
  res.redirect('/admin/drivers');
});

/* ---------------- discounts ---------------- */
router.get('/discounts', async (req, res) => {
  const s = {};
  for (const r of (await q('select key, value from settings')).rows) s[r.key] = r.value;
  const master = s.discountsEnabled === '1';
  const rows = (await q(
    `select d.*, r.name as restaurant_name, mi.name as item_name
       from discounts d
       left join restaurants r on r.id = d.restaurant_id
       left join menu_items mi on mi.id = d.item_id
      order by d.created_at desc`)).rows;
  const rests = (await q('select id, name from restaurants order by sort, name')).rows;
  const items = (await q(
    `select mi.id, mi.name, mi.price, r.name as restaurant_name
       from menu_items mi join menu_sections ms on ms.id = mi.section_id
       join restaurants r on r.id = ms.restaurant_id
      order by r.sort, ms.sort, mi.sort`)).rows;

  const list = rows.map(d => `<div class="card">
    <div class="row"><div>
      <h3>${d.scope === 'restaurant' ? 'المطعم كله: ' + U.esc(d.restaurant_name || '') : U.esc(d.item_name || '')}</h3>
      <div class="tiny">${d.scope === 'restaurant' ? 'خصم على المطعم كله' : 'خصم على صنف — ' + U.esc(d.restaurant_name || '')}</div>
    </div><span class="pill ${d.is_active ? 'ok' : ''}">${d.is_active ? 'شغال' : 'متوقف'}</span></div>
    <div class="muted">${d.kind === 'percent' ? Number(d.value) + '%' : U.money(d.value)}</div>
    <div class="row" style="margin-top:8px;gap:8px">
      <form method="post" action="/admin/discounts/${d.id}/toggle"><button class="btn ghost sm" type="submit">${d.is_active ? 'وقفه' : 'شغّله'}</button></form>
      <form method="post" action="/admin/discounts/${d.id}/delete"><button class="btn ghost sm" type="submit">امسحه</button></form>
    </div>
  </div>`).join('');

  const body = `<div class="card">
    <h2>الخصومات</h2>
    <form method="post" action="/admin/settings">
      <label>المفتاح الرئيسي</label>
      <select name="discountsEnabled">
        <option value="0" ${master ? '' : 'selected'}>مقفول — مفيش خصم بيظهر للعملاء</option>
        <option value="1" ${master ? 'selected' : ''}>شغال — الخصومات الشغالة بتظهر</option>
      </select>
      <button class="btn wide" type="submit">حفظ المفتاح</button>
    </form>
    <div class="tiny">الخصم مش بيظهر غير لما المفتاح ده يبقى شغال والخصم نفسه شغال.</div>
  </div>
  <div class="card">
    <h3>خصم جديد</h3>
    <form method="post" action="/admin/discounts">
      <label>النوع</label>
      <select name="scope">
        <option value="item">صنف واحد</option>
        <option value="restaurant">مطعم كله</option>
      </select>
      <label>الصنف</label>
      <select name="item_id">
        ${items.map(i => `<option value="${i.id}">${U.esc(i.restaurant_name)} — ${U.esc(i.name)} (${U.money(i.price)})</option>`).join('')}
      </select>
      <label>أو المطعم (لو اخترت مطعم كله)</label>
      <select name="restaurant_id">
        <option value="">—</option>
        ${rests.map(r => `<option value="${U.esc(r.id)}">${U.esc(r.name)}</option>`).join('')}
      </select>
      <div class="grid2">
        <div><label>نسبة ولا مبلغ</label>
          <select name="kind"><option value="percent">نسبة %</option><option value="amount">مبلغ ج.م</option></select></div>
        <div><label>القيمة</label><input name="value" inputmode="decimal" placeholder="10"></div>
      </div>
      <button class="btn wide" type="submit">أضف الخصم (بيتضاف متوقف)</button>
    </form>
  </div>
  <h2>الخصومات (${rows.length})</h2>
  ${list || '<div class="card empty">مفيش خصومات</div>'}`;

  shell(req, res, { title: 'الخصومات', navCurrent: '/admin/discounts', body });
});

router.post('/discounts', async (req, res) => {
  const b = req.body || {};
  const scope = b.scope === 'restaurant' ? 'restaurant' : 'item';
  const kind = b.kind === 'amount' ? 'amount' : 'percent';
  const value = Number(b.value) || 0;
  if (value > 0) {
    await q(`insert into discounts(scope, restaurant_id, item_id, kind, value, is_active)
             values($1,$2,$3,$4,$5,false)`,
      [scope, scope === 'restaurant' ? (b.restaurant_id || null) : null, scope === 'item' ? Number(b.item_id) || null : null, kind, value]);
  }
  res.redirect('/admin/discounts');
});

router.post('/discounts/:id/toggle', async (req, res) => {
  await q('update discounts set is_active = not is_active where id = $1', [Number(req.params.id)]);
  res.redirect('/admin/discounts');
});

router.post('/discounts/:id/delete', async (req, res) => {
  await q('delete from discounts where id = $1', [Number(req.params.id)]);
  res.redirect('/admin/discounts');
});

/* ---------------- settings + stats ---------------- */
router.get('/settings', async (req, res) => {
  const s = {};
  for (const r of (await q('select key, value from settings')).rows) s[r.key] = r.value;

  const stats = (await q(`select r.id, r.name,
      count(o.id)::int as orders_count,
      coalesce(sum(o.subtotal),0)::numeric as total,
      coalesce(sum(o.commission),0)::numeric as commission,
      count(o.id) filter (where o.status = 'delivered')::int as delivered_count
    from restaurants r left join orders o on o.restaurant_id = r.id
    group by r.id, r.name order by r.sort, r.name`)).rows;

  const statRows = stats.map(x => `<tr><td>${U.esc(x.name)}</td><td>${x.orders_count}</td><td>${U.money(x.total)}</td><td>${U.money(x.commission)}</td><td>${x.delivered_count}</td></tr>`).join('');

  const field = (key, label, type = 'text') => `<div><label>${label}</label><input name="${key}" type="${type}" value="${U.esc(s[key] || '')}"></div>`;

  const body = `<div class="card">
    <h2>الأرقام</h2>
    <table><tr><th>المطعم</th><th>عدد الطلبات</th><th>إجمالي المبيعات</th><th>عمولة الموقع</th><th>طلبات اتوصّلت</th></tr>${statRows}</table>
    <div class="tiny" style="margin-top:8px">عدد الطلبات المكتملة هو اللي بيقولك إمتى تبدأ التوصيل بتاعك.</div>
  </div>
  <div class="card">
    <h2>الإعدادات</h2>
    <form method="post" action="/admin/settings">
      ${field('siteName', 'اسم الموقع')}
      ${field('village', 'اسم القرية')}
      <div class="grid2">
        ${field('commission', 'عمولة الموقع لكل طلب (ج.م)')}
        ${field('minOrder', 'أقل قيمة طلب (ج.م)')}
      </div>
      <div class="grid2">
        ${field('ownerWhatsApp', 'رقم واتساب صاحب الموقع')}
        ${field('vodaNumber', 'رقم فودافون كاش')}
      </div>
      ${field('vodaHolder', 'اسم صاحب المحفظة')}
      ${field('vodaEnabled', 'فودافون كاش شغال (1 أو 0)')}
      <div><label>طريقة التوصيل</label>
        <select name="deliveryMode">
          <option value="restaurant" ${(s.deliveryMode || 'restaurant') === 'restaurant' ? 'selected' : ''}>توصيل المطعم — الطلب بيروح للمطعم على واتساب</option>
          <option value="company" ${s.deliveryMode === 'company' ? 'selected' : ''}>شركتنا — بنكلّف دليفري والطلب بيروح للدليفري</option>
        </select>
        <div class="tiny">الطلبات القديمة بتحتفظ بطريقتها — التغيير بيمشي على الطلبات الجديدة بس.</div>
      </div>
      ${field('priceBanner', 'تحذير الأسعار')}
      ${field('deliveryNote', 'سطر التوصيل')}
      ${field('photoNote', 'ملاحظة الصور المؤقتة')}
      <button class="btn wide" type="submit">حفظ الإعدادات</button>
    </form>
  </div>`;
  shell(req, res, { title: 'الإعدادات', navCurrent: '/admin/settings', body });
});

router.post('/settings', async (req, res) => {
  const b = req.body || {};
  const keys = ['siteName', 'village', 'commission', 'minOrder', 'ownerWhatsApp', 'vodaNumber', 'vodaHolder', 'vodaEnabled', 'deliveryMode', 'discountsEnabled', 'priceBanner', 'deliveryNote', 'photoNote'];
  for (const k of keys) {
    if (b[k] !== undefined) {
      await q('insert into settings(key,value) values($1,$2) on conflict (key) do update set value = excluded.value', [k, String(b[k]).slice(0, 400)]);
    }
  }
  res.redirect('/admin/settings');
});

module.exports = { router };
