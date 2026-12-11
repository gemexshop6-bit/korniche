const express = require('express');
const path = require('path');
const { q, migrate } = require('./lib/db');
const { ensureSeed } = require('./lib/seed');
const U = require('./lib/util');
const staff = require('./lib/staff');
const admin = require('./lib/admin');
const pricing = require('./lib/pricing');

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '8mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

async function settingsMap() {
  const { rows } = await q('select key, value from settings');
  const out = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

async function sitePayload() {
  const s = await settingsMap();
  const rest = (await q('select * from restaurants order by sort, name')).rows;
  const secs = (await q('select id, restaurant_id, title from menu_sections order by sort, id')).rows;
  const items = (await q('select id, section_id, name, description, price, img from menu_items where is_available = true order by sort, id')).rows;
  const disc = await pricing.activeDiscounts(s.discountsEnabled === '1');
  const restOfSection = new Map(secs.map(x => [x.id, x.restaurant_id]));

  const itemsBySection = new Map();
  for (const it of items) {
    if (!itemsBySection.has(it.section_id)) itemsBySection.set(it.section_id, []);
    const p = pricing.priceFor(it.id, restOfSection.get(it.section_id), it.price, disc);
    itemsBySection.get(it.section_id).push({
      id: String(it.id),
      name: it.name,
      desc: it.description || '',
      price: p.price,
      oldPrice: p.oldPrice,
      img: it.img || ''
    });
  }

  const restaurants = rest.map(r => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    tagline: r.tagline,
    cover: r.cover,
    hours: r.hours,
    isOpen: r.is_open,
    sections: secs.filter(x => x.restaurant_id === r.id).map(x => ({
      title: x.title,
      items: itemsBySection.get(x.id) || []
    })).filter(x => x.items.length)
  }));

  let band = [];
  try { band = JSON.parse(s.photoBand || '[]'); } catch (e) { band = []; }

  return {
    siteName: s.siteName || 'طلبات الهياتم',
    workingName: true,
    village: s.village || 'الهياتم',
    priceBanner: s.priceBanner || '',
    deliveryNote: s.deliveryNote || '',
    ownerWhatsApp: s.ownerWhatsApp || '',
    ownerLabel: s.ownerLabel || '',
    minOrder: Number(s.minOrder || 0),
    tempPhotoLabel: s.tempPhotoLabel || 'صورة مؤقتة',
    tempPhotoLabelPlural: s.tempPhotoLabelPlural || 'صور مؤقتة',
    photoNote: s.photoNote || '',
    photoBand: band,
    payment: {
      cashLabel: s.cashLabel || 'كاش عند الاستلام',
      cashNote: s.cashNote || '',
      vodafone: {
        enabled: s.vodaEnabled === '1',
        label: 'فودافون كاش',
        number: s.vodaNumber || '',
        holder: s.vodaHolder || '',
        note: s.vodaNote || ''
      }
    },
    join: {
      title: 'انضم لينا',
      intro: s.joinIntro || '',
      restaurantCta: 'سجّل مطعمك',
      restaurantNote: 'مطعم أو محل أكل في ' + (s.village || 'الهياتم'),
      driverCta: 'سجّل كدليفري',
      driverNote: 'قائمة انتظار — التوصيل دلوقتي من المطاعم',
      driverWaitNote: s.driverWaitNote || '',
      transports: ['موتوسيكل', 'توك توك', 'عربية'],
      licence: ['أيوه', 'لأ']
    },
    restaurants
  };
}

app.get('/api/site.js', async (req, res) => {
  try {
    const data = await sitePayload();
    res.type('application/javascript');
    res.set('Cache-Control', 'no-store');
    res.send('window.VILLAGE_DATA = ' + JSON.stringify(data) + ';');
  } catch (e) {
    console.error('site.js failed', e);
    res.status(500).type('application/javascript').send('window.VILLAGE_DATA = null;');
  }
});

app.get('/api/health', async (req, res) => {
  try {
    await q('select 1');
    res.json({ ok: true, at: new Date().toISOString() });
  } catch (e) {
    res.status(500).json({ ok: false });
  }
});

