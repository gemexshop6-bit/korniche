/* ============================================================
   طلبات القرية — منطق الموقع
   ============================================================ */
(function () {
  "use strict";

  var D = window.VILLAGE_DATA;
  var P = D.payment || {};
  var CART_KEY = "village_cart_v1";

  var app = document.getElementById("app");
  var overlay = document.getElementById("sheet-overlay");
  var sheetBody = document.getElementById("sheet-body");
  var sheetTitle = document.getElementById("sheet-title");
  var cartbar = document.getElementById("cartbar");

  var state = { rid: null, sheet: null, pay: "cash", shot: null, shotURL: null, msg: "", sentTo: "" };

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

  var ICONS = {
    pin: '<path d="M12 21s6.8-6 6.8-11A6.8 6.8 0 1 0 5.2 10c0 5 6.8 11 6.8 11z"/><circle cx="12" cy="10" r="2.5"/>',
    chev: '<path d="M14.5 6L8.5 12l6 6"/>',
    back: '<path d="M9.5 6l6 6-6 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5l3.2 2"/>',
    bike: '<circle cx="6" cy="17.5" r="3"/><circle cx="18" cy="17.5" r="3"/><path d="M9 17.5h6l-3.2-6.5H9.5"/><path d="M13.5 11l1.8-2.5H18"/>',
    cash: '<rect x="3" y="7" width="18" height="10" rx="2"/><circle cx="12" cy="12" r="2.4"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2.4"/><path d="M10.8 18h2.4"/>',
    camera: '<path d="M4 8.5h3l1.8-2h6.4l1.8 2h3v10H4z"/><circle cx="12" cy="13" r="3"/>',
    check: '<path d="M4.5 12.5l4.8 4.8L19.5 7"/>',
    warn: '<path d="M12 4.2l8.6 15.2H3.4z"/><path d="M12 10v4"/><path d="M12 16.6h.01"/>',
    tool: '<path d="M14.2 6.2a4 4 0 015.6 5.6l-8.4 8.4-5.6-5.6 8.4-8.4z"/><path d="M6.5 17.5l-.9.9"/>'
  };

  function ic(name) {
    return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }

  function mark(r) {
    var w = String(r.name || "").trim().split(/\s+/)[0] || "";
    if (w.length > 6) w = w.slice(0, 6);
    return '<span class="mk">' + esc(w) + '</span>';
  }

  function restaurant(id) {
    for (var i = 0; i < D.restaurants.length; i++) if (D.restaurants[i].id === id) return D.restaurants[i];
    return null;
  }

  function itemIndex(r) {
    var out = [];
    r.sections.forEach(function (sec, si) {
      sec.items.forEach(function (it, ii) {
        out.push({ id: "s" + si + "i" + ii, name: it.name, desc: it.desc || "", price: Number(it.price) });
      });
    });
    return out;
  }

  function qtyOf(rid, iid) { var c = cart[rid]; return (c && c[iid]) || 0; }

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

  /* ---------------- phones ---------------- */
  function digits(s) { return String(s || "").replace(/\D/g, ""); }

  function waNumber(num) {
    var d = digits(num);
    if (!d) return "";
    if (d.indexOf("00") === 0) d = d.slice(2);
    if (d.charAt(0) === "0") d = "20" + d.slice(1);
    else if (d.indexOf("20") !== 0) d = "20" + d;
    return d;
  }

  function waLink(num, text) { return "https://wa.me/" + waNumber(num) + "?text=" + encodeURIComponent(text); }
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
          '<div class="thumb">' + mark(r) + '</div>' +
          '<div class="body">' +
            '<h3>' + esc(r.name) + '</h3>' +
            '<p class="kind">' + esc(r.kind) + '</p>' +
            '<p class="tag">' + esc(r.tagline) + '</p>' +
          '</div>' +
          '<span class="go">' + ic('chev') + '</span>' +
        '</a>';
    }).join("");

    var payLine = esc(P.cashLabel || "كاش عند الاستلام");
    if (P.vodafone && P.vodafone.enabled) payLine += " أو " + esc(P.vodafone.label);

    app.innerHTML = '' +
      '<header class="brandbar">' +
        '<div class="brand">' +
          '<span class="bmark">' + ic('pin') + '</span>' +
          '<span class="btext"><b>طلبات</b><i>' + esc(D.village) + '</i></span>' +
        '</div>' +
        '<span class="tag-pill">نسخة تجريبية</span>' +
      '</header>' +

      '<section class="hero">' +
        '<div class="hero-glow"></div>' +
        '<p class="kicker">أهل ' + esc(D.village) + '</p>' +
        '<h2>الأكل اللي بتشتهيه<br>يوصلك لحد البيت</h2>' +
        '<p class="hero-sub">اطلب من مطاعم ' + esc(D.village) + '، والمطعم يجهّز ويوصّل بنفسه على موتوسيكله.</p>' +
        '<div class="hero-chips">' +
          '<span>' + D.restaurants.length + ' مطاعم</span>' +
          '<span>توصيل داخل ' + esc(D.village) + '</span>' +
          '<span>' + payLine + '</span>' +
        '</div>' +
      '</section>' +

      '<div class="wrap">' +
        '<div class="section-title"><span class="bar"></span>المطاعم<span class="count">' + D.restaurants.length + '</span></div>' +
        '<div class="cards">' + cards + '</div>' +

        '<div class="section-title"><span class="bar"></span>الصيانات</div>' +
        '<div class="panel dashed">' +
          '<div class="head"><span class="emoji">' + ic('tool') + '</span><h3>صيانات وخدمات</h3><span class="badge">قريبًا</span></div>' +
          '<p>القسم ده لسه بيتجهز. هيتضاف فيه ورش وصنايعية ' + esc(D.village) + ' وأرقامهم.</p>' +
          '<div class="tags"><span>كهربا</span><span>سباكة</span><span>نجارة</span><span>صيانة أجهزة</span><span>تكييف</span></div>' +
        '</div>' +

        '<div class="section-title"><span class="bar"></span>إزاي بيشتغل؟</div>' +
        '<div class="panel">' +
          '<ol class="steps">' +
            '<li>تختار المطعم والأصناف وتحطها في السلة.</li>' +
            '<li>تكتب اسمك ورقمك وعنوانك، وتختار طريقة الدفع: ' + payLine + '.</li>' +
            '<li>الطلب يروح للمطعم، وهو يوصّلك على الموتوسيكل.</li>' +
            (P.vodafone && P.vodafone.enabled ? '<li>لو فودافون كاش: تحوّل المبلغ وترفع صورة التحويل، والطلب يتأكد لما التحويل يتشاف.</li>' : '') +
          '</ol>' +
        '</div>' +

        '<div class="footer">' +
          'نسخة تجريبية من <b>طلبات ' + esc(D.village) + '</b> — الأسعار لسه مبدئية.<br>بتتعمل لأهل ' + esc(D.village) + '.' +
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
      return '<div class="menu-section"><h3><span class="bar"></span>' + esc(sec.title) + '</h3>' + items + '</div>';
    }).join("");

    app.innerHTML = '' +
      '<header class="topbar">' +
        '<a class="back" href="#/" aria-label="رجوع">' + ic('back') + '</a>' +
        '<div class="wm"><b>طلبات</b><i>' + esc(D.village) + '</i></div>' +
      '</header>' +

      '<section class="rhero">' +
        '<div class="rhero-in">' +
          '<div class="rtile">' + mark(r) + '</div>' +
          '<div class="rhero-txt">' +
            '<h2>' + esc(r.name) + '</h2>' +
            '<p class="kind">' + esc(r.kind) + '</p>' +
          '</div>' +
        '</div>' +
        '<p class="tagline">' + esc(r.tagline) + '</p>' +
        '<div class="rhero-meta">' +
          (r.hours ? '<span>' + ic('clock') + ' ' + esc(r.hours) + '</span>' : '') +
          '<span>' + ic('bike') + ' توصيل على موتوسيكل المطعم</span>' +
        '</div>' +
      '</section>' +

      '<div class="wrap">' +
        '<div class="notice"><span class="i">' + ic('warn') + '</span><span>' + esc(D.priceBanner) + '</span></div>' +
        sections +
        '<div class="footer">الأسعار بتتحدّث من صاحب المطعم.<br>طلبات ' + esc(D.village) + '</div>' +
      '</div>';

    updateCartBar();
  }

  /* ---------------- cart bar ---------------- */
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
      '<div class="totalrow"><span>الإجمالي</span><span class="v">' + money(cartTotal(r)) + '</span></div>' +
      '<p class="hint">' + esc(D.deliveryNote) + '</p>' +
      '<button class="btn btn-primary" type="button" data-act="to-form">كمّل الطلب</button>' +
      '<button class="btn btn-ghost btn-sm" type="button" data-act="close-sheet">رجّع للقائمة</button>';
  }

  /* ---------------- order form ---------------- */
  function paySectionHtml(total) {
    var vc = P.vodafone || {};
    var html = '' +
      '<div class="pay-title">طريقة الدفع</div>' +
      '<div class="pay-opts">' +
        '<button type="button" class="pay-opt is-on" data-act="pay" data-pay="cash">' + ic('cash') + ' ' + esc(P.cashLabel || "كاش عند الاستلام") + '<small>الافتراضي</small></button>' +
        (vc.enabled
          ? '<button type="button" class="pay-opt" data-act="pay" data-pay="vodafone">' + ic('phone') + ' ' + esc(vc.label) + '<small>تحويل على المحفظة</small></button>'
          : '') +
      '</div>';

    if (vc.enabled) {
      html += '' +
        '<div class="vc" id="vc-box" hidden>' +
          '<div class="vc-num"><span>حوّل على رقم</span><strong>' + esc(vc.number) + '</strong>' +
            '<button type="button" class="mini" data-act="copy-vc">نسخ</button></div>' +
          '<p class="vc-hint">حوّل <b>' + money(total) + '</b> من فودافون كاش على الرقم ده' +
            (vc.holder ? ' (باسم ' + esc(vc.holder) + ')' : '') + '، وبعدها ارفع صورة التحويل.</p>' +
          '<label class="upload" id="shot-label" for="i-shot">' + ic('camera') + ' ارفع صورة التحويل (مطلوب)</label>' +
          '<input id="i-shot" type="file" accept="image/*" hidden>' +
          '<div class="shot-prev" id="shot-prev" hidden></div>' +
          '<div class="field" style="margin-top:10px"><label for="i-ref">رقم عملية التحويل (اختياري)</label>' +
            '<input id="i-ref" type="text" inputmode="numeric" placeholder="الرقم اللي في رسالة فودافون"></div>' +
        '</div>';
    }
    return html;
  }

  function renderFormSheet() {
    var r = restaurant(state.rid);
    if (!r) return;
    sheetTitle.textContent = "بيانات الطلب";
    sheetBody.innerHTML = '' +
      '<div class="field" id="f-name"><label for="i-name">الاسم</label>' +
        '<input id="i-name" type="text" autocomplete="name" placeholder="اسمك">' +
        '<div class="err">اكتب اسمك</div></div>' +
      '<div class="field" id="f-phone"><label for="i-phone">رقم الموبايل</label>' +
        '<input id="i-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx">' +
        '<div class="err">اكتب رقم موبايل صح (11 رقم يبدأ بـ 01)</div></div>' +
      '<div class="field" id="f-addr"><label for="i-addr">العنوان</label>' +
        '<textarea id="i-addr" placeholder="الشارع، رقم العمارة، علامة جنب البيت"></textarea>' +
        '<div class="err">اكتب عنوان واضح</div></div>' +
      '<div class="field"><label for="i-note">ملاحظات (اختياري)</label>' +
        '<input id="i-note" type="text" placeholder="مثلاً: من غير مخلل، الجرس بايظ"></div>' +
      paySectionHtml(cartTotal(r)) +
      '<div class="totalrow"><span>الإجمالي</span><span class="v">' + money(cartTotal(r)) + '</span></div>' +
      '<button class="btn btn-primary" id="btn-send" type="button" data-act="submit">إرسال الطلب على واتساب</button>' +
      '<button class="btn btn-ghost btn-sm" type="button" data-act="open-cart">رجوع للسلة</button>' +
      '<p class="hint">هيتفتح واتساب برسالة فيها كل الطلب — ابعت الرسالة عشان الطلب يوصل.</p>';

    state.pay = "cash";
    state.shot = null;
    updateSendBtn();
  }

  function setPay(m) {
    state.pay = m;
    var opts = document.querySelectorAll(".pay-opt");
    for (var i = 0; i < opts.length; i++) opts[i].classList.toggle("is-on", opts[i].getAttribute("data-pay") === m);
    var box = document.getElementById("vc-box");
    if (box) box.hidden = m !== "vodafone";
    updateSendBtn();
  }

  function updateSendBtn() {
    var b = document.getElementById("btn-send");
    if (!b) return;
    var need = state.pay === "vodafone" && !state.shot;
    b.disabled = need;
    b.textContent = need ? "ارفع صورة التحويل الأول" : "إرسال الطلب على واتساب";
  }

  function onShotPicked(input) {
    var f = input && input.files && input.files[0];
    if (!f) return;
    state.shot = f;
    if (state.shotURL) { try { URL.revokeObjectURL(state.shotURL); } catch (e) {} }
    state.shotURL = URL.createObjectURL(f);
    var lab = document.getElementById("shot-label");
    if (lab) { lab.classList.add("ok"); lab.innerHTML = ic('check') + ' صورة التحويل اتحددت — اضغط لتغييرها'; }
    var prev = document.getElementById("shot-prev");
    if (prev) { prev.hidden = false; prev.innerHTML = '<img alt="صورة التحويل" src="' + state.shotURL + '">'; }
    updateSendBtn();
  }

  /* ---------------- message ---------------- */
  function buildMessage(r, form) {
    var ls = cartLines(r);
    var total = cartTotal(r);
    var vc = P.vodafone || {};
    var out = [];
    out.push("طلب جديد من " + D.siteName + " 🛵");
    out.push("المطعم: " + r.name);
    out.push("----------------");
    ls.forEach(function (l) { out.push(l.qty + " × " + l.name + " — " + (l.qty * l.price) + " ج.م"); });
    out.push("----------------");
    out.push("الإجمالي: " + total + " ج.م");
    if (form.pay === "vodafone") {
      out.push("الدفع: " + (vc.label || "فودافون كاش") + " — في انتظار صورة التحويل");
      if (form.ref) out.push("رقم عملية التحويل: " + form.ref);
    } else {
      out.push("الدفع: " + (P.cashNote || "كاش عند الاستلام"));
    }
    out.push("----------------");
    out.push("الاسم: " + form.name);
    out.push("الموبايل: " + form.phone);
    out.push("العنوان: " + form.address);
    if (form.note) out.push("ملاحظات: " + form.note);
    return out.join("\n");
  }

  function renderConfirmSheet(r, msg, sentTo, pay) {
    var vc = P.vodafone || {};
    var ownerUrl = waLink(D.ownerWhatsApp, msg);
    var restUrl = r.whatsapp ? waLink(r.whatsapp, msg) : "";
    var primary = sentTo === "restaurant" ? restUrl : ownerUrl;
    var isVoda = pay === "vodafone";

    var html = '' +
      '<div class="done"><div class="big">' + ic('check') + '</div>' +
        '<h3>' + (sentTo === "restaurant" ? "الطلب جاهز في واتساب" : "الطلب راح على واتساب") + '</h3>' +
        '<p>' + (sentTo === "restaurant"
            ? "ابعت الرسالة للمطعم عشان يبدأ يجهّز الطلب."
            : "المطعم لسه مش مربوط برقم واتساب، فالطلب بيروح لصاحب الموقع وهو يوصّله.") + '</p>' +
      '</div>';

    if (isVoda) {
      html += '<div class="warn"><span>' + ic('phone') + '</span><span>الطلب مش بيتأكد غير لما صورة التحويل توصل. ابعت الصورة في نفس محادثة واتساب.</span></div>';
      if (state.shotURL) html += '<div class="shot-prev"><img alt="صورة التحويل" src="' + state.shotURL + '"></div>';
    }

    html += '<div class="summary">' + esc(msg) + '</div>';

    html += '<a class="btn btn-primary" href="' + primary + '" target="_blank" rel="noopener">' +
      (sentTo === "restaurant" ? "افتح واتساب المطعم تاني" : "افتح واتساب تاني") + '</a>';

    if (sentTo === "restaurant") {
      html += '<a class="btn btn-ghost btn-sm" href="' + ownerUrl + '" target="_blank" rel="noopener">' +
        (isVoda ? "ابعت الطلب وصورة التحويل لأحمد" : "ابعت نسخة لصاحب الموقع") + '</a>';
    } else if (isVoda) {
      html += '<a class="btn btn-ghost btn-sm" href="' + ownerUrl + '" target="_blank" rel="noopener">افتح محادثة التحويل</a>';
    }

    html += '<button class="btn btn-ghost btn-sm" type="button" data-act="copy">انسخ الطلب</button>' +
      '<button class="btn btn-primary btn-sm" type="button" data-act="new-order">طلب جديد</button>';

    sheetBody.innerHTML = html;
  }

  /* ---------------- submit ---------------- */
  function submitOrder() {
    var r = restaurant(state.rid);
    if (!r) return;
    var name = ((document.getElementById("i-name") || {}).value || "").trim();
    var phone = ((document.getElementById("i-phone") || {}).value || "").trim();
    var addr = ((document.getElementById("i-addr") || {}).value || "").trim();
    var note = ((document.getElementById("i-note") || {}).value || "").trim();
    var ref = ((document.getElementById("i-ref") || {}).value || "").trim();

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

    if (state.pay === "vodafone" && !state.shot) { updateSendBtn(); return; }
    if (!cartLines(r).length) { closeSheet(); return; }

    var form = { name: name, phone: phone, address: addr, note: note, pay: state.pay, ref: ref };
    var msg = buildMessage(r, form);
    var sentTo = r.whatsapp ? "restaurant" : "owner";
    var url = sentTo === "restaurant" ? waLink(r.whatsapp, msg) : waLink(D.ownerWhatsApp, msg);

    state.msg = msg;
    state.sentTo = sentTo;

    delete cart[r.id];
    saveCart();

    try { window.open(url, "_blank", "noopener"); } catch (e) { location.href = url; }

    openSheet("confirm", "الطلب جاهز");
    renderConfirmSheet(r, msg, sentTo, form.pay);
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

  /* ---------------- events ---------------- */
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
    if (act === "pay") { setPay(t.getAttribute("data-pay")); return; }
    if (act === "copy-vc") { copyText((P.vodafone || {}).number || ""); t.textContent = "اتنسخ ✓"; return; }
    if (act === "submit") { submitOrder(); return; }
    if (act === "copy") { copyText(state.msg || ""); t.textContent = "اتنسخ ✓"; return; }
    if (act === "new-order") {
      closeSheet();
      if (r) location.hash = "#/r/" + r.id;
      window.scrollTo(0, 0);
      return;
    }
  });

  document.addEventListener("change", function (e) {
    if (e.target && e.target.id === "i-shot") onShotPicked(e.target);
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
