# NearbyTN

Find the nearest active place, or the next event, in Greater Tunis.
The app speaks **English, French and Arabic** (right to left for Arabic).
It uses a **RAG pipeline** and an **agent** with tools, as in the RAG and prompt engineering chapters.

The dataset is a demonstration set of 31 places and 18 events around Tunis, La Marsa,
Gammarth, Sidi Bou Said, Carthage, Les Berges du Lac and El Menzah.
Ratings, hours and events are sample values, not live data.

## What it does

- Search a free question: "nightclub tonight", "running club near La Marsa", "مطعم رخيص قرب المرسى".
- Filter by category, radius, minimum rating and open state.
- Show each place with distance, rating, review count, price level, tags, opening hours,
  address, phone, website and the next events at that venue.
- Show upcoming events with date, time, venue, price and rating.
- Switch to **live places from Google Places**: real names, addresses, ratings, phone, website
  and the real open or closed state.
- Show the results on a map, with a **Google Maps** tab, a Google Maps link and a directions link
  on every card.
- Pick a hobby (running, padel, music, nightlife…) and see only the records of that hobby.
- Send a **booking request** for a place or an event. The app gives a short code and says that the
  venue confirms by phone.
- Chat with the assistant in a panel at the bottom right of the screen.
- Give a grounded answer with sources, plus the agent steps.

The colours are red, white and black.

## Stack

- Bun 1.4 + TypeScript. No runtime dependency, no database, no model download.
- The RAG index is built in memory at start from `data/*.json`.
- Embeddings: deterministic signed feature hashing (words, word pairs, character trigrams, 512 dimensions).
  The retrieval score is hybrid: cosine similarity plus BM25, then a re-rank with distance and rating.
- The language model is optional. Set `GROQ_API_KEY` to get answers written by Groq
  (`openai/gpt-oss-120b` by default). Without the key, the agent answers with local templates.
- The map uses Leaflet with OpenStreetMap tiles. The Google Maps tab is a Google Maps embed and
  needs no key.

Python and Node were not installed on this machine, so the project runs on Bun.

## Quick start

```bash
cd NearbyTN
bun run index      # optional: build the index report (data/.index.json)
bun start          # http://127.0.0.1:8787
```

On Windows you can also double-click `start.cmd`. It finds Bun, starts the server and opens
the page in your browser. Do not open `public/index.html` directly: the page needs the server.

Optional model:

```bash
export GROQ_API_KEY=your_key   # PowerShell: $env:GROQ_API_KEY="your_key"
bun start
```

Ask from the terminal:

```bash
bun run ask "running club near la marsa" --lang=en --city=la_marsa --trace
bun run ask "boîte de nuit ce soir" --lang=fr
bun run ask "مقهى قرب المرسى" --lang=ar
bun run ask "concert" --near=36.8783,10.3247 --json
```

## Routes

| Method | Path | Body / query | Answer |
| --- | --- | --- | --- |
| GET | `/api/meta` | `?lang=en\|fr\|ar` | interface strings, categories, cities, dataset size |
| POST | `/api/search` | `{query, lang, city, location, filters, includeEvents}` | ranked places and upcoming events |
| POST | `/api/agent` | same body | answer, agent steps, sources, results |
| GET | `/api/events` | `?lang&q&city&lat&lon&radius&days` | upcoming events |
| GET | `/api/places/:id` | `?lang&city&lat&lon` | full record, week of hours, events at the venue |
| POST | `/api/bookings` | `{kind: "place"\|"event", targetId, name, phone, people, note, lang}` | a pending booking with a code |
| GET | `/api/bookings/:code` | – | the booking for that code |
| POST | `/api/live` | `{query, lat, lon, radiusKm, lang, googleKey}` | live Google Places records only |
| GET | `/api/health` | – | counts and model state |

`/api/search` and `/api/agent` accept `live: true` and `googleKey` in the body.

Filters: `categories`, `maxDistanceKm`, `minRating`, `maxPriceLevel`, `freeOnly`,
`openNow`, `windowDays`.

## Live places from Google

The local dataset is a demonstration set. For real places, turn on **Live data** in the page:

1. Create a key in Google Cloud Console and enable **Places API (New)**. Billing must be on.
2. Paste the key in the "Live data" box of the page, or set `GOOGLE_PLACES_API_KEY`.
3. Tick "Live places from Google" and search again.

When live mode is on, the server calls Google Text Search around the current centre and radius.
It maps each record to the same place model (name, address, rating, review count, price level,
phone, website, real open state), then the map, the cards and the agent answer all use these
records. The answer says that the data is live. Events stay from the local dataset.

The key from the page stays in the browser tab (`sessionStorage`); the server reads it per request
and does not store it. Live answers are cached for five minutes to save quota. If Google refuses
the key or the quota is empty, the app says so and shows the local dataset again.

## How the RAG part works

