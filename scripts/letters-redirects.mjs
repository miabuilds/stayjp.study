// 電子報 2026-12-18 搬到 miabuilds.dev/letters/。這支把 stayjp.study/letters/ 底下的舊頁面換成轉址頁
// （GitHub Pages 沒有伺服器轉址，只能用 meta refresh＋JS；JS 會帶著 ?t= 這類參數過去，信裡的舊連結才不會壞）。
// feed.json 不動。用法：node scripts/letters-redirects.mjs
import fs from "fs";
import path from "path";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DIR = path.join(ROOT, "letters");
const NEW = "https://miabuilds.dev/letters/";
const stub = (to) => `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>一人公司實驗室搬家了</title><meta name="robots" content="noindex"><link rel="canonical" href="${to}">
<meta http-equiv="refresh" content="0;url=${to}">
<script>location.replace(${JSON.stringify(to)}+location.search+location.hash)</script></head>
<body style="font-family:-apple-system,'PingFang TC','Noto Sans TC',sans-serif;padding:40px 20px;text-align:center;line-height:1.8">
<p>電子報「一人公司實驗室」搬到新網址了。</p><p><a href="${to}">${to}</a></p></body></html>
`;
let n = 0;
for (const f of fs.readdirSync(DIR)) {
  if (!f.endsWith(".html") || f.endsWith(".email.html")) continue;
  const slug = f.replace(/\.html$/, "");
  const to = slug === "index" ? NEW : NEW + (slug === "prefs" ? "prefs.html" : slug);
  fs.writeFileSync(path.join(DIR, f), stub(to)); n++;
  console.log(f, "→", to);
}
console.log("轉址頁", n, "個");
