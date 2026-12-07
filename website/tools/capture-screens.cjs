// Re-makes the phone pictures in public/screens/<lang>/ from the app prototype (docs/handoff/talkamigo-beta.html).
// The app's own buttons follow its language setting; this script also puts the EXAMPLE content (messages, bios, room and
// lesson titles, the Flick) into the same language, so a visitor can read everything on the phone.
// Run:  NODE_PATH=$(npm root -g) node tools/capture-screens.cjs <output-folder> <photo-for-the-flick.jpg> [de,it]   then convert to webp (see README).
// English, French and Spanish are set up below; every later language comes from tools/screens/<code>.json (see tools/screens/_template.md).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const out = process.argv[2], still = 'data:image/jpeg;base64,' + fs.readFileSync(process.argv[3]).toString('base64');
const PROTO = 'file://' + path.resolve(__dirname, '../../docs/handoff/talkamigo-beta.html');
const C = {
  en: { app: 'English', chat: 'camille' },
  fr: { app: 'Français', chat: 'camille',
    note: 'Garde le même temps que « je vais aller ».',
    room: { title: 'Café français : projets du week-end', topic: 'Discussion café' },
    bios: { camille: 'Fan de cinéma et de cuisine maison. Je t’aide en français si tu m’aides à parler anglais moins comme un manuel.', elodie: 'Professeure de français vérifiée. Le français de tous les jours, pour voyager et bien manger.', pablo: 'Professeur d’espagnol vérifié. La grammaire sans prise de tête.', lea: 'Professeure de français vérifiée. La grammaire qui devient enfin claire.' },
    flick: { cap: 'Petite victoire dans un café parisien. Merci Camille pour l’entraînement !' },
    lessons: { t1: ['Les faux amis : stop aux erreurs', 'Faux amis'], t2: ['Tapas : commande comme sur place', 'Cuisine'] }, swap: {} },
  es: { app: 'Español', chat: 'lucia',
    msgs: [{ f: 'them', t: '¡Hola! ¿Qué haces este domingo?', tr: '' }, { f: 'me', t: 'Voy a ir al parque con mi perro porque es soleado.' }, { f: 'fix', wrong: 'porque es soleado', right: 'porque hace sol', note: 'Para el tiempo se usa «hacer»: hace sol, hace frío.', by: 'lucia' }, { f: 'them', t: '¡Tu español está muy bien!', tr: '' }, { f: 'them', room: 'r1' }],
    room: { title: 'Café español: planes de finde', topic: 'Charla de café', host: 'lucia', l: 'Spanish', lang: 'ES ⇄ EN', ls: ['Spanish', 'English'] },
    bios: { camille: 'Fan del cine y de la cocina casera. Te ayudo con el francés si me ayudas a sonar menos a libro de texto en inglés.', elodie: 'Profesora de francés verificada. Francés de la vida real para viajar y comer.', pablo: 'Profesor de español verificado. Gramática sin dolores de cabeza.', lea: 'Profesora de francés verificada. La gramática que por fin se entiende.', lucia: 'Diseñadora de producto. Cambio español por inglés con notas de voz.' },
    flick: { text: 'Hoy he pedido un café en español por primera vez.', cap: 'Pequeña victoria en una cafetería de Madrid. ¡Gracias, Lucía, por la práctica!' },
    lessons: { t1: ['Falsos amigos: evita los errores', 'Falsos amigos'], t2: ['Tapas: pide como en un bar de aquí', 'Comida'] },
    swap: { 'Bonjour tout le monde !': '¡Hola a todos!', 'Escribe en francés…': 'Escribe en español…' }, flickSwap: { 'Francés': 'Español' } },
};
// Later languages: who the native speaker in the chat is (a person of the prototype, renamed where it has nobody from that country).
const WHO = {
  de: { app: 'Deutsch', key: 'chloe', name: 'German', code: 'DE', set: { name: 'Lena', cc: 'DE', city: 'Berlin', native: 'German', learning: 'English' } },
  it: { app: 'Italiano', key: 'ines', name: 'Italian', code: 'IT', set: { name: 'Giulia', cc: 'IT', city: 'Roma', native: 'Italian', learning: 'English' } },
  pt: { app: 'Português', key: 'rafael', name: 'Portuguese', code: 'PT', set: { city: 'Lisboa', learning: 'English' } },
  ja: { app: '日本語', key: 'aiko', name: 'Japanese', code: 'JA', set: { city: '東京' } },
  ar: { app: 'العربية', key: 'reem', name: 'Arabic', code: 'AR', set: { city: 'الرباط' } },
};
for (const lang of Object.keys(WHO)) {
  const file = path.join(__dirname, 'screens', lang + '.json'); if (!fs.existsSync(file)) continue;
  const j = JSON.parse(fs.readFileSync(file, 'utf8')), w = WHO[lang];
  const { partner, ...others } = j.bios;
  C[lang] = { app: w.app, chat: w.key, person: w.set, learn: w.name,
    msgs: [...j.msgs.map((m) => (m.f === 'fix' ? { ...m, by: w.key } : m)), { f: 'them', room: 'r1' }],
    room: { ...j.room, host: w.key, l: w.name, lang: w.code + ' ⇄ EN', ls: [w.name, 'English'] },
    bios: { ...others, [w.key]: partner }, flick: { ...j.flick, lang: w.name }, lessons: j.lessons, swap: { 'Bonjour tout le monde !': j.greeting }, writeIn: j.writeIn };
}
const only = process.argv[4] ? process.argv[4].split(',') : Object.keys(C);
(async () => {
  const b = await chromium.launch();
  for (const lang of only) {
    const c = C[lang];
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'en-GB', hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    await p.goto(PROTO); await p.waitForTimeout(2000);
    await p.click('[data-a="ob-skip"]'); await p.waitForTimeout(2000);
    await p.evaluate((c) => {
      S.prefs.appLang = c.app;
      if (c.person) Object.assign(P[c.chat], c.person, { online: true });
      if (c.learn) { S.me.learning = c.learn; S.me.langs = [c.learn, 'Spanish']; S.me.levels = { [c.learn]: 'B1', Spanish: 'A2' }; S.me.mins = { [c.learn]: 130, Spanish: 62 }; }
      const r1 = S.rooms.find((r) => r.id === 'r1'); if (c.room) Object.assign(r1, c.room);
      for (const k in c.bios || {}) P[k].bio = c.bios[k];
      if (c.note) S.chats.camille.msgs.find((m) => m.f === 'fix').note = c.note;
      if (c.msgs) { S.chats[c.chat] = { unread: 0, msgs: c.msgs }; P[c.chat].online = true; }
      for (const list of [MOMENTS0, S.moments || []]) { const m = list.find((x) => x.id === 'm1'); if (m && c.flick) Object.assign(m, c.flick); }
      for (const id in c.lessons || {}) { const r = S.rooms.find((x) => x.id === id); if (r) { r.title = c.lessons[id][0]; r.topic = c.lessons[id][1]; } }
      render();
    }, c);
    await p.waitForTimeout(1200);
    await p.addStyleTag({ content: '.muteh,.lphint,.mcard{display:none!important}' });
    fs.mkdirSync(`${out}/${lang}`, { recursive: true });
    const shot = async (n) => {
      await p.waitForTimeout(900);
      await p.evaluate((swap) => { const root = document.querySelector('#phone'); const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const t = n.nodeValue.trim(); if (swap[t]) n.nodeValue = n.nodeValue.replace(t, swap[t]); }
        root.querySelectorAll('[placeholder]').forEach((i) => { if (swap[i.placeholder]) i.placeholder = swap[i.placeholder]; }); }, { ...(c.swap || {}), ...(n === 'flicks' ? c.flickSwap || {} : {}) });
      await p.locator('#phone').screenshot({ path: `${out}/${lang}/${n}.png` });
    };
    const clear = async () => { for (let i = 0; i < 4; i++) { const g = p.locator('[data-a="ad-skip"], [data-a="guide-ok"], .sheet .btn.primary').first(); if (await g.count() && await g.isVisible().catch(() => false)) { await g.click().catch(() => {}); await p.waitForTimeout(500); } else break; } };
    const tab = async (v) => { await p.evaluate((v) => document.querySelector(`[data-a="tab"][data-v="${v}"]`).click(), v); await p.waitForTimeout(900); await clear(); };
    await clear(); await tab('moments');
    await p.evaluate((s) => { const x = document.querySelector('section.post'); x.style.background = `linear-gradient(180deg,rgba(0,0,0,.28),rgba(0,0,0,0) 22%,rgba(0,0,0,0) 48%,rgba(0,0,0,.62)),url(${s}) center/cover`; const m = x.querySelector('.mfull'); if (m) m.style.display = 'none'; }, still);
    await shot('flicks');
    await tab('discover'); await shot('connect');
    await tab('live'); await p.evaluate(() => document.querySelector('[data-a="livetab"][data-v="classes"]').click()); await p.waitForTimeout(900); await clear(); await shot('lessons');
    await p.evaluate(() => document.querySelector('[data-a="livetab"][data-v="rooms"]').click()); await p.waitForTimeout(600);
    await p.evaluate(() => document.querySelector('[data-a="go"][data-v="room:r1"]').click()); await p.waitForTimeout(1500); await clear(); await shot('room');
    await p.evaluate(() => { S.stack = []; render(); }); await tab('chats');
    await p.evaluate((who) => { const a = document.querySelector(`[data-a="go"][data-v="chat:${who}"]`); if (a) a.click(); else push({ s: 'chat', id: who }); }, c.chat); await p.waitForTimeout(5000); await clear();
    if (c.writeIn) await p.evaluate((h) => document.querySelectorAll('#phone .composer2 input, #phone .composer2 textarea').forEach((i) => { i.placeholder = h; }), c.writeIn);
    await shot('chat');
    await p.close();
  }
  await b.close();
})();