/* ---------------- orders ---------------- */
app.post('/api/orders', async (req, res) => {
  try {
    const b = req.body || {};
    const s = await settingsMap();
    const rid = String(b.restaurant_id || '');
    const rest = (await q('select * from restaurants where id = $1', [rid])).rows[0];
    if (!rest) return res.status(400).json({ ok: false, error: 'المطعم مش موجود' });
    if (!rest.is_open) return res.status(400).json({ ok: false, error: 'المطعم مقفول دلوقتي' });

    const name = String(b.name || '').trim();
    const phone = String(b.phone || '').trim();
    const address = String(b.address || '').trim();
    const note = String(b.note || '').trim().slice(0, 400);
    const payment = b.payment === 'vodafone' ? 'vodafone' : 'cash';
    const transferRef = String(b.transfer_ref || '').trim().slice(0, 60);

    if (name.length < 2) return res.status(400).json({ ok: false, error: 'اكتب اسمك' });
    if (!U.validPhone(phone)) return res.status(400).json({ ok: false, error: 'رقم الموبايل مش صح' });
    if (address.length < 5) return res.status(400).json({ ok: false, error: 'اكتب عنوان واضح' });

    const wanted = Array.isArray(b.items) ? b.items : [];
    if (!wanted.length) return res.status(400).json({ ok: false, error: 'السلة فاضية' });

    const rows = (await q(
      `select mi.id, mi.name, mi.price, ms.restaurant_id
         from menu_items mi join menu_sections ms on ms.id = mi.section_id
        where mi.id = any($1::int[]) and ms.restaurant_id = $2 and mi.is_available = true`,
      [wanted.map(w => Number(w.id)).filter(Number.isFinite), rid]
    )).rows;
    const disc = await pricing.activeDiscounts(s.discountsEnabled === '1');

    const lines = [];
    let subtotal = 0;
    for (const w of wanted) {
      const row = rows.find(r => String(r.id) === String(w.id));
      const qty = Math.max(0, Math.min(50, Number(w.qty) || 0));
      if (!row || !qty) continue;
      const price = pricing.priceFor(row.id, rid, row.price, disc).price;
      subtotal += price * qty;
      lines.push({ name: row.name, price, qty });
    }
    if (!lines.length) return res.status(400).json({ ok: false, error: 'مفيش أصناف صحيحة في الطلب' });

    const minOrder = Number(s.minOrder || 0);
    if (minOrder && subtotal < minOrder) {
      return res.status(400).json({ ok: false, error: 'أقل قيمة طلب ' + minOrder + ' ج.م', minOrder });
    }

    const commission = Number(s.commission || 0);
    const mode = s.deliveryMode === 'company' ? 'company' : 'restaurant';

    let pid = '';
    let order = null;
    for (let attempt = 0; attempt < 10 && !order; attempt++) {
      pid = U.orderNumber();
      try {
        order = (await q(
          `insert into orders(public_id, restaurant_id, customer_name, customer_phone, address, note, payment, transfer_ref, subtotal, commission, fulfilment)
           values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id, created_at`,
          [pid, rid, name, phone, address, note, payment, transferRef, subtotal, commission, mode]
        )).rows[0];
      } catch (e) {
        if (e && e.code === '23505') continue;
        throw e;
      }
    }
    if (!order) return res.status(500).json({ ok: false, error: 'حصلت مشكلة، جرب تاني' });

    for (const l of lines) {
      await q('insert into order_items(order_id, name, price, qty) values($1,$2,$3,$4)', [order.id, l.name, l.price, l.qty]);
    }

    const msgLines = [
      'طلب جديد — ' + (s.siteName || 'طلبات الهياتم'),
      'رقم الطلب: ' + pid,
      'المطعم: ' + rest.name,
      '--------------------'
    ];
    for (const l of lines) msgLines.push(l.qty + ' × ' + l.name + ' — ' + (l.price * l.qty) + ' ج.م');
    msgLines.push('--------------------');
    msgLines.push('الإجمالي: ' + subtotal + ' ج.م');
    msgLines.push('الدفع: ' + (payment === 'vodafone' ? 'فودافون كاش' + (transferRef ? ' — رقم العملية ' + transferRef : '') : (s.cashNote || 'كاش عند الاستلام')));
    msgLines.push('--------------------');
    msgLines.push('الاسم: ' + name);
    msgLines.push('الموبايل: ' + phone);
    msgLines.push('العنوان: ' + address);
    if (note) msgLines.push('ملاحظات: ' + note);
    const message = msgLines.join('\n');

    res.json({
      ok: true,
      order: { public_id: pid },
      subtotal,
      message,
      mode: mode,
      wa_restaurant: (mode === 'restaurant' && rest.whatsapp) ? U.waLink(rest.whatsapp, message) : '',
      wa_owner: U.waLink(s.ownerWhatsApp, message)
    });
  } catch (e) {
    console.error('order failed', e);
    res.status(500).json({ ok: false, error: 'حصلت مشكلة، جرب تاني' });
  }
});

