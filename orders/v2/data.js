/* ============================================================
   بيانات الموقع — كل حاجة بتتعدل من هنا وبس
   ------------------------------------------------------------
   • عشان تغيّر سعر: غيّر الرقم اللي جانب "price".
   • عشان تضيف صنف: زوّد {"name": "...", "desc": "...", "price": 00}
     جوه الـ items بتاعة القسم.
   • عشان تحط رقم واتساب المطعم: اكتبه في "whatsapp"
     بالشكل 01xxxxxxxxx أو 201xxxxxxxxx — وهو فاضي دلوقتي
     معناها إن الطلبات بتروح لأحمد لحد ما الرقم يتحدد.
   • رقم فودافون كاش: في قسم payment تحت.
   ============================================================ */

window.VILLAGE_DATA = {
  siteName: "طلبات الهياتم",        // اسم شغل مؤقت — مش الاسم النهائي
  workingName: true,
  village: "الهياتم",
  ownerWhatsApp: "01240030988",      // أحمد — بيوصله نسخة من كل طلب
  ownerLabel: "أحمد",
  priceBanner: "الأسعار مبدئية وفي انتظار التأكيد",

  /* ---------- الصور ----------
     كل صورة ليها مسار في "img" جانب الصنف أو المطعم.
     عشان تحط صورة حقيقية: حط ملف بنفس الاسم في فولدر img
     (أي مقاس — الموقع بيقصّه لوحده)، أو غيّر المسار هنا.
     صور المطاعم (الغلاف) مقاسها المفضل 1600×900.
     صور الأصناف مربعة. */
  photoBand: ["img/band-heyatm.jpg", "img/food-grill.jpg", "img/food-chicken.jpg"],
  tempPhotoLabel: "صورة مؤقتة",
  tempPhotoLabelPlural: "صور مؤقتة",
  photoNote: "الصور اللي في الموقع مؤقتة — بتتستبدل بصور حقيقية من المطاعم.",
  deliveryNote: "كل مطعم بيوصّل بنفسه على موتوسيكله",

  /* ---------- الدفع ---------- */
  payment: {
    cashLabel: "كاش عند الاستلام",
    cashNote: "الدفع كاش عند الاستلام",
    vodafone: {
      enabled: true,
      label: "فودافون كاش",
      number: "01240030988",       // ← رقم المحفظة اللي العميل بيحوّل عليه (أكّده)
      holder: "أحمد",              // ← اسم صاحب المحفظة زي ما بيظهر للعميل (أكّده)
      note: "حوّل المبلغ على الرقم، وبعدها ارفع صورة التحويل. الطلب بيتأكد لما الصورة توصل."
    }
  },

  /* ---------- انضم لينا ---------- */
  join: {
    title: "انضم لينا",
    intro: "لو عندك مطعم في الهياتم سجّله معانا. ولو بتشتغل دليفري، سجّل في قائمة الانتظار وهنكلمك أول ما نبدأ توصيلنا.",
    restaurantCta: "سجّل مطعمك",
    restaurantNote: "مطعم أو محل أكل في الهياتم",
    driverCta: "سجّل كدليفري",
    driverNote: "قائمة انتظار — التوصيل دلوقتي من المطاعم",
    driverWaitNote: "التوصيل دلوقتي بيتعمل من المطاعم نفسها على موتوسيكلاتها. التسجيل هنا قائمة انتظار، وهنكلمك أول ما نبدأ توصيل بتاعنا.",
    transports: ["موتوسيكل", "توك توك", "عربية"],
    licence: ["أيوه", "لأ"]
  },

  /* ---------- حسابات إدارية (مش بتظهر للعميل) ----------
     دي أرقام الاتفاق بين الموقع والمطاعم.
     شاشة الأدمن (لسه بتتعمل) هي اللي بتعرضها لكل طلب.
     ممنوع تظهر في أي صفحة من صفحات العملاء. */
  admin: {
    commissionPerOrder: 10,   // ج.م — عمولة الموقع على كل طلب
    minOrder: 50              // ج.م — أقل قيمة طلب
    /* شاشة الأدمن هتحتاج كمان عدّاد الطلبات المكتملة لكل مطعم،
       عشان أحمد يعرف إمتى يبدأ التوصيل بتاعه.
       الطلبات هتتخزن في السيرفر بحالتها (جديد / مكتمل)، والعدّاد بيتحسب منها. */
  },

  restaurants: [
    {
      id: "reef-alsham",
      cover: "img/cover-reef-alsham.jpg",
      name: "ريف الشام",
      kind: "مشويات شامية",
      tagline: "كباب وكفتة على الفحم وشاورما عيش سوري",
      whatsapp: "",
      hours: "من 12 الظهر لـ 2 بعد نص الليل",
      sections: [
        {
          title: "الشاورما والمشويات",
          items: [
            { name: "شاورما لحم ساندوتش", desc: "عيش سوري، لحم، طحينة، مخلل", price: 90, img: "img/food-shawarma.jpg" },
            { name: "شاورما فراخ ساندوتش", desc: "عيش سوري، ثومية، مخلل", price: 75, img: "img/food-shawarma.jpg" },
            { name: "شيش طاووق (سيخ)", desc: "سيخ فراخ مشوي على الفحم", price: 95, img: "img/food-grill.jpg" },
            { name: "كباب لحم (نصف كيلو)", desc: "لحم بلدي مفروم على الفحم", price: 270, img: "img/food-grill.jpg" },
            { name: "كباب لحم (كيلو)", desc: "لحم بلدي مفروم على الفحم", price: 520, img: "img/food-grill.jpg" },
            { name: "كفتة مشوية (نصف كيلو)", desc: "كفتة لحمة بالبقدونس", price: 240, img: "img/food-grill.jpg" },
            { name: "كفتة مشوية (كيلو)", desc: "كفتة لحمة بالبقدونس", price: 450, img: "img/food-grill.jpg" },
            { name: "ريش ضاني (كيلو)", desc: "ريش على الفحم", price: 650, img: "img/food-grill.jpg" },
            { name: "طرب ساندوتش", desc: "شحم ولبن على عيش سوري", price: 95, img: "img/food-sides.jpg" },
            { name: "حمام محشي (واحدة)", desc: "محشي رز بالفرن", price: 190, img: "img/food-grill.jpg" }
          ]
        },
        {
          title: "المقبلات",
          items: [
            { name: "حمص بالطحينة", desc: "طبق وسط", price: 45, img: "img/food-sides.jpg" },
            { name: "متبل باذنجان", desc: "طبق وسط", price: 45, img: "img/food-sides.jpg" },
            { name: "تبولة", desc: "بقدونس وبرغل وليمون", price: 50, img: "img/food-drinks.jpg" },
            { name: "سلطة خضراء", desc: "طبق وسط", price: 30, img: "img/food-sides.jpg" },
            { name: "عيش صاج (5 أرغفة)", desc: "", price: 20, img: "img/food-sides.jpg" }
          ]
        },
        {
          title: "المشروبات",
          items: [
            { name: "كولا 330 مل", desc: "", price: 20, img: "img/food-drinks.jpg" },
            { name: "مياه معدنية", desc: "", price: 10, img: "img/food-drinks.jpg" },
            { name: "ليمون بالنعناع", desc: "كوباية كبيرة", price: 35, img: "img/food-drinks.jpg" }
          ]
        }
      ]
    },

    {
      id: "el-deek",
      cover: "img/cover-el-deek.jpg",
      name: "الديك بروست",
      kind: "بروست وفرايد تشيكن",
      tagline: "بروست مقرمش ووجبات عائلية",
      whatsapp: "",
      hours: "من 1 الضهر لـ 1 بالليل",
      sections: [
        {
          title: "البروست",
          items: [
            { name: "ربع فرخة بروست", desc: "مقرمش بالتوابل", price: 95, img: "img/food-chicken.jpg" },
            { name: "نصف فرخة بروست", desc: "مقرمش بالتوابل", price: 170, img: "img/food-chicken.jpg" },
            { name: "فرخة بروست كاملة", desc: "8 قطع", price: 300, img: "img/food-chicken.jpg" },
            { name: "وجبة ربع فرخة", desc: "عيش + بطاطس + كول سلو", price: 125, img: "img/food-sides.jpg" },
            { name: "وجبة نصف فرخة", desc: "عيش + بطاطس + كول سلو + مشروب", price: 215, img: "img/food-drinks.jpg" },
            { name: "ستربس (5 قطع)", desc: "صدور فراخ مقرمشة", price: 135, img: "img/food-chicken.jpg" },
            { name: "زنجر ساندوتش", desc: "فراخ حارة + مايونيز", price: 90, img: "img/food-chicken.jpg" }
          ]
        },
        {
          title: "إضافات",
          items: [
            { name: "بطاطس وسط", desc: "", price: 45, img: "img/food-sides.jpg" },
            { name: "بطاطس كبير", desc: "", price: 65, img: "img/food-sides.jpg" },
            { name: "كول سلو", desc: "", price: 30, img: "img/food-sides.jpg" },
            { name: "ريزو", desc: "رز بالشعرية", price: 35, img: "img/food-sides.jpg" },
            { name: "عيش إضافي", desc: "رغيف", price: 10, img: "img/food-sides.jpg" }
          ]
        },
        {
          title: "المشروبات",
          items: [
            { name: "كولا 330 مل", desc: "", price: 20, img: "img/food-drinks.jpg" },
            { name: "مياه معدنية", desc: "", price: 10, img: "img/food-drinks.jpg" },
            { name: "عصير مانجو", desc: "كوباية", price: 35, img: "img/food-drinks.jpg" }
          ]
        }
      ]
    },

    {
      id: "awlads-elshef",
      cover: "img/cover-awlads-elshef.jpg",
      name: "اولاد الشيف",
      kind: "ساندوتشات ووجبات سريعة",
      tagline: "كبدة وسجق وفلافل وبرجر وبيتزا",
      whatsapp: "",
      hours: "من 8 الصبح لـ 2 بعد نص الليل",
      sections: [
        {
          title: "الساندوتشات",
          items: [
            { name: "كبدة إسكندراني", desc: "فلفل وكمون على الصاج", price: 60, img: "img/food-sandwich.jpg" },
            { name: "سجق بلدي", desc: "سجق بالطماطم والفلفل", price: 55, img: "img/food-meat.jpg" },
            { name: "فلافل", desc: "طعمية بلدي + طحينة", price: 20, img: "img/food-sides.jpg" },
            { name: "بطاطس ساندوتش", desc: "", price: 25, img: "img/food-sides.jpg" },
            { name: "دجاج مشوي", desc: "صدور مشوية", price: 75, img: "img/food-grill.jpg" },
            { name: "شاورما فراخ", desc: "", price: 70, img: "img/food-shawarma.jpg" }
          ]
        },
        {
          title: "الوجبات",
          items: [
            { name: "برجر لحمة", desc: "لحمة بلدي + جبنة", price: 80, img: "img/food-meat.jpg" },
            { name: "دبل برجر", desc: "قطعتين لحمة", price: 120, img: "img/food-meat.jpg" },
            { name: "وجبة برجر", desc: "برجر + بطاطس + مشروب", price: 120, img: "img/food-drinks.jpg" },
            { name: "بيتزا مارجريتا (وسط)", desc: "جبنة وموتزاريلا", price: 120, img: "img/food-sandwich.jpg" },
            { name: "بيتزا سجق (وسط)", desc: "", price: 150, img: "img/food-meat.jpg" },
            { name: "بيتزا فراخ (وسط)", desc: "", price: 160, img: "img/food-chicken.jpg" },
            { name: "مكرونة بشاميل", desc: "طبق", price: 95, img: "img/food-sandwich.jpg" }
          ]
        },
        {
          title: "إضافات ومشروبات",
          items: [
            { name: "بطاطس", desc: "طبق", price: 35, img: "img/food-sides.jpg" },
            { name: "كاتشب / مايونيز", desc: "", price: 5, img: "img/food-sides.jpg" },
            { name: "كولا 330 مل", desc: "", price: 20, img: "img/food-drinks.jpg" },
            { name: "مياه معدنية", desc: "", price: 10, img: "img/food-drinks.jpg" }
          ]
        }
      ]
    },

    {
      id: "lahoum-center",
      cover: "img/cover-lahoum-center.jpg",
      name: "لحوم سنتر",
      kind: "لحوم طازجة وجاهزة",
      tagline: "لحوم بلدي طازة بالكيلو وأطباق جاهزة على النار",
      whatsapp: "",
      hours: "من 9 الصبح لـ 11 بالليل",
      sections: [
        {
          title: "لحوم طازجة (بالكيلو)",
          items: [
            { name: "لحمة كندوز بلدي", desc: "كيلو", price: 520, img: "img/food-meat.jpg" },
            { name: "لحمة ضاني", desc: "كيلو", price: 600, img: "img/food-meat.jpg" },
            { name: "رقبة ضاني", desc: "كيلو", price: 560, img: "img/food-meat.jpg" },
            { name: "بانيه فراخ", desc: "كيلو", price: 340, img: "img/food-chicken.jpg" },
            { name: "فراخ بلدي كاملة", desc: "كيلو", price: 200, img: "img/food-chicken.jpg" },
            { name: "سجق بلدي", desc: "كيلو", price: 400, img: "img/food-meat.jpg" },
            { name: "كفتة جاهزة", desc: "كيلو", price: 430, img: "img/food-grill.jpg" },
            { name: "طرب", desc: "كيلو", price: 470, img: "img/food-grill.jpg" }
          ]
        },
        {
          title: "جاهز على النار",
          items: [
            { name: "طاجن لحمة بالبصل", desc: "طاجن فخار", price: 190, img: "img/food-grill.jpg" },
            { name: "كفتة مشوية (نصف كيلو)", desc: "جاهزة على الفحم", price: 240, img: "img/food-grill.jpg" },
            { name: "ريش مشوية (نصف كيلو)", desc: "جاهزة على الفحم", price: 340, img: "img/food-grill.jpg" },
            { name: "سجق إسكندراني (طبق)", desc: "بالطماطم والفلفل", price: 150, img: "img/food-meat.jpg" }
          ]
        }
      ]
    },

    {
      id: "shawarma",
      cover: "img/cover-shawarma.jpg",
      name: "شاورما",
      kind: "شاورما وأطباق",
      tagline: "شاورما فراخ ولحم سوري وأطباق",
      whatsapp: "",
      hours: "من 12 الضهر لـ 3 بعد نص الليل",
      sections: [
        {
          title: "الساندوتشات",
          items: [
            { name: "شاورما فراخ عيش سوري", desc: "ثومية ومخلل", price: 75, img: "img/food-shawarma.jpg" },
            { name: "شاورما لحم عيش سوري", desc: "طحينة ومخلل", price: 90, img: "img/food-shawarma.jpg" },
            { name: "شاورما فراخ دبل", desc: "لحم مضاعف", price: 125, img: "img/food-shawarma.jpg" },
            { name: "شاورما لحم دبل", desc: "لحم مضاعف", price: 145, img: "img/food-shawarma.jpg" },
            { name: "شاورما فراخ عيش بلدي", desc: "", price: 70, img: "img/food-shawarma.jpg" }
          ]
        },
        {
          title: "الأطباق",
          items: [
            { name: "صحن شاورما فراخ", desc: "عيش + بطاطس + ثومية", price: 150, img: "img/food-shawarma.jpg" },
            { name: "صحن شاورما لحم", desc: "عيش + بطاطس + طحينة", price: 170, img: "img/food-shawarma.jpg" },
            { name: "صحن مشكل شاورما", desc: "فراخ ولحم", price: 180, img: "img/food-shawarma.jpg" },
            { name: "بطاطس مقلية", desc: "طبق", price: 40, img: "img/food-sides.jpg" },
            { name: "طحينة / ثومية", desc: "علبة صغيرة", price: 15, img: "img/food-sides.jpg" }
          ]
        },
        {
          title: "المشروبات",
          items: [
            { name: "كولا 330 مل", desc: "", price: 20, img: "img/food-drinks.jpg" },
            { name: "مياه معدنية", desc: "", price: 10, img: "img/food-drinks.jpg" },
            { name: "عصير مانجو", desc: "كوباية", price: 35, img: "img/food-drinks.jpg" }
          ]
        }
      ]
    }
  ]
};
