# GDR Personale — PRD (v3)

## Concept
Personal RPG-style "experience tracker" in Italian. Users answer "Hai fatto questa esperienza?" questions across categories. **No right/wrong**: SÌ gives +15 XP and counts as an experience; NON ANCORA gives 0. The goal is to build an ever-growing portrait of who the user is and what they've done — XP and levels accumulate infinitely.

## Pages
1. **Auth** (`/auth`)
2. **Dashboard** (`/dashboard`) — Layered SVG avatar (tap to edit), level + XP, streak chip, badges row, missioni attive, stats per categoria. Header has Share + Logout.
3. **Avatar** (`/avatar`) — 5 layer customization (Sfondo / Pelle / Occhi / Bocca / Cappello) with level-locked options.
4. **Share** (`/share`) — Character card with avatar + stats + badges + native Share API.
5. **Actions** (`/actions`)
6. **Quiz** (`/quiz`) — Category (con search) → Subcategory (con search) → "L'hai fatto?" SÌ / NON ANCORA.
7. **Suggest** (`/suggest`) — Category list (search + `+` add) → Subcategory list (search + `+` add) → Question form.
8. **Inspire** (`/inspire`) — Category (con search) → AI quests with Accetta/Rifiuta. Accepted appear in Dashboard.

## Backend
- JWT auth, MongoDB collections: users, categories, subcategories, questions; embedded user.quests
- Pre-seeded 5 cats × 5 subs × ~5 questions
- LLM: Anthropic Claude Sonnet 4.6 via Emergent LLM key for /api/inspire
- Profanity filter on all user-submitted text
- **v3 additions**:
  - Avatar config (5 slots) with level-gated options
  - Streak (current/best/last_active_date) bumped on every XP action
  - 10 badges auto-awarded: first_step, explorer_10, veteran_50, legend_100, streak_3, streak_7, streak_30, contributor, questgiver, polymath
- Endpoints: /api/avatar-options, /api/badges, PUT /api/me/avatar

## XP rewards
- +15 per esperienza fatta (SÌ)
- +25 per domanda suggerita accettata
- +N per missione completata (variabile, 20-80)

## Avatar layers and unlocks
- 5 slots × 6-8 options each, unlocks at Lv 1/3/5/7/10/15/20/25
- Real SVG-layered face via `react-native-svg` (no emojis)
