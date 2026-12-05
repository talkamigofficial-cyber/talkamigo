// Makes the picture shown when a link to the website is shared (WhatsApp, iMessage, Instagram…): public/img/share-<lang>.jpg, 1200×630.
// Design chosen by the founder on 5 Dec 2026: red background, name on a white plate, the chat screen in that language.
// Run from website/:  NODE_PATH=$(npm root -g) node tools/share-image.cjs      (texts below must match hero.p / hero.soon in src/i18n)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'public');
const T = {
  en: ["Real conversations with real people, in the language you're learning.", 'Coming soon to iPhone and Android'],
  fr: ['De vraies conversations avec de vraies personnes, dans la langue que tu apprends.', 'Bientôt sur iPhone et Android'],
  es: ['Conversaciones reales con personas reales, en el idioma que estás aprendiendo.', 'Muy pronto en iPhone y Android'],
  pt: ['Conversas reais com pessoas reais, no idioma que você está aprendendo.', 'Em breve para iPhone e Android'],
  de: ['Echte Gespräche mit echten Menschen, in der Sprache, die du lernst.', 'Bald für iPhone und Android'],
  it: ['Conversazioni vere con persone vere, nella lingua che stai imparando.', 'Presto su iPhone e Android'],
  ja: ['学んでいる言語で、実在の人と本物の会話を。', 'iPhoneとAndroidで近日公開'],
  ar: ['محادثات حقيقية مع أشخاص حقيقيين، باللغة التي تتعلمها.', 'قريبًا على iPhone و Android'],
};
const uri = (f, type) => `data:${type};base64,` + fs.readFileSync(path.join(root, f)).toString('base64');
const html = (lang) => `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{font-family:Inter,system-ui,'Noto Sans CJK JP','Noto Sans Arabic',sans-serif}
.c{width:1200px;height:630px;position:relative;overflow:hidden;display:flex;align-items:center;padding:0 80px;background:linear-gradient(135deg,#FF3B2F,#EC1423 35%,#850612 78%,#3E0309);color:#fff}
.sw{position:absolute;inset:0;background:radial-gradient(600px 300px at 85% 0%,rgba(255,255,255,.16),transparent 70%),radial-gradient(500px 400px at 0% 100%,rgba(255,120,110,.22),transparent 70%)}
.t{display:grid;gap:26px;max-width:640px;position:relative;z-index:2}
.plate{justify-self:start;background:#fff;color:#111114;border-radius:28px;padding:14px 34px;font-weight:800;font-size:92px;letter-spacing:-.035em;line-height:1.1;box-shadow:0 18px 50px rgba(62,3,9,.4)}
.plate b{color:#E0101F}
.tag{font-size:46px;font-weight:800;letter-spacing:-.02em}
.sub{font-size:27px;line-height:1.35;opacity:.92;max-width:560px}
.soon{justify-self:start;font-size:21px;font-weight:700;border-radius:999px;padding:10px 22px;background:rgba(255,255,255,.18)}
.ph{position:absolute;right:90px;top:70px;width:300px;border-radius:44px;border:9px solid #0B0B0E;box-shadow:0 30px 80px rgba(0,0,0,.35);transform:rotate(4deg);background:#0B0B0E}
.ph img{display:block;width:100%;border-radius:35px}
.ic{position:absolute;right:330px;bottom:54px;width:120px;border-radius:28px;transform:rotate(-8deg);box-shadow:0 16px 40px rgba(0,0,0,.3);z-index:3}
</style><div class="c"><div class="sw"></div><div class="t"><span class="plate">Talk<b>Amigo</b></span><div class="tag">Speak. Connect. Belong.</div><div class="sub" dir="auto">${T[lang][0]}</div><span class="soon" dir="auto">${T[lang][1]}</span></div>
<div class="ph"><img src="${uri(`screens/${lang}/chat.webp`, 'image/webp')}"></div><img class="ic" src="${uri('img/icon-560.webp', 'image/webp')}"></div>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  for (const lang of (process.argv[2] ? process.argv[2].split(',') : Object.keys(T))) { await p.setContent(html(lang), { waitUntil: 'load' }); await p.screenshot({ path: path.join(root, 'img', `share-${lang}.jpg`), type: 'jpeg', quality: 88 }); console.log('made share-' + lang + '.jpg'); }
  await b.close();
})();
