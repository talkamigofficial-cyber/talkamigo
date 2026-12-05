# Decisions log

Date · decision · why. Newest at the bottom.

## 23 Nov 2026 — slice 1

- **Stack: React Native + Expo (SDK 58) with Expo Router**, one codebase for iPhone and Android.
  Replaces "Swift + SwiftUI, Kotlin later" in CLAUDE.md §2 (founder's request; also noted in the handoff entry of CLAUDE.md, 22 Nov).
  The other choices in §2 (Supabase, LiveKit, RevenueCat, Stripe Connect, DeepL…) stay.
- **Testing on the iPhone with Expo Go**, links published with EAS Update. No Apple Developer account needed yet. TestFlight later.
- **Code kept on GitHub** (private repo, founder's account).
- **When the prototype and CLAUDE.md disagree, the prototype (v106) wins** because it is the latest (e.g. sign-up step count, final tab bar look).
- **Translation fixes** on top of the handoff CSVs (all in `scripts/translation-fixes.json`):
  - French "vous/votre" → "tu/ton" in 4 texts with changing parts (w10b, w2b, rtd, rlvup). Founder rule: always "tu".
  - Separate wording when a **live** (not a room) has 10 or 2 minutes left (w10aLive, w10bLive, w2bLive); before, every language said "room" for lives.
  - Delete-account warning: the sentence "Cash out first if you want the money." was missing in all 7 languages (loseCash).
  - The Connect tab is "Rencontrer" (fr) and "つながる" (ja); the profile-boost text used "Connecter" / "コネクト" (bprof).
  - Italian tab "Flick" → "Flicks", like the 18 other Italian texts.
  - New text "Coming in the next update" for buttons whose feature arrives in a later slice.
- **App name, icon, launch screen:** "TalkAmigo", the red logo icon from the prototype (480 px, scaled to 1024; a 1024 px original is needed before the App Store), red launch screen.
- **Bundle id** `com.talkamigo.app` (iPhone and Android). Can be changed until the first store upload.
- **New translations** (texts the prototype showed in English in every language): sign-up username rules, "No language found", "Photo added · we check every photo", "+50 coins · enjoy TalkAmigo!", "Add “…”" for your own interest, "Say hi 👋", "Create a group", "Online partners", "No requests right now.", "You’re all caught up.", "Invite to Duo", "Gift: …", "goal reached 🎉", Rooms empty state, "Connecting to Google…", "Checking…", "Welcome back, Sam!".
- **Sign-up counter says "of 9"** everywhere (the Join page said "of 8" while later steps said "of 9": the v88 "How did you find TalkAmigo?" step was never counted on Join).
- **Prototype bugs fixed while building:** "Continue as" showed the untranslated word "phone"; the French "Following" button said "Abonnements" (the tab name); the Chats title no longer cuts to "Discussi…" on small phones; Arabic settings rows line up on the reading side; Arabic Join demo correction no longer runs off the edge.
- **Kept for later slices (show "Coming in the next update"):** opening a chat, joining rooms/lives/lessons, comments, gifts, share, Wallet/Shop/Plans, boosts, posting a Flick, teacher sign-up, most Settings pages. Flicks "Learn" shows Flicks in your language but not the practice cards yet (they need speech services).

## 23 Nov 2026 — round 2 (NEXT_STEPS §2–4)

- **Empty-state design B** picked by the founder (icon in a soft red square, title, one sentence, at most one red button). Shared component `src/components/EmptyState.tsx`.
- **The app is empty:** no invented people, chats, rooms, lives, lessons, Flicks, offers, Room alerts or Team messages, no demo numbers. A new account starts at 0. "Try the demo" removed. All lists read from `src/data/live.ts` (empty until the server in slice 2). The prototype demo content stays in `src/data/generated/demo.json`, unused, as the seed for the hidden Test world (slice 2).
- **No "demo" and no "Coming in the next update":** buttons for features that aren't built are hidden. Where a next step doesn't exist yet (open a room, post a Flick), the empty state has no button.
- **Real flags** (country-flag-icons, MIT): square flags cropped to a circle with a thin dark ring.
- **Sign-up fixes:** birthday closes the keyboard first and shows the full wheel; name/username boxes no longer trigger the iPhone password bar; red sign-up screens use fixed colours (the photo buttons were white-on-white in dark mode); log-in with no account on this phone offers to create one (no fake "approve on your other phone"); intro video records for real with the iPhone camera (30 s) or is chosen from the phone; the teacher sign-up card is hidden until slice 7.
- **Join page:** the example chat stays (illustration of corrections), but the 5 faces and "Native speakers from 190+ countries are waiting to chat" were removed (invented people, untrue claim for an empty app).
- **Tour:** "Post your own Flick" and "Open your own room" cards are switched off until those features exist (10 cards).
- **Tab bar:** icon over label, badge on the Chats icon, pages clipped above the bar. Not reproducible in the browser: to be confirmed on the founder's iPhone.
- **Blue gear button:** it is Expo Go's own tools button, not TalkAmigo's; it does not exist in the real app.

## 23 Nov 2026 — step 1 of BUILD_EXACT_COPY.md (pack 3)

- **The app is the beta, full screen** (`src/web/BetaApp.tsx`), bundled inside the app (works without internet). Every screen, pop-up, button and demo content of v106 is there. Round 2's emptying is postponed (founder, pack 3).
- **Changes on top of the beta** (all listed in `scripts/build-web.mjs`; the beta file itself is never edited):
  - Real round flag pictures instead of emoji flags (founder: "use real flags").
  - iPhone space: nothing sits under the clock / Dynamic Island, and nothing at the bottom sits on the home bar or under the tab bar (the beta never had a real top space and its lists ended 6 px under the tab bar).
  - Wording fixes from slice 1 (French "tu", live vs room time warnings, delete-account sentence, Connect names, Italian Flicks, "Phone number" in Continue as, sign-up counter 9/14).
- **Defaults used** (founder didn't pick; can be changed): keep the beta's "demo" words for now; hide the iPhone ˄ ˅ Done bar over the keyboard (the beta has its own Done).
- Native screens from slices 1–2 stay in `src/app/` for step 2, unused for now.
- **Live rooms, 23 Nov (founder):** people in the audience see a **raised hand** to ask to go on stage (was a mic). Once the host accepts, it becomes the **mic button** (starts off, on/off as they like). The host can still mute anyone on stage (tap their square → Mute mic). Guest cameras: not built, waiting for the founder's yes on cost.
- **Fit on the real iPhone, 23 Nov (founder's screenshots):** on the phone the page sat ~59 pt too low (tab bar labels cut off) and the Connect header ran off the screen in French ("Rencontrer" + Plus + 3 buttons). Now the app hands the page the real iPhone top/bottom sizes (`--sa-top`, `--sa-bottom`, set in `BetaApp.tsx`) instead of the web view's own values, the beta is drawn directly by the root layout (nothing can add space around it), and every page header and pop-up title fits itself on the phone: title slightly smaller (min 20 px) → "Plus" word hidden next to the crown → tighter gaps → tighter side margins. Checked in 8 languages at 320/375/393/430 wide, also with a font wider than the iPhone's.
- **Live guest cameras, 23 Nov (founder picked after the cost comparison):** 1st guest can turn their camera on in any live; 2nd guest only if the **host** has Plus/Infinity (or is a teacher); 3rd guest voice only. Camera starts off, only the guest turns it on (camera permission asked first), the host can turn it off (guest card → Turn camera off). Numbers `LG_CAM_FREE` / `LG_CAM_PLUS` → `app_config` in the real app. Estimated extra cost: ~+10–15% on lives. Picture: `docs/analysis/2026-11-23-live-guest-camera.png`. Also translated the host's "X joined · tap their square…" pop-up (was English everywhere).
- **Rooms typing round, 23 Nov (founder's screenshots and recordings):**
  - **Talk room while typing:** the top never moves; the room ends where the keyboard starts. Quick replies, rules, the mode row, empty seats and subtitles step aside; the game card keeps only the word/blanks and hint, so the latest messages show right above the bar. Same layout with the emoji panel (no more gap under the bar). Before, only the bar was lifted: it covered the game card and hid the chat.
  - **@ list** opens above the typing bar (it opened under it, behind the keyboard), capped under the room header.
  - **Live with the emoji panel:** the bar sits on the panel (it was hidden under it) and the comments stay above it.
  - **Reply to a comment, WhatsApp-style** (talk rooms and lives): swipe a comment to the right (same gesture as 1-to-1 chats) or press and hold → Reply; a card with a red edge, "Reply to Lucía" and the message sits right above the box, × cancels; the keyboard opens.
  - **Gift animations wait while you type** and play when the keyboard closes.
  - Guess the word: hint readable in light mode, blanks never wrap. Minimised live: × inside the card (it was cut off).
  - Picture: `docs/analysis/2026-11-23-rooms-typing-fixed.png`.
- **Fixed seats in talk rooms, 24 Nov (founder):** whoever goes on stage gets the first free seat and keeps it until they leave the stage; someone joining never pushes anyone along (before, "You" was always drawn last and got pushed); someone leaving leaves their seat empty for the next person. Real app: the seat number is stored per person on the server (`room_participants.seat`).
- **Typing with 5+ on stage (changed 25 Nov, founder: keep the shape):** the seats keep their shape while typing (4 on top, 5 and 6 under them), only smaller, so the chat keeps room (iPhone 15: ~94 pt). Only if a phone is still too small, the audience row drops its names, then hides while typing. (The one-row version of 24 Nov was dropped.) Picture: `docs/analysis/2026-11-25-seats-typing-same-shape.png`.
- **Full stage, 25 Nov:** asking to go up when every seat is taken says "The stage is full · Try again when someone leaves the stage" (hand not raised); if the stage fills before the host answers, the person is told instead of being put on stage; the host can't let a raised hand up onto a full stage.
- **Pop-up messages = Dynamic Island style (founder picked A, 25 Nov):** black, grows out of the island at the top with the message just under the camera, shrinks back into it when it goes; on iPhones without an island it is a black pill under the clock. Icon colours by meaning (red for mic off / warnings in red, green for done, gold for gifts). Banners, the offline bar and the call bar keep their place above it. Picture: `docs/analysis/2026-11-25-popup-island.png`; options: `docs/analysis/2026-11-25-popup-options.png`.
- A gift animation that is already playing disappears the moment you start typing (new ones wait until the keyboard closes).
- **All pop-up-style notices use the Dynamic Island look (founder, 25 Nov):** every pop-up message in the app (one shared system), plus the offline / reconnecting notice and the "weak connection" notice in calls. Kept as they are: the message/call/gift/… banners (their own approved designs, 2 Nov) and hints that point at something specific ("Press and hold a message…", "Tap for sound").
- **Talk room typing feels smooth (founder, 25 Nov: "it seems like it is lagging", then "a bit laggy, make it smoother"):** the room takes its new size at once and only the typing bar and the messages slide (~0.3 s, the keyboard's curve) using the phone's graphics chip — animating the room's height redrew the whole room every frame. The room no longer re-measures itself while the keyboard moves, and the space behind the keyboard has the keyboard's own colour (light grey / dark grey, following the iPhone setting), so no white gap flashes while the keyboard slides.
- **The stage never changes while typing (founder, 25 Nov, replaces the 24–25 Nov "smaller seats / one row" versions):** with the keyboard open the seats keep exactly the same size, positions and shape (4 on top, the rest under), and empty numbered seats stay. Only what is under the stage makes room for the latest messages, as far as needed: the audience row drops its names → the game card drops its hint line → the audience row hides while typing. iPhone 15: ~85–94 pt of chat; on an iPhone SE in a game room there is no room left for messages while the keyboard is open. Picture: `docs/analysis/2026-11-25-stage-same-while-typing.png`.

## 25 Nov 2026 — full audit (4 testers: chats, rooms/teacher, Flicks/Me/money/settings, sign-up/Connect) — part 1 fixes
- **Me numbers are real now** (founder's bug): every correction you send (chats and Flick comments) and every minute in a call, talk room or live is logged per day and language (`S.act`). This week (spoken, corrections), Today x / goal, the streak, the day dots (never future days) and the time under each language on the Language card are worked out from it. The demo account has a believable 27-day history; new accounts start at 0.
- **Correction sheet + keyboard** (founder's black screen): the sheet now rides above the keyboard like Flick comments; on small phones it scrolls to the box you type in. "Correction sent" confirms; corrections carry a time; no English "Corrected by …" filler.
- **Blocking really blocks**: you leave their chat/settings, can't message/call/gift them (clear message), they're unfollowed both ways, removed from close friends, follower/following lists and search (people, Flicks, rooms). Unblocking brings the chat back.
- **Muting a chat** (swipe or Chat settings — one switch now) stops its banners. **Hide their Flicks** hides them. **Allow calls off** blocks your own calls to them too. **Pin to top** puts the chat above groups, with a pin.
- **Privacy settings applied**: "Who can send me gifts: People I follow" and "Who can message me" (message requests) now work. Muted people are left out of "In a room now".
- **Accounts**: an unfinished sign-up is no longer offered as an account to log into; logging in with a method that has no account here offers to create one (no more landing in the demo account); a new account starts clean (promise unticked, no old search, no demo message requests). Usernames: reserved names refused, 20 characters max, not taken by another account on the phone, change once every 30 days.
- **Money**: Plus shows its real renewal date (from the day you bought it); cash-out only from Diamonds past the 14-day hold and 2 a month; Diamonds→coins only from available Diamonds; buying Infinity while on Plus reminds you to cancel Plus; frames ask for a second tap before spending coins.
- **Flicks**: a new Flick uses the language and level you picked; the likes/comment you're told about after posting really appear on it, and tapping opens it. Automatic translation asks for AI consent first.
- **Other**: Duo invites wait for a yes; waves have a real time; calls leave a line in the chat ("📞 Voice call · 3:12") and the Duo day goes up at most once a day; polls' answer boxes are full height; the press-and-hold menu stays open; "1 friend"; tour Coins card works in every language; French no longer guesses gender on Welcome and the promise; ~25 texts translated.
- **Lessons work end to end (25 Nov audit)**: a planned lesson becomes a real room at its time — students who reserved see "Join the lesson" (from 5 min before to the end), the teacher sees "Start your lesson" and hosts it. Reminders come at the real time (10 min before, and at the start), not 9 s after reserving. Teachers can't plan a lesson in the past; their own lessons always show in Schedule.
- **Teacher asked to fix something** (new ID photo / payouts) goes back to their normal plan until approved again (no Infinity, no "No limit"). The application message no longer promises approval "in a few seconds".
- **Room/live extras**: "X is live" alerts come once per room (not on repeat); the Join-live sheet says the camera stays off unless you turn it on; pinning a notice later in Room settings completes the room task; demo gifts in your own room/live only arrive with an audience (5+), and every received gift's Diamonds wait the 14-day hold (they can't be cashed out at once); the minimised room card steps aside on the Open room screen.

## 25 Nov 2026 — audit round 2 (re-test by 2 fresh testers) — fixes
- **Lessons close at their end**: the lesson room disappears from Happening now when the lesson is over (anyone still inside is told "The lesson has ended"); the reservation and its reminders are cleared, so next week's lesson is a new booking (it used to carry over for free). A lesson that's on now is listed in Happening now. An ended lesson shows "This lesson has ended" and can't be bought. Reserving close to the start says so ("You can join now" / "It starts in a few minutes"). The teacher's own reminder says "Your lesson starts in 10 min". Blocked teachers' lessons send no reminders.
- **Small phones, typing in a full talk room**: the stage keeps its size; if it doesn't all fit above the keyboard the stage area scrolls, so the comment box always sits on the keyboard (it used to go under it on iPhone SE).
- **Log in with no account on this phone** goes straight to creating one (no invented "other phone").
- **Username**: the 30-day rule shows while typing, not only on Save.
- **Pending Diamonds** now have a release date per gift (14 days) and are released after it; the Wallet shows Diamonds you can use (with pending under it), so a tier you can't cash out yet isn't offered.
- **Blocked people**: their chat no longer opens (you land on their profile with Unblock); no corrections; they can't be followed; the Duo with them ends.
- Flick captions only auto-translate with AI consent; the chat reply after a correction has a time; typed text keeps its own direction in Arabic; a few more texts translated.
- **No account without a language to learn (founder, 25 Nov):** "Continue as …" on Welcome / Log in is only offered for a finished account — before, starting a sign-up, going back to Welcome and tapping "Continue as" logged straight in and skipped the remaining steps (the founder's account had no language to learn). A half-finished sign-up now resumes where it stopped. Also: during sign-up a language you speak can't be picked as "learning", and Continue needs a language you don't already speak. Accounts already in that state get an "Add a language you're learning" button on the Language card.
- **Someone's profile (founder, 25 Nov):** shows their local time next to their city ("🕐 02:58 +9 h", the difference with your phone's time; their city's time zone, then their country's). Tapping their Followers or Following number opens the list (switch between both at the top; Follow buttons; you appear in it when you follow them / they follow you).
- **Tab bar = standard iPhone size like HelloTalk (founder, 26 Nov):** 50 pt + the home-bar area (was 68 pt + home bar); icons 26 pt with labels right under them, just above the home bar; lists end just above it; the minimised room card follows. Picture (old · new · HelloTalk): `docs/analysis/2026-11-26-tabbar-like-helloTalk.png`.
- **Live, Framed look with guests (founder's screenshot, 26 Nov):** the split screen now fills the video box under the LIVE row (it kept the full-screen spacing and was squashed into a thin strip with empty space under it, photos cut). Picture: `docs/analysis/2026-11-26-live-framed-guests.png`.

## 26 Nov 2026 — Connect → Nearby shows people who are really near
- Bug (founder): Sam in London saw Pablo in Mexico City first, "≈ 0 km". Most cities had no map position, so the distance fell back to your own position (0 km) and those people went to the top; Nearby also never left anyone out.
- Now: every city has a position (capital of the country as a fallback, never 0 km by mistake), the distance is measured from your own city, and Nearby only lists people within 500 km (`NEAR_KM`; app_config in the real app). For London: Noah (Bristol 170 km), Léa and Hugo (Brussels 320 km), Marc (Paris 340 km), James (Dublin 460 km).
- City and distance sit on their own line under "Online now" (French wrapped badly). If no one is close: "No one near you yet · Only people within about 500 km show here · See everyone". 8 languages.

## 26 Nov 2026 — Flick comments show when they were sent
- Founder: comments had no date or time. Each comment and correction now shows it first in its action row (before Like / Reply): today "14:32", yesterday "Yesterday 14:32", older "20 Nov 14:32" (year added if not this year), in the app language, Western digits in Arabic.
- Sample comments get a fixed past time the first time they show (stored, so it never changes). Real app: `moment_comments.created_at`.
- Also fixed: the "French native" badge was left half in English ("Natif french", Arabic "بالـالفرنسية"); now "Natif · français", "ناطق أصلي بالفرنسية", etc.

## 26 Nov 2026 — Room and live chat: time only when you press and hold
- Founder chose: no time on every line of talk room / live chat (keeps it clean, like HelloTalk and TikTok Live); pressing and holding a message shows when it was sent next to the name in the lifted bubble (today "18:55", yesterday "Yesterday 18:55", older "20 Nov 18:55").
- Real app: each room message carries its server time.

## 26 Nov 2026 — Connect → City (Plus) redone
- Before you type: a line "Find partners in a city you're visiting or moving to." and chips of the cities people are really in (flag, name, how many), following the language chips (My languages / a language / All). No list until a city is picked, so it no longer looks the same as All.
- Typing suggests cities and ignores accents and local spellings ("sevil" → Seville, "montreal" → Montréal, "bruxelles" → Brussels, "Londres" → London). Tap a chip to pick it, tap × on it to clear.
- Each person's row shows "City, Country" (country in the app language). No match: "No one in this city yet · Try another city, or see everyone in All".
- The last city is remembered. 8 languages. Real app: city search on the server with a proper places list.

## 26 Nov 2026 — Talk room typing: the stage stays whole (founder's 7:24 video, all 4 fixes)
- Cause: while typing, the stage was allowed to shrink and scroll; as co-host the room clock redraws the room every second and that undid the "make room" steps, so the stage was squashed to a thin strip with the chat over it.
1. The stage never shrinks or scrolls while typing (same seats, same 4+2 shape, empty seats stay); only the chat gets shorter. Last resort, only on very small phones (iPhone SE size with a 3-row header): the stage area scrolls and the chat keeps 72 pt.
2. The make-room steps (audience names → game hint → audience row) are worked out on every redraw while typing, so the co-host clock no longer undoes them.
3. While the keyboard is open in a talk room or live, a tap on the room only closes the keyboard; the next tap opens what you tap (no more person cards opening by accident).
4. Gifts that arrive while you type: only the latest one plays after the keyboard closes.

## 27 Nov 2026 — Round 4 full check (4 testers, 3 languages, light/dark, 3 phone sizes) and fixes
- Chats: real last-message time in the chat list; calls show "Calling…" until answered ("No answer" after 15 s if offline, "Call cancelled" if you hang up first); delete-for-everyone also clears its quote in replies and the correction on it; demo replies only correct real mistakes; Arabic names/previews/titles keep their own direction; search boxes keep their own "Search" key; group call buttons fit small phones; leftover English translated; French swipe "Sourdine".
- Flicks/Connect/profiles: comment likes/hides/saves stay on the right comment (stable key), your new comment starts at 0 likes; Correction mode always starts from the original sentence; big-text Flicks are measured to fit above the caption; "Tap for sound" clear of the tags; City chips readable in dark mode; blocked/muted people gone from Learn; a missing/blocked Flick says "This Flick isn't available"; other profiles show only real Flicks (no placeholder tiles), real count; new accounts show no demo bio/supporters; new Flick starts at your level; Learn "done today" counts each exercise once and resets daily; comment counts leave out blocked people.
- Me/money/sign-up: one profile-completion number (Me = Edit profile); Wallet Diamonds tab and history translated, "Turn 100 Diamonds into 100 coins" one line; Plans scrolls on short phones with the Start button pinned, savings worked out from local prices, mascot hidden under 360 pt; teacher sign-up shows a reason under every greyed Continue and a teacher video tip; keyboard Done never in the clock area; My languages Done with no change goes back; "46m this week"; German thousands separators; storage rows explain "Clear cache"; delete-account cash-out hint only when possible; French without guessed gender.
- Rooms/lives: one host banner at a time (raised hand before the boost bar — together they pushed the comment box off small screens); live "No one here yet" card sits under the LIVE row and leaves when viewers arrive; Host tag visible in full-screen lives with guests; the "room is running" bar no longer hides the last item of a tab; own empty room gift no longer says "To Camille"; one co-host request at a time; End-your-live sheet, empty Live list and viewers sheet translated/updated (up to 3 guests); Arabic subtitles keep their direction; comment hints end with "…"; French "tu".
- Checked after: all earlier regression scripts, 1,320 random taps in EN/FR/AR at 393/375/320 light+dark: 0 errors.
- Not changed (founder decision needed): calls while hosting your own live; filler activity in brand-new rooms (the app is still the demo); real photo picker in chat.

## 27 Nov 2026 — Calls while you host a live; calmer demo activity
- Founder agreed: while you host a live, incoming calls don't ring or pause it; they become "📞 Missed voice/video call" in that chat (with an unread badge). Starting a call while live says "You're live · End your live to call".
- Founder: keep the demo activity in your own new room/live for now (until the real backend), but make it believable: a new room starts with no top gifters; chat lines and live comments only once someone is there, about every 9 s; gifts about every 40–45 s and mostly small (Rose, Café), still only with 5+ people and Diamonds on the 14-day hold.

## 29 Nov 2026 — Stripe test mode and Supabase connected; accounts database built
- Stripe: sandbox (test mode) account, country France / euros for now; key "TalkAmigo server 2" saved through the secure form (the two keys pasted in chat were expired). Connect already available. Live keys only ever through the secure form; the real account will be in the company's country.
- Supabase: organization TalkAmigo (Free plan), project `talkamigo-dev` (London), RLS on for every new table; Claude's access token is limited to that one project (no organization settings, 30 days).
- Built on the server: profiles, private birthday, languages, app_config, with 18+, username and plan rules enforced by the server. 30/30 security tests pass. See `docs/features/accounts-and-profiles.md`.
- Open: phone SMS needs a paid SMS provider; email codes on the free plan send a link (wording can't be edited) and ~2 emails/hour — a free custom email sender would fix both (founder to choose).

## 29 Nov 2026 — Sign-in by email code is real
- Founder chose email codes for testing (free), SMS later. Brevo (free plan) sends Supabase's emails from the TalkAmigo Gmail; emails are "Your TalkAmigo code" with a branded 6-digit code (10 minutes), up to 60 an hour.
- "Continue with email" in the app creates/loads real accounts on talkamigo-dev (profile + languages saved by the server functions with all checks). Other sign-in buttons unchanged for now.
- 29 Nov (founder's iPhone test): "Send code" stayed grey after typing an email (the screen didn't react to typing) — fixed, Return also sends. Founder: remove phone sign-in for now; Google and Apple are hidden too until they're real (hide what isn't built). Only "Sign up / Log in with email" shows; trust notes reworded for email.

## 29 Nov 2026 — Faster email sign-in (founder: "add everything useful to connect quicker")
- Email subject is now "123456 is your TalkAmigo code", so the code is readable straight from the notification.
- Code screen: "Paste code" (fills and checks it at once), "Gmail" and "Mail" buttons to open the inbox, resend after 30 s (countdown translated), typing the 6th digit still checks automatically.
- The last email used on this phone is filled in.
- "Continue as …" logs straight in while the session is still valid (no new code). After a real log-out it opens the email screen, filled in, and asks for a new code.

## 29 Nov 2026 — Sign in with Google
- Founder created the Google Cloud project "TalkAmigo", the consent screen (External, testing) and a Web OAuth client with Supabase's callback; Client ID + secret entered in Supabase by the founder; Google provider switched on.
- App: "Continue with Google" opens Google's own secure sign-in window (expo-web-browser; Google forbids its login inside web views), Supabase returns the session to the app, then the same server checks as email (new account → sign-up steps, existing → straight in). Cancel just closes the window.
- While the Google app is in "testing", only the test users listed in Google Auth Platform → Audience can sign in.

## 29 Nov 2026 — Reminder emails for unfinished sign-ups (free)
- Founder agreed as long as it's free. Supabase scheduled job (pg_cron, hourly) → server function `signup-reminders` → Brevo free plan.
- Who: people who confirmed their email/Google but never finished sign-up (no profile or no learning language). At most 2 reminders (~24 h and ~72 h after starting, values in app_config `signup_reminder_hours`; switch `signup_reminders_on`), none after 14 days, none once finished, "Don't remind me again" link in every email. Email in the language they signed up in (8 languages).
- Needs the founder to add two Edge Function secrets in Supabase: BREVO_API_KEY (Brevo → SMTP & API → API keys) and SENDER_EMAIL. Until then the job runs and sends nothing.

## 29 Nov 2026 — Real profiles (roadmap step 2, part 2)
- Profile fields, privacy switches and the profile photo are now saved on the server and come back on any phone. Photos: Supabase Storage (free tier), own-folder rules, 640 px JPEG.
- Open: automatic photo checking (moderation API) — a paid service, to choose later with the founder.

## 29 Nov 2026 — Stripe payouts in test mode
- Built the server side of teacher/creator payouts (ledger, payout accounts, cash-outs, Stripe Express onboarding, transfers with idempotency, verified webhook) — see docs/features/payouts-stripe.md. All cash-outs go to the team's review first (auto-approve threshold 0 in app_config).
- The Supabase functions need their own Stripe key: founder adds STRIPE_SECRET_KEY (a new sandbox key, never pasted in chat) to Supabase → Edge Functions → Secrets.
- 30 Nov: "Couldn't open Stripe" on the founder's iPhone — cause: the server's own role had no access to our tables (project created with automatic API grants off). Fixed with explicit grants for service_role (migration 0006); also fixed the reminder job, which had the same problem. Stripe v2 body fixed. Tested end to end as the founder's account: onboarding link returned, status works, cash-out correctly refused until the payout account is ready.

## 30 Nov 2026 — Gender at sign-up, gender + age pill
- Founder: gender is asked at sign-up, required, Woman / Man / Non-binary (no "prefer not to say"); fixed after sign-up (support only, enforced by the server guard — country is fixed too). Display names stay free (founder: give people leeway; Stripe collects legal names for payouts).
- Shown as a pill next to the name (line icon + age; pink / blue / violet), on Me, profiles, Connect rows and room person cards. If "Show my age" is off, only the icon shows.
- Server: complete_signup now requires p_gender; 33/33 security tests pass.

## 30 Nov 2026 — Profile photo full screen, crop circle, "See my profile"
- Tap your photo (Me, Edit profile, preview) → full-screen photo on black (pinch / double-tap zoom) with Share, and under it (never over the photo): Choose from library · Take a photo · Previous photos (tap one to put it back, last 8 kept) · intro video.
- Picking or taking a photo opens a crop screen like HelloTalk's, in our red: dashed circle, drag to move, pinch or slider to zoom, rotate, Cancel / Use photo. Only the part in the circle is uploaded (640 px).
- Other people's photos open full screen too (Share + their intro video).
- Me has a "See my profile as others see it" button → preview with a Close preview bar, your local time and an "In a room now · Join" card while you host a room or live.

## 30 Nov 2026 — Their local time in chats
- The chat header shows the other person's local time with the difference from yours, e.g. "23:21 (+9 h)", under "Online now" (or alone when they're offline, so it fits small phones).
- It comes from the time zone set on their phone: each account saves its phone's time zone (`profiles.time_zone`, new column) every time the profile syncs, so it follows them when they travel. Sample people use their city/country.
- Real chats (roadmap step 3) will read `time_zone` from the other person's profile.

## 30 Nov 2026 — Full audit round (server + app) and teacher payout schedule
- Founder asked for a full re-check of everything built recently (Stripe, log-in, profiles, photos, chats). Two independent code reviews + robot tests found and fixed:
  - Money: cash-out double-spend when tapped several times at once; a rare double payment if the database failed right after Stripe sent money; Diamonds returned on failed bank payouts. All fixed and tested (see docs/features/payouts-stripe.md).
  - Privacy: other people could read hidden fields (city when hidden, staff role, plan) and unfinished accounts. Now only public fields are readable, city only through `profile_city()` which respects "Show my city", and unfinished sign-ups are invisible.
  - Log-in: an unfinished sign-up logged in on another phone skipped the remaining steps and showed sample languages; the birthday wasn't loaded (age showed 27). Now `my_account()` loads everything and unfinished sign-ups resume at the right step; `finish_signup()` marks the end. Verify tapped twice logs in once; token refresh shared; no request is ever sent without a login; log-out clears the phone first.
  - Languages changed in My languages are now saved on the server. Half-hour time zones (India +5:30) shown correctly. Crop screen can't stack. Deleting a message no longer shifts reply quotes.
  - Reminder emails: recorded before sending (never repeated), 24 h between the two, "finished" uses the sign-up flag. The hourly job is now in a migration.
  - Display-name rule (no links/emails/phone numbers) applies to every later change, not only sign-up. Photo address must be in your own folder (works on dev, staging, production).
- Teachers choose their payout schedule (every day / week / month) in Wallet; it's set on their Stripe account. Gift receivers keep "Cash out" on request.

## 30 Nov 2026 — Teacher share and fake-money tests
- Founder chose: teacher gets **70% of what's left** after Apple/Google's fee and VAT (≈ €0.49 of each €0.99 lesson). Changeable in `app_config`.
- Founder chose to test with fake money first using buttons on their own teacher account (Wallet → Lesson earnings → test tools), before the Apple Developer account exists.

## 30 Nov 2026 — Teacher earnings and cash-outs in euros
- TalkAmigo's Stripe account is French and holds euros; Stripe can't send pounds from a euro balance (first fake-money test failed with "insufficient funds" while €225 was available).
- Founder chose: **every teacher earns in euros**; transfers and Diamond cash-outs are sent in euros and Stripe converts to the teacher's bank currency when paying out. UK/Swiss teachers see a note about it. `app_config.earnings_currency` = "eur".

## 30 Nov 2026 — Teacher earnings journey, daily payouts, Stripe link
- Wallet → Lesson earnings shows the whole journey: Earned, not sent yet (€) → In your Stripe account (their currency, live from Stripe) → Next payment / On its way / Paid to your bank, plus a history of bank payments (Paid ✓ / On the way) and transfers still at Stripe.
- Founder: teachers are paid **daily** by default; to change it they do it themselves on Stripe ("Open my Stripe": one-time secure link to their own Stripe page with payday, bank details, documents). The in-app schedule picker is removed; the payday shown is read from Stripe.
- When Stripe needs details to confirm it's them (now, or soon with a date), the Wallet shows a notice explaining why ("Stripe sometimes asks for information, like a photo of your ID…") with "Update my details on Stripe". A reminder also appears once when the app opens if payouts are at risk.
- Every transfer is labelled in Stripe: "Lesson earnings · @username · N lessons · dates".

## 2 Dec 2026 — App and admin website grow together (rule 11)
- Founder: every new feature, module or business function gets an admin check (permissions, remote configuration, analytics, moderation, security, audit log, operations), and routine changes must never need a code change.
- Added rule 11 to CLAUDE.md and to the definition of done; `docs/ADMIN.md` is the register (checklist, foundation, every existing feature with gaps).
- Built the foundation: `admin_audit_log` written only by database triggers (settings, staff/teacher/plan changes, cash-outs, teacher payouts), readable by the team, editable by no one; `is_team()`.
- Biggest gaps found: profile photos go public without a check; teacher approval isn't on the server yet; reminder email texts and one country list are still in code; no analytics yet.

## 2 Dec 2026 — One ecosystem: app, public website, private admin site, shared backend
- Founder's architecture: **Private Admin Website** (owners and authorised staff) → **Shared Backend** (Supabase: database, sign-in, permissions, server functions) → **Mobile Application** (iOS and Android) and **Public Website** (talkamigo.com).
- Three separate apps in this repo, each built and deployed on its own: `src/` (mobile app, exists), `admin/` (private admin site, includes the website's content management), `website/` (public website). No second user database, payment system or backend: staff sign in with their TalkAmigo account and the server checks `profiles.role` on every action.
- The admin site controls the app and the website only through server-checked functions and rules; the secret key never reaches a browser. Every admin change is written to `admin_audit_log`.
- Shared information (plans, benefits, offers, banners) lives in one set of tables read by both the app and the website.
- `admin_audit_log` and `is_team()` (migration 0014, same day, entry above) are the starting point for the admin site's audit log and staff checks; the admin register is `docs/ADMIN.md`.
- Still to decide (founder): hosting for admin and website, website analytics, build order. Nothing is built until the full admin requirements have arrived and the plan is approved.

## 2 Dec 2026 — Admin website foundation built
- Founder: build, connect, test and prepare the private admin site; choose the simplest, most secure and cheapest setup; ask only for permissions, payments or manual steps.
- Chosen: **a static website (Vite + React) in `admin/`** instead of Next.js. Why: it needs no server of its own and holds no secret key (all checks are in the database), so it can be hosted free almost anywhere and there is less to attack or maintain. Next.js stays the plan for the public website, where search engines matter.
- Staff are listed by email in a `staff` table with named roles and permissions (migration 0015); `profiles.role` follows it. The first owner of each environment is added by hand in the database (no email in Git).
- Sign-in: the same Supabase email code as the app. Session ends with the browser tab or after 30 minutes idle.
- Hosting, the production backend and two-step sign-in are still to approve with the founder.

## 2 Dec 2026 — Admin website online; Money and user management
- **Where it lives:** https://talkamigo-admin.expo.app (Expo's free web hosting, same Expo account as the app; no new account or bill). It is a static site with no secret keys inside; the dev backend is the only one it talks to for now. Deploy: `cd admin && npm run build && npx eas-cli deploy --prod`.
- **Approving a cash-out now needs the `money.approve` permission** (owner, admin, finance). Before, any team profile passed the check, so a support or editor account could have approved money. Fixed in the database (`claim_cashout`) and in the `payouts` server function (approve / retry / new read-only `balance`).
- **Declining a cash-out** is a team action with a required reason; the Diamonds go back once (same idempotency key as a failed transfer).
- **Suspending an account** uses the sign-in system's own ban (works with every app version): signed out everywhere, no new sign-in, hidden from other people; Coins and Diamonds are kept. Who can: owner, admin, moderator. Timed (1/7/30 days) or until lifted. Team members can't be suspended (remove access first).
- **Plan and teacher status set by hand** need `users.write` (owner, admin) and a reason; both go in the audit log. Why: goodwill gestures and teacher approval until the purchase and teacher-application flows exist on the server.
- Not built because the app has no server data for them yet: rooms, Flicks, gifts catalogue, reports/moderation queue, subscriptions from the stores. The admin site shows nothing invented for these.

## 2 Dec 2026 — Shared catalogue, reports queue, website content
- **One catalogue for app, website and admin:** tables `plans`, `gifts`, `coin_packs` (seeded from the brief: 3 plans, 8 gifts, 5 coin packs) plus new `app_config` keys (`diamond_rate_pct`, gift limits, `boost_prices`, `room_daily_seconds_standard`, `stage_seats`). Everyone can read active rows; changes only through `admin_catalog_save` (`config.write`), audited. Rows are switched off, never deleted. Plans can't be added or removed (server rules depend on the three keys). Prices here are *reference* prices for the website; the stores set the real ones.
- **Reports:** table `reports` + `report_create()` for the app (20 an hour per person, same thing reported twice = one report, danger / under-age = top priority). Team queue with `moderation.read` / `moderation.act`; a decision needs a written reason. Reporters see their report's status, never the team's notes.
- **Website content lives in the same backend** (`site_content`, `site_versions`, `site_settings`, `site_enquiries`, storage folder `site`): draft → publish (needs `website.publish`), every publish is a numbered version that can be restored, scheduled publishing (checked every 5 minutes), translators may only save non-English items, visitors only ever get published content through `site_public()`. Site settings (maintenance mode, menu, footer, colour) go live at once so they need the publish permission.
- **Not chosen now:** drag-and-drop page builder (sections are re-ordered with up/down buttons), building talkamigo.com itself (needs the founder's go-ahead on design and domain).

## 2 Dec 2026 — Founder added as first owner; two-step sign-in for the team
- The founder's account email was added to the team list as **owner** on the dev backend (with the founder's OK). The partner is added by the founder from Team & roles.
- **Two-step sign-in (authenticator app)** is available under My security. Once a team member sets it up, the **server** refuses every admin action and every money action from a session that has not passed the second step (`has_perm`, and the `payouts` function). It is optional for now so nobody is locked out on day one; `admin_two_step_required` in App settings makes it compulsory for the whole team. An owner can reset a team member's second step (lost phone); that signs them out and is in the audit log. No SMS codes (cost and SIM-swap risk).

## 2 Dec 2026 — Security review of the admin website
- **Two-step sign-in is compulsory for the whole team** (was optional). Why: the founder asked for it; the email inbox alone must never be enough. Only an owner can change the rule.
- **Sensitive actions need a fresh authenticator code (10 minutes):** cash-out approve / retry / decline, prices and settings, plan and teacher status, team changes, two-step reset. Why: a session left open on a desk, or a stolen session, must not be able to move money or change access. Window in `app_config.admin_recheck_seconds`.
- **"On the team" always also means "passed the second step"** for anything that returns data (overview, roles, catalogue, audit log).
- **Gate before the sign-in page: not possible on Expo Hosting as it is.** Tested: Expo serves static files before any server code and ignores `_headers`. Options for the founder (not chosen yet): (A) keep Expo Hosting as is: the public part is an empty sign-in shell, all protection is on the server, free; (B) put the admin site on its own web address behind an access wall such as Cloudflare Access (free up to 50 people), which asks for an approved email before the page even loads; needs a domain name and moving the admin site's hosting off the plain `expo.app` address. Recommendation: A now, B when the company domain exists.
- The hosting experiment for this briefly broke the live admin address (about 2 minutes, 404) and was put right with a normal deploy. Rule from now on: no hosting experiments on the production address.
- Real payments stay off (test mode on).

## 2 Dec 2026 — Admin redesign, first pass
- Redesign applied through one shared design system and the page frame, not page by page, so nothing working was rebuilt. Charts are our own small SVG components (no chart library: fewer outside scripts on a security-sensitive site) and show backend numbers only.
- Admin look: light / dark / match this computer, chosen in the top bar (a display preference kept in the browser).
- Order of work stays: missing functions first, visual polish in passes.

## 3 Dec 2026 — Public website, first build
- The public website lives in `website/` in this repo, built on top of the admin branch so it uses the admin's website content system instead of a second one.
- Astro static site (not Next.js as first suggested): the pages are plain HTML with very little script, which is faster and has less to attack; anything the team changes in admin is read by the visitor's browser, so no redeploy is needed.
- Founder's choices: "Coming soon to iPhone and Android" with a waiting list, no store badges, no prices on the site ("prices are shown in the app"), English + French + Spanish first, legal pages as marked drafts.
- Phone pictures are real app screens captured from the prototype in each language; people photos are CC0 stock and labelled as models.
- Waiting list: email + optional phone type, language, country; consent tick required; the answer never reveals whether an email was already there; leaving deletes the entry. No confirmation email yet (needs an email service: founder decision).
- The contact email is not written in the code: it comes from Admin → Website → Site settings.
- The site stays a private preview (noindex, not deployed) until the founder approves publication. No domain bought.


## 5 Dec 2026: website prices, visitor counting, teacher interest, press page
- **Prices are shown on the website's Memberships page** (founder: "do 14"), replacing "prices in the app for now". They come from the reference prices in `plans`, behind a switch in Site settings, with a note that the store shows the final price.
- **Visitor numbers are counted by our own backend, not a third-party service** (founder asked for visitor numbers; no service was chosen). Why: free, no cookie banner needed because nothing is stored on the device and nothing identifies a visitor, and the data stays with us. Cost of that choice: no "unique visitors". If richer analytics are ever wanted, that is a new decision (consent banner, possibly a paid service).
- **Teachers can leave their details on the website before the app exists.** It is a note of interest only; the real application stays in the app.
- **Shared links use `/room/?id=…` style addresses** on the website for now (static hosting cannot serve `/room/{id}`). Revisit when the app's universal links are set up.
- Share image: founder picked option A (red background, name on a white plate). Made per language so the phone and text match the page.
- **The website is written in all eight app languages** (founder, 5 Dec 2026: add German, Italian, Portuguese, Japanese and Arabic), each with its own phone screens and share image; Arabic reads right to left. Order in the picker follows the app: English, Français, Español, Português, Deutsch, Italiano, 日本語, العربية. Portuguese follows the app's Brazilian wording ("você"). This replaces the earlier rule "add a site language only after a native speaker checked it": none of the seven translations has been checked yet, so the Languages page now says the translations are still being checked, and the native check stays on the list before public launch.
- **The waiting list offers all 50 languages people can learn in the app** (popular ten first), instead of three.
