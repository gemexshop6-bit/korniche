const express = require('express');
const { q } = require('./db');
const U = require('./util');
const { page } = require('./layout');

const restaurantRouter = express.Router();
const driverRouter = express.Router();

const STATUS_LABEL = {
  new: ['جديد', 'pill'], received: ['تم الاستلام', 'pill ok'], assigned: ['مع دليفري', 'pill warn'],
  delivered: ['اتوصّل', 'pill ok'], cancelled: ['ملغي', 'pill bad']
};

function statusPill(s) {
  const [label, cls] = STATUS_LABEL[s] || [s, 'pill'];
  return `<span class="${cls}">${U.esc(label)}</span>`;
}

async function orderItems(ids) {
  if (!ids.length) return new Map();
  const { rows } = await q('select order_id, name, price, qty from order_items where order_id = any($1::int[])', [ids]);
  const map = new Map();
  for (const r of rows) {
    if (!map.has(r.order_id)) map.set(r.order_id, []);
    map.get(r.order_id).push(r);
  }
  return map;
}

/* ---------------- restaurant screen ---------------- */
restaurantRouter.get('/:token', async (req, res) => {
  const rest = (await q('select * from restaurants where token = $1', [req.params.token])).rows[0];
  if (!rest) return res.status(404).send(page({ title: 'مش موجود', heading: 'اللينك مش صحيح', body: '<div class="card">اللينك ده مش شغال. اطلب لينك جديد من صاحب الموقع.</div>' }));

  const orders = (await q(
    `select * from orders where restaurant_id = $1 and created_at > now() - interval '3 days'
      order by created_at desc limit 60`, [rest.id]
  )).rows;
  const items = await orderItems(orders.map(o => o.id));

  const cards = orders.map(o => {
    const lines = (items.get(o.id) || []).map(l =>
      `<div><span>${U.esc(l.name)} × ${l.qty}</span><span>${U.money(Number(l.price) * l.qty)}</span></div>`).join('');
    const canReceive = o.status === 'new';
    return `<div class="card">
      <div class="row">
        <div><h3>${U.esc(o.public_id)} ${statusPill(o.status)}</h3>
        <div class="tiny">${U.fmtTime(o.created_at)}</div></div>
        <div class="total">${U.money(o.subtotal)}</div>
      </div>
      <div class="items">${lines}</div>
      <div class="muted" style="margin-top:8px">${U.esc(o.customer_name)} — ${U.esc(o.customer_phone)}<br>${U.esc(o.address)}${o.note ? '<br>ملاحظات: ' + U.esc(o.note) : ''}</div>
      <div class="muted">الدفع: ${o.payment === 'vodafone' ? 'فودافون كاش' + (o.transfer_ref ? ' — ' + U.esc(o.transfer_ref) : '') : 'كاش عند الاستلام'}</div>
      ${canReceive ? `<form method="post" action="/r/${U.esc(rest.token)}/order/${o.id}/receive"><button class="btn ok wide" type="submit">أكّد استلام الطلب</button></form>` : ''}
    </div>`;
  }).join('');

  const toggleLabel = rest.is_open ? 'المطعم مفتوح — اقفله' : 'المطعم مقفول — افتحه';
  const body = `
    <div class="card">
      <div class="row"><div><h1>${U.esc(rest.name)}</h1><div class="muted">${U.esc(rest.hours || '')}</div></div>
      <span class="${rest.is_open ? 'pill ok' : 'pill bad'}">${rest.is_open ? 'مفتوح' : 'مقفول'}</span></div>
      <form method="post" action="/r/${U.esc(rest.token)}/toggle"><button class="btn ${rest.is_open ? 'ghost' : ''} wide" type="submit">${toggleLabel}</button></form>
      <div class="tiny" style="margin-top:8px">لما المطعم يبقى مقفول، الموقع بيقول للعملاء إنه مقفول ومش بيقبل طلبات جديدة.</div>
    </div>
    <h2>الطلبات</h2>
    ${cards || '<div class="card empty">مفيش طلبات لسه</div>'}`;

  res.send(page({ title: rest.name, heading: rest.name, sub: 'شاشة المطعم', body }));
});

restaurantRouter.post('/:token/toggle', async (req, res) => {
  const rest = (await q('select * from restaurants where token = $1', [req.params.token])).rows[0];
  if (!rest) return res.status(404).send('مش موجود');
  await q('update restaurants set is_open = not is_open where id = $1', [rest.id]);
  res.redirect('/r/' + rest.token);
});