1. **Documents**: one record per place and per event in `data/`.
2. **Chunking**: each record is rendered as text in EN, FR and AR, then split into
   360-character chunks with a 60-character overlap.
3. **Embeddings**: every chunk gets a 512-dimension unit vector from hashed n-grams.
   Arabic is normalised first (alef forms, teh marbuta, diacritics, tatweel).
4. **Index**: chunks, tokens and vectors stay in memory; BM25 statistics are computed once.
5. **Retrieval**: cosine similarity + BM25 (0.6 / 0.4), grouped per record.
6. **Re-rank**: relevance, rating and distance, then open state; filters are applied before ranking.
7. **Agents**: the orchestrator plans, calls tools, builds a grounded context and writes the answer.

The search route reads the question too. A question that names a category ("nightclub"), a radius
("within 2 km") or a price ("cheap") filters the cards, not only the answer. When the question is
only about events, the interface hides the place grid and shows the events list.

## The chat assistant

The red button at the bottom right opens a chat panel. Each message goes to the same agent with
the current area, filters and live settings. The reply shows the grounded answer and up to three
place chips. Click a chip to open that card, or "Show on the page" to run the same search on the page.

The last six turns go to the model, so follow-up questions work ("and a cheaper one?"). With no
model key, the chat answers with the local templates. Arabic turns the panel to right to left.

## Hobbies and booking

`src/lib/hobbies.ts` groups the dataset tags into hobbies: running, padel, football, sailing, yoga,
music, nightlife, art, food, market, family, outdoor. The filter panel lists the hobbies that have
records, and `/api/meta` sends the list with its tags. A hobby sets `filters.tags`, so a click is a
normal search with one more filter.

A **Book** button sits on every local place card and on every event card. It opens a short form:
name, phone, people and an optional note. `POST /api/bookings` checks the fields, finds the record,
and saves a request with a code such as `NBT-7K2Q`. The client shows the code and the sentence
"The venue confirms by phone".

This is a **request**, not a reservation: the app has no connection to the venue, to COMAR or to a
nightclub table system. The request is stored in `data/bookings.json` (git ignored, because it holds
a name and a phone number). To erase the requests, delete that file.

The agent also reads booking words in the three languages. When the question asks to book, the
answer names the first match and says to use the Book button; the step `tool.booking_ready` appears
in the agent steps.

## The agent

`src/agents/orchestrator.ts` runs these nodes:

1. `plan`: the multilingual planner reads the question (intent, category, radius, rating, price, area).
2. `resolve_center`: browser position, or the area named in the question, or the default centre.
3. `tool.search_places`: hybrid retrieval plus filters.
4. `tool.upcoming_events`: next occurrence of each event inside a 21-day window.
5. `tool.place_details`: used when the question asks for details and one place matches.
6. `llm.answer`: a grounded answer, or the local template if the model is absent.
7. Relax step: when nothing matches, the agent drops the open-now and rating filters and says so.

The prompt follows the prompt engineering chapter: role, task, rules, format and limits.
The model may only use the retrieved context, must cite `[P1]`/`[E1]` tags and must say when it finds nothing.

## Languages

- Interface and answers: `src/lib/i18n.ts`, served to the client by `/api/meta`.
- Each record stores `name`, `description` and `address` in the three languages.
- Search accepts the three languages in one index; the planner also reads keywords in the three languages.
- Arabic sets `dir="rtl"`; the layout uses logical CSS properties.

## Data

`data/places.json`:

```json
{
  "id": "club-96",
  "name": { "en": "Le Club 96", "fr": "Le Club 96", "ar": "لو كلوب 96" },
  "category": "nightclub",
  "city": "la_marsa",
  "lat": 36.877, "lon": 10.3305,
  "rating": 4.0, "reviews": 430,
  "priceLevel": 3,
  "tags": ["party", "house"],
  "hours": { "all": "23:00-04:00", "closed": ["mon", "tue", "wed", "sun"] }
}
```

`data/events.json` holds a weekly schedule (`days`, `start`, `end`) or one date (`date`).
`data/locations.json` is the city gazetteer with aliases in the three languages.
To add data, edit the JSON files and restart. Run `bun run index` to refresh the index report.

## Tests

```bash
bun test
```

The tests cover normalisation (including Arabic), chunking, embeddings, distance,
opening hours across midnight, event occurrences, hybrid retrieval in three languages,
the planner, and the full agent answer path.

## Limits

- The demo dataset is not a live source; check by phone before you go. Turn on live mode for real places.
- Live mode needs a Google Places key with billing. Without a key the app stays on the demo set.
- Live events are not supported: Google does not give events here.
- A booking is a request, not a reservation. No venue, COMAR or nightclub API is connected.
- There is no map tile service and no user account. The map centre comes from the browser or a city list.
- The Groq answer is text only; the agent does not write to any external service.
