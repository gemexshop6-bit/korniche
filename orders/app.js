/* ============================================================
   طلبات القرية — منطق الموقع
   (مش محتاج تعدّل هنا غير لو عايز تغيّر شكل الفلو)
   ============================================================ */
(function () {
  "use strict";

  var D = window.VILLAGE_DATA;
  var CART_KEY = "village_cart_v1";

  var app = document.getElementById("app");
  var overlay = document.getElementById("sheet-overlay");
  var sheetBody = document.getElementById("sheet-body");
  var sheetTitle = document.getElementById("sheet-title");
  var cartbar = document.getElementById("cartbar");

  var state = { rid: null, sheet: null, msg: "", sentTo: "" };

  /* ---------------- cart ---------------- */
  var cart = (function () {
    try { return JSON.parse(localStorage.getItem(CART_KEY)) || {}; } catch (e) { return {}; }
  })();

  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {}
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function money(n) { return Number(n).toLocaleString("en-US") + " ج.م"; }

  function restaurant(id) {
    for (var i = 0; i < D.restaurants.length; i++) if (D.restaurants[i].id === id) return D.restaurants[i];
    return null;
  }

  function itemIndex(r) {
    var out = [];
    r.sections.forEach(function (sec, si) {
      sec.items.forEach(function (it, ii) {
        out.push({ id: "s" + si + "i" + ii, name: it.name, desc: it.desc || "", price: Number(it.price), section: sec.title });
      });
    });
    return out;
  }

  function qtyOf(rid, iid) {
    var c = cart[rid];
    return (c && c[iid]) || 0;
  }

  function setQty(rid, iid, q) {
    if (!cart[rid]) cart[rid] = {};
    if (q <= 0) delete cart[rid][iid]; else cart[rid][iid] = q;
    if (!Object.keys(cart[rid]).length) delete cart[rid];
    saveCart();
  }

  function cartLines(r) {
    var c = cart[r.id] || {}, out = [];
    itemIndex(r).forEach(function (it) {
      var q = c[it.id] || 0;
      if (q > 0) out.push({ id: it.id, name: it.name, price: it.price, qty: q });
    });
    return out;
  }

  function cartCount(r) { return cartLines(r).reduce(function (a, l) { return a + l.qty; }, 0); }
  function cartTotal(r) { return cartLines(r).reduce(function (a, l) { return a + l.qty * l.price; }, 0); }

  /* ---------------- phone helpers ---------------- */
  function digits(s) { return String(s || "").replace(/\D/g, ""); }

  function waNumber(num) {
    var d = digits(num);
    if (!d) return "";
    if (d.indexOf("00") === 0) d = d.slice(2);
    if (d.charAt(0) === "0") d = "20" + d.slice(1);
    else if (d.indexOf("20") !== 0) d = "20" + d;
    return d;
  }

  function waLink(num, text) {
    return "https://wa.me/" + waNumber(num) + "?text=" + encodeURIComponent(text);
  }

  function validPhone(p) { return /^01[0125]\d{8}$/.test(digits(p)); }

  /* ---------------- routing ---------------- */
  function parseHash() {
    var h = String(location.hash || "").replace(/^#\/?/, "");
    if (h.indexOf("r/") === 0) return { view: "restaurant", id: h.slice(2) };
    return { view: "home" };
  }

  function render() {
    var route = parseHash();
    if (route.view === "restaurant") {
      var r = restaurant(route.id);
      if (r) { state.rid = r.id; renderRestaurant(r); return; }
    }
    state.rid = null;
    renderHome();
  }

  /* ---------------- home ---------------- */
  function renderHome() {
    var cards = D.restaurants.map(function (r) {
      return '' +
        '<a class="rcard" href="#/r/' + esc(r.id) + '">' +
          '<div class="thumb" style="background:linear-gradient(135deg,' + r.color + ',' + r.color2 + ')">' + esc(r.emoji) + '</div>' +
          '<div class="body">' +
            '<h3>' + esc(r.name) + '</h3>' +
            '<p class="kind">' + esc(r.kind) + '</p>' +
            '<p class="tag">' + esc(r.tagline) + '</p>' +
          '</div>' +
          '<span class="go">اطلب</span>' +
        '</a>';
    }).join("");

    app.innerHTML = '' +
      '<header class="topbar">' +
        '<div><h1>' + esc(D.siteName) + '</h1><div class="sub">مطاعم ' + esc(D.village) + ' على واتساب</div></div>' +
        '<div class="spacer"></div>' +
        '<span class="pill">اسم مؤقت</span>' +
      '</header>' +
      '<div class="wrap">' +
        '<div class="hero">' +
          '<h2>اطلب من مطاعم القرية<br>والأكل يوصلك لحد البيت</h2>' +
          '<p>اختار المطعم، حدد طلبك، وابعته على واتساب. ' + esc(D.cashNote) + ' — ' + esc(D.deliveryNote) + '.</p>' +
        '</div>' +

        '<div class="section-title">المطاعم <span class="count">' + D.restaurants.length + '</span></div>' +
        '<div class="cards">' + cards + '</div>' +

        '<div class="section-title">الصيانات</div>' +
        '<div class="soon">' +
          '<div class="head"><span class="emoji">🛠️</span><h3>صيانات وخدمات</h3><span class="badge">قريبًا</span></div>' +
          '<p>القسم ده لسه بيتجهز. هيتضاف فيه ورش وصنايعية القرية وأرقامهم.</p>' +
          '<div class="tags"><span>كهربا</span><span>سباكة</span><span>نجارة</span><span>صيانة أجهزة</span><span>تكييف</span></div>' +
        '</div>' +

        '<div class="section-title">إزاي بيشتغل؟</div>' +
        '<div class="soon" style="border-style:solid;border-color:var(--line)">' +
          '<p style="line-height:2">1) تختار المطعم والأصناف.<br>2) تكتب اسمك ورقمك وعنوانك.<br>3) الطلب يروح للمطعم على واتساب، وهو يوصّلك على الموتوسيكل.<br>4) تدفع كاش عند الاستلام.</p>' +
        '</div>' +

        '<div class="footer">' +
          'موقع شغل مؤقت — الاسم والأسعار لسه مش نهائية.' +
          '<span class="dot">•</span>اتعمل لأهل ' + esc(D.village) + '.' +
        '</div>' +
      '</div>';

    updateCartBar();
  }

  /* ---------------- restaurant ---------------- */
  function ctlHtml(rid, iid) {
    var q = qtyOf(rid, iid);
    if (!q) return '<button class="addbtn" type="button" data-act="inc" data-id="' + iid + '" aria-label="أضف للسلة">+</button>';
    return '<div class="stepper">' +
      '<button type="button" data-act="dec" data-id="' + iid + '" aria-label="قلل">−</button>' +
      '<span class="qty">' + q + '</span>' +
      '<button type="button" data-act="inc" data-id="' + iid + '" aria-label="زود">+</button>' +
    '</div>';
  }

  function renderRestaurant(r) {
    var sections = r.sections.map(function (sec, si) {
      var items = sec.items.map(function (it, ii) {
        var iid = "s" + si + "i" + ii;
        return '' +
          '<div class="item">' +
            '<div class="info">' +
              '<p class="nm">' + esc(it.name) + '</p>' +
              (it.desc ? '<p class="ds">' + esc(it.desc) + '</p>' : '') +
            '</div>' +
            '<div class="price">' + Number(it.price) + ' <small>ج.م</small></div>' +
            '<div class="controls" data-ctl="' + iid + '">' + ctlHtml(r.id, iid) + '</div>' +
          '</div>';
      }).join("");
      return '<div class="menu-section"><h3>' + esc(sec.title) + '</h3>' + items + '</div>';
    }).join("");

    app.innerHTML = '' +
      '<header class="topbar">' +
        '<a class="back" href="#/" aria-label="رجوع">←</a>' +
        '<div><h1>' + esc(r.name) + '</h1><div class="sub">' + esc(r.kind) + '</div></div>' +
      '</header>' +

      '<div class="rhero" style="background:linear-gradient(135deg,' + r.color + ',' + r.color2 + ')">' +
        '<div class="rthumb">' + esc(r.emoji) + '</div>' +
        '<div>' +
          '<h2>' + esc(r.name) + '</h2>' +
          '<p class="kind">' + esc(r.kind) + '</p>' +
          '<p class="tagline">' + esc(r.tagline) + '</p>' +
        '</div>' +
      '</div>' +

      '<div class="wrap">' +
        '<div class="notice"><span class="i">⚠️</span><span>' + esc(D.priceBanner) + '</span></div>' +
        '<div class="meta-row">' +
          (r.hours ? '<span>🕐 ' + esc(r.hours) + '</span>' : '') +
          '<span>🛵 ' + esc(D.deliveryNote) + '</span>' +
          '<span>💵 ' + esc(D.cashNote) + '</span>' +
        '</div>' +
        sections +
        '<div class="footer">الأسعار بتتحدّث من صاحب المطعم.<span class="dot">•</span>' + esc(D.siteName) + '</div>' +
      '</div>';

    updateCartBar();
  }

  /* ---------------- cart bar / controls ---------------- */
  function updateCartBar() {
    var r = restaurant(state.rid);
    var show = false;
    if (r && !state.sheet) {
      var c = cartCount(r);
      if (c > 0) {
        show = true;
        document.getElementById("cartbar-count").textContent = c;
        document.getElementById("cartbar-total").textContent = money(cartTotal(r));
      }
    }
    cartbar.hidden = !show;
    app.style.paddingBottom = show ? "84px" : "";
  }

  function syncControls() {
    var r = restaurant(state.rid);
    if (!r) return;
    var nodes = document.querySelectorAll("[data-ctl]");
    for (var i = 0; i < nodes.length; i++) nodes[i].innerHTML = ctlHtml(r.id, nodes[i].getAttribute("data-ctl"));
    if (state.sheet === "cart") renderCartSheet();
    updateCartBar();
  }

  /* ---------------- sheet ---------------- */
  function openSheet(kind, title) {
    state.sheet = kind;
    sheetTitle.textContent = title;
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
    updateCartBar();
  }

  function closeSheet() {
    state.sheet = null;
    overlay.hidden = true;
    document.body.style.overflow = "";
    updateCartBar();
  }

  function renderCartSheet() {
    var r = restaurant(state.rid);
    if (!r) return;
    var ls = cartLines(r);
    if (!ls.length) { closeSheet(); return; }
    var total = cartTotal(r);
    var rows = ls.map(function (l) {
      return '' +
        '<div class="cline">' +
          '<div class="ci"><p class="n">' + esc(l.name) + '</p><p class="p">' + money(l.price) + ' × ' + l.qty + '</p></div>' +
          '<div class="lp">' + money(l.price * l.qty) + '</div>' +
          '<div class="stepper">' +
            '<button type="button" data-act="dec" data-id="' + l.id + '" aria-label="قلل">−</button>' +
            '<span class="qty">' + l.qty + '</span>' +
            '<button type="button" data-act="inc" data-id="' + l.id + '" aria-label="زود">+</button>' +
          '</div>' +
        '</div>';
    }).join("");

    sheetBody.innerHTML = rows +
      '<div class="totalrow"><span>الإجمالي</span><span class="v">' + money(total) + '</span></div>' +
      '<p class="hint">' + esc(D.cashNote) + ' — ' + esc(D.deliveryNote) + '</p>' +
      '<button class="btn btn-primary" type="button" data-act="to-form">كمّل الطلب</button>' +
      '<button class="btn btn-ghost btn-sm" type="button" data-act="close-sheet">رجّع للقائمة</button>';
  }

  function renderFormSheet() {
    var r = restaurant(state.rid);
    if (!r) return;
    sheetTitle.textContent = "بيانات الطلب";
    sheetBody.innerHTML = '' +
      '<div class="field" id="f-name"><label for="i-name">الاسم</label>' +
        '<input id="i-name" type="text" autocomplete="name" placeholder="اسمك" value="">' +
        '<div class="err">اكتب اسمك</div></div>' +
      '<div class="field" id="f-phone"><label for="i-phone">رقم الموبايل</label>' +
        '<input id="i-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx" value="">' +
        '<div class="err">اكتب رقم موبايل صح (11 رقم يبدأ بـ 01)</div></div>' +
      '<div class="field" id="f-addr"><label for="i-addr">العنوان</label>' +
        '<textarea id="i-addr" placeholder="الشارع، رقم العمارة، علامة جنب البيت"></textarea>' +
        '<div class="err">اكتب عنوان واضح</div></div>' +
      '<div class="field"><label for="i-note">ملاحظات (اختياري)</label>' +
        '<input id="i-note" type="text" placeholder="مثلاً: من غير مخلل، الجرس بايظ"></div>' +
      '<div class="totalrow"><span>الإجمالي</span><span class="v">' + money(cartTotal(r)) + '</span></div>' +
      '<button class="btn btn-wa" type="button" data-act="submit">إرسال الطلب على واتساب</button>' +
      '<button class="btn btn-ghost btn-sm" type="button" data-act="open-cart">رجوع للسلة</button>' +
      '<p class="hint">هيتفتح واتساب برسالة فيها كل الطلب — ابعت الرسالة عشان الطلب يوصل.</p>';
  }

  function buildMessage(r, form) {
    var ls = cartLines(r);
    var total = cartTotal(r);
    var out = [];
    out.push("طلب جديد من " + D.siteName + " 🛵");
    out.push("المطعم: " + r.name);
    out.push("----------------");
    ls.forEach(function (l) { out.push(l.qty + " × " + l.name + " — " + (l.qty * l.price) + " ج.م"); });
    out.push("----------------");
    out.push("الإجمالي: " + total + " ج.م");
    out.push("الدفع: كاش عند الاستلام");
    out.push("----------------");
    out.push("الاسم: " + form.name);
    out.push("الموبايل: " + form.phone);
    out.push("العنوان: " + form.address);
    if (form.note) out.push("ملاحظات: " + form.note);
    return out.join("\n");
  }

  function renderConfirmSheet(r, msg, sentTo) {
    var target = sentTo === "restaurant" ? waLink(r.whatsapp, msg) : waLink(D.ownerWhatsApp, msg);
    var second = "";
    if (sentTo === "restaurant") {
      second = '<a class="btn btn-ghost btn-sm" href="' + waLink(D.ownerWhatsApp, msg) + '" target="_blank" rel="noopener">ابعت نسخة لصاحب الموقع</a>';
    }
    sheetTitle.textContent = "الطلب جاهز";
    sheetBody.innerHTML = '' +
      '<div class="done"><div class="big">✅</div>' +
        '<h3>' + (sentTo === "restaurant" ? "افتح واتساب وابعت الرسالة" : "الطلب راح على واتساب") + '</h3>' +
        '<p>' + (sentTo === "restaurant"
            ? "لو واتساب مفتحش، اضغط الزر تحت."
            : "المطعم لسه مش مربوط برقم واتساب، فالطلب بيروح لصاحب الموقع وهو يوصّله.") + '</p>' +
      '</div>' +
      '<div class="summary">' + esc(msg) + '</div>' +
      '<a class="btn btn-wa" href="' + target + '" target="_blank" rel="noopener">افتح واتساب تاني</a>' +
      second +
      '<button class="btn btn-ghost btn-sm" type="button" data-act="copy">انسخ الطلب</button>' +
      '<button class="btn btn-primary btn-sm" type="button" data-act="new-order">طلب جديد</button>';
  }

  /* ---------------- actions ---------------- */
  function submitOrder() {
    var r = restaurant(state.rid);
    if (!r) return;
    var name = (document.getElementById("i-name") || {}).value || "";
    var phone = (document.getElementById("i-phone") || {}).value || "";
    var addr = (document.getElementById("i-addr") || {}).value || "";
    var note = (document.getElementById("i-note") || {}).value || "";

    name = name.trim(); phone = phone.trim(); addr = addr.trim(); note = note.trim();

    var bad = false;
    function mark(fieldId, ok) {
      var el = document.getElementById(fieldId);
      if (!el) return;
      el.classList.toggle("bad", !ok);
      if (!ok && !bad) { bad = true; var i = el.querySelector("input,textarea"); if (i) i.focus(); }
    }
    mark("f-name", name.length >= 2);
    mark("f-phone", validPhone(phone));
    mark("f-addr", addr.length >= 5);
    if (bad) return;

    if (!cartLines(r).length) { closeSheet(); return; }

    var form = { name: name, phone: phone, address: addr, note: note };
    var msg = buildMessage(r, form);
    var sentTo = r.whatsapp ? "restaurant" : "owner";
    var url = sentTo === "restaurant" ? waLink(r.whatsapp, msg) : waLink(D.ownerWhatsApp, msg);

    state.msg = msg;
    state.sentTo = sentTo;

    delete cart[r.id];
    saveCart();

    try { window.open(url, "_blank", "noopener"); } catch (e) { location.href = url; }

    openSheet("confirm", "الطلب جاهز");
    renderConfirmSheet(r, msg, sentTo);
    syncControls();
  }

  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).catch(function () {});
      return;
    }
    var ta = document.createElement("textarea");
    ta.value = t;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-act]");
    if (!t) return;
    var act = t.getAttribute("data-act");
    var id = t.getAttribute("data-id");
    var r = restaurant(state.rid);

    if (act === "inc" && r) { setQty(r.id, id, qtyOf(r.id, id) + 1); syncControls(); return; }
    if (act === "dec" && r) { setQty(r.id, id, qtyOf(r.id, id) - 1); syncControls(); return; }
    if (act === "open-cart" && r) { openSheet("cart", "السلة"); renderCartSheet(); return; }
    if (act === "close-sheet") { closeSheet(); return; }
    if (act === "to-form" && r) { openSheet("form", "بيانات الطلب"); renderFormSheet(); return; }
    if (act === "submit") { submitOrder(); return; }
    if (act === "copy") { copyText(state.msg || ""); t.textContent = "اتنسخ ✓"; return; }
    if (act === "new-order") {
      closeSheet();
      if (r) { location.hash = "#/r/" + r.id; }
      window.scrollTo(0, 0);
      return;
    }
  });

  overlay.addEventListener("click", function (e) {
    if (e.target === overlay) closeSheet();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && state.sheet) closeSheet();
  });

  window.addEventListener("hashchange", function () {
    closeSheet();
    render();
    window.scrollTo(0, 0);
  });

  render();
})();
