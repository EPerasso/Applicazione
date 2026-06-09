# GDR Personale — PRD (v2)

## Concept
Personal RPG-style "experience tracker" in Italian. Users answer "Hai fatto questa esperienza?" questions across categories. **No right/wrong**: SÌ gives +15 XP and counts as an experience; NON ANCORA gives 0. The goal is to build an ever-growing portrait of who the user is and what they've done — XP and levels accumulate infinitely.

## Pages
1. **Auth** (`/auth`) — Login / Register tabs.
2. **Dashboard** (`/dashboard`) — Vibrant violet/magenta gradient hero with avatar (BETA badge), Level + total XP bar; quick stats (Esperienze fatte / Missioni attive / Completate); **Missioni attive** section (accepted AI quests with Completata + remove); category stat cards.
3. **Actions** (`/actions`) — 3 cards.
4. **Quiz** (`/quiz`) — Category → Subcategory → "L'hai fatto?" with SÌ FATTO / NON ANCORA.
5. **Suggest** (`/suggest`) — Category list with **+ Nuova categoria** → Subcategory list with **+ Nuova sottocategoria** → Question form (single text, profanity-filtered).
6. **Inspire** (`/inspire`) — Category → AI quests with Accetta ✓ / Rifiuta ✗. Accepted quests appear on dashboard.

## Backend (FastAPI + MongoDB)
- JWT auth (bcrypt)
- Collections: users, categories (default + community), subcategories (default + community), questions, user.quests embedded
- Pre-seeded: 5 categories × 5 subcategories × ~5 questions = 125 questions
- Italian profanity filter applied to all user-submitted text
- LLM: Anthropic Claude Sonnet 4.6 via Emergent LLM Key for `/api/inspire`
- XP: +15 per experience done, +25 per accepted suggestion, +N per completed quest

## Default categories & subcategories (seeded)
- **Lavoro**: Elettricità, Sanità, Turismo, Meccanica, Informatica
- **Amore**: Relazioni di coppia, Amicizia, Famiglia, Appuntamenti, Convivenza
- **Vita**: Cucina, Bricolage, Giardinaggio, Lettura, Mindfulness
- **Sport**: Sci, Nuoto, Calcio, Ciclismo, Palestra
- **Viaggi**: Europa, Asia, Americhe, Avventura outdoor, Crociere

## Theme
Dark base (#0E0C1A) + vibrant violet-to-magenta gradients, cyan & amber accents. Joyful RPG quest-log feel, not childish.

## Future enhancements
- Avatar customization based on level milestones (currently BETA)
- Quest reminders
- Streaks & badges
