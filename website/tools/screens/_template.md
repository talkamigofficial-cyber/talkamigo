# Example content for the phone pictures, one JSON file per site language

`tools/capture-screens.cjs` reads `tools/screens/<code>.json` and puts this example content into the app prototype before
taking the pictures, so everything a visitor reads on the phone is in the page's language. The scenario is always the same:
**someone learning this language chats with a native speaker of it**, gets one kind correction, and is invited to a café-chat room.

Shape (values below are the Spanish ones, as a model; write natural text in your language, do not translate word for word):

```json
{
  "msgs": [
    { "f": "them", "t": "¡Hola! ¿Qué haces este domingo?", "tr": "" },
    { "f": "me", "t": "Voy a ir al parque con mi perro porque es soleado." },
    { "f": "fix", "wrong": "porque es soleado", "right": "porque hace sol", "note": "Para el tiempo se usa «hacer»: hace sol, hace frío." },
    { "f": "them", "t": "¡Tu español está muy bien!", "tr": "" }
  ],
  "room": { "title": "Café español: planes de finde", "topic": "Charla de café" },
  "bios": {
    "partner": "Diseñadora de producto. Cambio español por inglés con notas de voz.",
    "camille": "Fan del cine y de la cocina casera. Te ayudo con el francés si me ayudas a sonar menos a libro de texto en inglés.",
    "elodie": "Profesora de francés verificada. Francés de la vida real para viajar y comer.",
    "pablo": "Profesor de español verificado. Gramática sin dolores de cabeza.",
    "lea": "Profesora de francés verificada. La gramática que por fin se entiende."
  },
  "flick": { "text": "Hoy he pedido un café en español por primera vez.", "cap": "Pequeña victoria en una cafetería de Madrid. ¡Gracias, Lucía, por la práctica!" },
  "lessons": { "t1": ["Falsos amigos: evita los errores", "Falsos amigos"], "t2": ["Tapas: pide como en un bar de aquí", "Comida"] },
  "greeting": "¡Hola a todos!",
  "writeIn": "Escribe en español…"
}
```

Rules:
- `msgs`: the "me" line must contain a small, realistic learner mistake (the exact words in `wrong`), `right` is the fix, `note` a one-line kind explanation. `wrong` must appear word for word inside the "me" message.
- `bios.partner` is the native speaker in the chat (their name and city are given to you). The other four people keep their names and what they teach (Camille: French, likes cinema and cooking, learning English; Élodie and Léa: checked French teachers; Pablo: checked Spanish teacher). Bios are short: one or two sentences.
- `flick.text` is what the learner posted ("Today I ordered a coffee in <language> for the first time."), `flick.cap` thanks the partner by name and names their city.
- `lessons`: `[title, short topic tag]` for two teacher lessons (t1 is a French lesson about false friends, t2 a Spanish lesson about ordering tapas). Titles are written in the page language.
- `greeting`: "Hello everyone!" as a first room message. `writeIn`: the chat box hint "Write in <language>…".
- No emoji. No real brands. Keep every line short enough for a phone screen.
