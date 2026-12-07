# Website text: editorial review and what is still open

**7 Dec 2026:** every language of the site (en, fr, es, pt, de, it, ja, ar) was read line by line by an AI editor working as a
professional native-level editor, against the English source and the app's own words (`docs/handoff/translations.csv`).
Errors and clumsy phrasing were fixed in `website/src/i18n/<code>.ts`. A human native speaker has **not** signed any language off yet;
the Languages page still says the translations are being checked. Change that line once a person has.

Files: `website/src/i18n/<code>.ts` (pages), `website/tools/screens/<code>.json` and `tools/capture-screens.cjs` (example chat on the phone pictures).
Always kept as they are: "TalkAmigo", "Speak. Connect. Belong.", Standard / Plus / Infinity, Flick / Flicks.

## What the review changed (fix counts)
| Language | Fixes | Most important |
|---|---|---|
| English | 13 | Proofreading only, no meaning changed ("waitlist" everywhere, tenses, one ungrammatical line). |
| French | 48 + typography | Non-breaking spaces before ? ! : ; and typographic apostrophes; the company is always "nous"; menu "Abonnements" became "Offres" (the app's word; Infinity is not a subscription); no "·e" forms. |
| Spanish | 48 | A grammar error on the Block tile; "cuando TalkAmigo abra" became "cuando esté disponible"; app words (Términos de uso, Copia de chats); meaning the first translation had dropped was restored. The chat example had a "mistake" that was correct Spanish: replaced by a real one ("es soleado" → "hace sol"). |
| Portuguese | 26 + 1 | Footer "Legal" (reads as "cool" in Brazil) became "Informações legais"; "visto" (a visa) became "marca de verificação"; the grammar note in the chat example stated a false rule and was corrected. |
| German | 34 | "Ihre Sprache" read as formal "your"; "Sprachräume" means language regions (now "Audioräume"); "Raumzeit" is the physics word spacetime (now "Täglich 3 Stunden in Räumen"); a missing word on the Block tile. |
| Italian | 19 + typography | "Se qualcuno potrebbe" grammar; app words for Wave and private browsing; consent line now says email. |
| Japanese | 34 | 1回払い (instalment) became 買い切り (one-time purchase); plan benefits aligned with the app; fewer あなた; clearer labels. |
| Arabic | 59 | و never left standing alone before a Latin name; "Contact" no longer collides with the app's Connect (تواصل); several sentences that read as translated; error and email wording. |

## Decisions for the founder
- **City or country (all languages):** the site says "People only ever see your city or country, and only if you choose". In the app the country flag always shows; only the city is optional. Suggested: "People only ever see your country, and your city if you choose."
- **"voice rooms" vs "Talk rooms":** the site explains the feature as "voice rooms" in three places; the app's name is Talk rooms.
- **French:** "Offres" as the menu word (was "Abonnements"); teachers heading "Gagne de l'argent." (was "Sois payé·e."); "Professeurs" on the site vs "Profs" in the app.
- **German:** "Mitgliedschaften" (site) vs "Tarife" (app); "Kurs" for a single lesson.
- **Spanish:** one line uses Spain's "vosotros" forms; fine for Europe, would need rewriting for Latin America.
- **Portuguese:** Brazilian wording throughout; "Recursos" is both Features (menu) and appeals.
- **Arabic:** headings use neutral verbal nouns; the app uses masculine imperatives, which are punchier.

## Wording problems found in the APP's own translations (not changed here; for the app)
- German: "Raumzeit" (Room time) means spacetime; Lesson is Kurs / Stunde / Lektion; Teacher is Lehrkraft / Lehrer; one stray "Sprechraum".
- French: tab "Discussions" but feature "Sauvegarde des chats".
- Portuguese: "o TalkAmigo" and "a TalkAmigo" both used; free plan called "Padrão".
- Japanese: 先生 / 講師, 認証済み / 確認済み, 報告 / 通報, 1回払い / 買い切り, 広告画面 / プロモ画面 are mixed; free plan shown as スタンダード.
- Italian: "Potenziato" vs "In evidenza" for Boosted; "Insegnanti controllati" vs "verificati".
- Arabic: "On stage" is على المسرح once and المنصة everywhere else; الملف alone for Profile reads as "a file".
- Spanish: "Navegación privada" for browsing profiles privately sounds like a web-browser feature.