restaurantRouter.post('/:token/order/:id/receive', async (req, res) => {
  const rest = (await q('select * from restaurants where token = $1', [req.params.token])).rows[0];
  if (!rest) return res.status(404).send('مش موجود');
  await q(
    `update orders set status = 'received', received_at = now()
      where id = $1 and restaurant_id = $2 and status = 'new'`,
    [Number(req.params.id), rest.id]
  );
  res.redirect('/r/' + rest.token);
});

/* ---------------- driver screen ---------------- */
driverRouter.get('/:token', async (req, res) => {
  const drv = (await q('select * from drivers where token = $1', [req.params.token])).rows[0];
  if (!drv) return res.status(404).send(page({ title: 'مش موجود', heading: 'اللينك مش صحيح', body: '<div class="card">اللينك ده مش شغال. اطلب لينك جديد من صاحب الموقع.</div>' }));

  const orders = (await q(
    `select o.*, r.name as restaurant_name, r.hours as restaurant_hours
       from orders o join restaurants r on r.id = o.restaurant_id
      where o.driver_id = $1 and o.fulfilment = 'company' and o.status in ('assigned','received','new')
      order by o.assigned_at asc nulls last, o.created_at asc limit 40`, [drv.id]
  )).rows;
  const items = await orderItems(orders.map(o => o.id));

  const delivered = (await q(
    `select o.public_id, o.delivered_at, o.subtotal, r.name as restaurant_name
       from orders o join restaurants r on r.id = o.restaurant_id
      where o.driver_id = $1 and o.status = 'delivered'
      order by o.delivered_at desc limit 10`, [drv.id]
  )).rows;

  const cards = orders.map(o => {
    const lines = (items.get(o.id) || []).map(l => `<div><span>${U.esc(l.name)} × ${l.qty}</span><span></span></div>`).join('');
    return `<div class="card">
      <div class="row"><div><h3>${U.esc(o.restaurant_name)}</h3><div class="tiny">${U.esc(o.public_id)} — ${U.fmtTime(o.created_at)}</div></div>
      <div class="total">${U.money(o.subtotal)}</div></div>
      <div class="muted" style="margin-top:6px"><b>العنوان:</b> ${U.esc(o.address)}</div>
      <div class="muted"><b>العميل:</b> ${U.esc(o.customer_name)} — <a href="tel:${U.esc(o.customer_phone)}">${U.esc(o.customer_phone)}</a></div>
      <div class="muted"><b>المطلوب تحصيله:</b> ${U.money(o.subtotal)} (${o.payment === 'vodafone' ? 'مدفوع فودافون كاش' : 'كاش'})</div>
      <div class="items">${lines}</div>
      <form method="post" action="/d/${U.esc(drv.token)}/order/${o.id}/deliver"><button class="btn ok wide" type="submit">تم التوصيل</button></form>
    </div>`;
  }).join('');

  const doneList = delivered.map(o => `<tr><td>${U.esc(o.public_id)}</td><td>${U.esc(o.restaurant_name)}</td><td>${U.money(o.subtotal)}</td><td>${U.fmtTime(o.delivered_at)}</td></tr>`).join('');

  const body = `
    <div class="card"><h1>${U.esc(drv.name)}</h1>
      <div class="muted">${U.esc(drv.ride || '')} — ${U.esc(drv.area || '')}</div>
      <div class="tiny">لما توصّل الطلب، اضغط «تم التوصيل» عشان صاحب الموقع يعرف.</div>
    </div>
    <h2>التوصيلات اللي معاك</h2>
    ${cards || '<div class="card empty">مفيش توصيلات مكلّف بيها دلوقتي</div>'}
    ${doneList ? `<h2>آخر اللي وصّلته</h2><div class="card"><table><tr><th>الطلب</th><th>المطعم</th><th>المبلغ</th><th>الوقت</th></tr>${doneList}</table></div>` : ''}`;

  res.send(page({ title: drv.name, heading: drv.name, sub: 'شاشة الدليفري', body }));
});

driverRouter.post('/:token/order/:id/deliver', async (req, res) => {
  const drv = (await q('select * from drivers where token = $1', [req.params.token])).rows[0];
  if (!drv) return res.status(404).send('مش موجود');
  await q(
    `update orders set status = 'delivered', delivered_at = now(), delivered_by = 'driver'
      where id = $1 and driver_id = $2 and status <> 'delivered'`,
    [Number(req.params.id), drv.id]
  );
  res.redirect('/d/' + drv.token);
});

module.exports = { restaurantRouter, driverRouter };