/* ---------------- applications ---------------- */
function decodePhoto(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const m = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) return null;
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 1_800_000) return null;
  return { buf, mime: m[1] === 'image/jpg' ? 'image/jpeg' : m[1] };
}

app.post('/api/applications', async (req, res) => {
  try {
    const b = req.body || {};
    const kind = b.kind === 'driver' ? 'driver' : b.kind === 'restaurant' ? 'restaurant' : '';
    if (!kind) return res.status(400).json({ ok: false, error: 'نوع الطلب مش معروف' });
    const f = b.fields || {};
    const get = k => String(f[k] || '').trim().slice(0, 300);

    const name = kind === 'restaurant' ? get('restaurant_name') : get('name');
    const phone = get('phone');
    if (!name || name.length < 2) return res.status(400).json({ ok: false, error: 'الاسم ناقص' });
    if (!U.validPhone(phone)) return res.status(400).json({ ok: false, error: 'رقم الواتساب مش صح' });
    if (!get('area')) return res.status(400).json({ ok: false, error: 'المنطقة ناقصة' });

    let photo = null;
    if (kind === 'driver') {
      if (!get('age') || Number(get('age')) < 16 || Number(get('age')) > 75) return res.status(400).json({ ok: false, error: 'السن مش صح' });
      if (!get('ride')) return res.status(400).json({ ok: false, error: 'اختار بتركب إيه' });
      if (!get('licence')) return res.status(400).json({ ok: false, error: 'اختار معاك رخصة ولا لأ' });
      photo = decodePhoto(b.id_photo);
      if (!photo) return res.status(400).json({ ok: false, error: 'صورة البطاقة مطلوبة (أقل من 1.8 ميجا)' });
    } else {
      if (!get('owner_name')) return res.status(400).json({ ok: false, error: 'اسم صاحب المطعم ناقص' });
      if (!get('food')) return res.status(400).json({ ok: false, error: 'نوع الأكل ناقص' });
      if (!get('hours')) return res.status(400).json({ ok: false, error: 'مواعيد العمل ناقصة' });
      const menu = decodePhoto(b.menu_photo);
      if (!menu) return res.status(400).json({ ok: false, error: 'صورة المنيو مطلوبة (أقل من 1.8 ميجا)' });
      photo = menu;
    }

    const payload = {};
    for (const [k, v] of Object.entries(f)) payload[k] = String(v || '').slice(0, 300);

    const row = (await q(
      `insert into applications(kind, name, phone, payload, id_photo, id_photo_mime)
       values($1,$2,$3,$4::jsonb,$5,$6) returning id`,
      [kind, name, phone, JSON.stringify(payload), photo ? photo.buf : null, photo ? photo.mime : null]
    )).rows[0];

    res.json({ ok: true, id: row.id });
  } catch (e) {
    console.error('application failed', e);
    res.status(500).json({ ok: false, error: 'حصلت مشكلة، جرب تاني' });
  }
});

/* ---------------- staff + admin ---------------- */
app.use('/r', staff.restaurantRouter);
app.use('/d', staff.driverRouter);
app.use('/admin', admin.router);

/* ---------------- static site ---------------- */
const pub = path.join(__dirname, 'public');
app.use(express.static(pub, {
  maxAge: '30m',
  setHeaders(res, filePath) {
    if (/\.(jpg|jpeg|png|woff2|svg)$/.test(filePath)) res.setHeader('Cache-Control', 'public, max-age=604800');
    if (/\.html$/.test(filePath)) res.setHeader('Cache-Control', 'no-cache');
  }
}));
app.get('/', (req, res) => res.sendFile(path.join(pub, 'index.html')));
app.get('/healthz', (req, res) => res.send('ok'));

app.use((req, res) => res.status(404).send('مش موجود'));

const PORT = process.env.PORT || 3000;

async function boot() {
  try {
    await migrate();
    const seeded = await ensureSeed();
    console.log('db ready, seeded=' + seeded);
  } catch (e) {
    console.error('db boot failed', e);
  }
  app.listen(PORT, () => console.log('listening on ' + PORT));
}

boot();
