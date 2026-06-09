# GDR Personale — PRD

## Concept
Personal RPG-style stats app in Italian. Users answer True/False quiz questions (like a driving-license exam) across 5 life categories: Lavoro, Amore, Vita, Sport, Viaggi. Earn XP, level up, get AI-generated activity quests.

## Pages
1. **Auth** (`/auth`) — Login / Register tabs.
2. **Dashboard** (`/dashboard`) — Avatar with BETA badge (non-personalizable), overall level + XP bar, 5 category stat cards (answered, win rate, XP, level). CTA → Actions.
3. **Actions** (`/actions`) — 3 cards: Rispondi alle domande / Suggerisci domande / Fatti ispirare.
4. **Quiz** (`/quiz`) — Category select → V/F gameplay with feedback + XP gain.
5. **Suggest** (`/suggest`) — Category select → form (text, correct answer V/F) with profanity filter.
6. **Inspire** (`/inspire`) — Category select → AI-generated quest list (Claude Sonnet 4.6 via Emergent LLM Key).

## Backend (FastAPI + MongoDB)
- JWT auth (bcrypt)
- Pre-seeded 150 questions (30 × 5 categories) on startup
- Profanity filter: Italian wordlist
- Endpoints: /api/auth/{register,login}, /api/me, /api/categories, /api/questions/random, /api/answers, /api/questions/suggest, /api/inspire
- XP: +20 correct, +5 wrong, +30 for accepted suggestion

## Integrations
- **Emergent LLM Key** with `anthropic/claude-sonnet-4-6` for "Fatti ispirare" with static fallback per category

## Future enhancements
- Avatar personalization (currently BETA placeholder)
- Push notifications for daily quests
- Streaks & achievements
