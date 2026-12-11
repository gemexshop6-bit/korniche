const U = require('./util');

const CSS = `
*{box-sizing:border-box}
body{margin:0;background:#F6F8FF;color:#0E1220;font-family:"Noto Kufi Arabic",system-ui,-apple-system,"Segoe UI",Tahoma,Arial,sans-serif;font-size:15px;line-height:1.7}
a{color:#1B4DE4;text-decoration:none}
.wrap{max-width:720px;margin:0 auto;padding:14px 14px 40px}
.top{background:#1B4DE4;color:#fff;padding:12px 16px;display:flex;align-items:center;gap:10px;position:sticky;top:0;z-index:5}
.top b{font-size:15px}
.top .sub{font-size:11px;opacity:.85}
.top form{margin-inline-start:auto}
.card{background:#fff;border:1px solid #E6EAF6;border-radius:16px;padding:14px;margin-bottom:12px;box-shadow:0 4px 14px rgba(16,33,120,.06)}
.row{display:flex;align-items:center;gap:10px;justify-content:space-between}
.muted{color:#5B6178;font-size:12px}
.tiny{color:#8E94A8;font-size:11px}
.pill{display:inline-block;font-size:10.5px;font-weight:700;border-radius:999px;padding:2px 9px;background:#EBEFFD;color:#0B2168}
.pill.ok{background:#E7F6EC;color:#1B6E3A}
.pill.warn{background:#FFF3E0;color:#8A4B00}
.pill.bad{background:#FDECEC;color:#9B1C1C}
.btn{display:inline-block;border:0;border-radius:12px;padding:10px 14px;font-weight:800;font-size:13px;background:#1B4DE4;color:#fff;cursor:pointer}
.btn.ghost{background:#EBEFFD;color:#0B2168}
.btn.ok{background:#1B7F45}
.btn.sm{padding:7px 11px;font-size:12px;border-radius:10px}
.btn.wide{display:block;width:100%;text-align:center;margin-top:8px}
h1{font-size:18px;margin:0 0 4px}
h2{font-size:15px;margin:16px 0 8px}
h3{font-size:14px;margin:0 0 6px}
table{width:100%;border-collapse:collapse;font-size:12.5px}
th,td{text-align:right;padding:7px 6px;border-bottom:1px solid #EEF1FA;vertical-align:top}
th{color:#5B6178;font-size:11px;font-weight:700}
input,textarea,select{width:100%;padding:9px 11px;border:1.5px solid #E6EAF6;border-radius:11px;background:#F6F8FF;font-family:inherit;font-size:14px;color:#0E1220}
input:focus,textarea:focus,select:focus{outline:0;border-color:#3C6BF3;background:#fff}
label{display:block;font-size:11.5px;font-weight:700;margin:10px 0 4px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.items{font-size:12.5px;color:#5B6178;margin:6px 0 0}
.items div{display:flex;justify-content:space-between;gap:8px}
.total{font-weight:800;color:#1B4DE4;margin-top:6px}
.empty{text-align:center;color:#8E94A8;font-size:12.5px;padding:18px 6px}
.nav{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}
.nav a{background:#fff;border:1px solid #E6EAF6;border-radius:999px;padding:6px 12px;font-size:12px;font-weight:700}
.nav a.on{background:#1B4DE4;color:#fff;border-color:#1B4DE4}
.photo{max-width:100%;border-radius:12px;border:1px solid #E6EAF6}
`;

function page({ title, heading, sub, body, nav, right }) {
  return `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${U.esc(title)}</title>
<link rel="stylesheet" href="/fonts.css">
<style>${CSS}</style></head>
<body>
<div class="top">
  <div><b>${U.esc(heading || title)}</b><div class="sub">${U.esc(sub || '')}</div></div>
  ${right || ''}
</div>
<div class="wrap">
${nav || ''}
${body}
</div>
</body></html>`;
}

module.exports = { page };
