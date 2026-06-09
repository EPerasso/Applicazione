# GDR Personale — PRD (v4)

## Concept
Personal RPG-style "experience tracker" in Italian. Users answer "Hai fatto questa esperienza?" questions across categories. **No right/wrong**: SÌ gives +15 XP and counts as an experience; NON ANCORA gives 0. Levels and XP grow infinitely as a portrait of who the user is.

## Pages
1. **Auth** (`/auth`)
2. **Onboarding** (`/onboarding`) — 5-step character sheet form (post-register)
3. **Dashboard** (`/dashboard`) — Full-body avatar with gradient hero, settings gear, missioni button (with counter), compact category pills, pie chart, narrow badge strip
4. **Avatar** (`/avatar`) — 5 layer customization
5. **Settings** (`/settings`) — Theme palette picker, Crediti, Esci
6. **Credits** (`/credits`) — "CIAO" screen
7. **Missions** (`/missions`) — Active / Completed tabs
8. **Category Detail** (`/category-detail?id=...`) — Subcategories the user has answered in
9. **Share** (`/share`) — Character card + native Share API
10. **Actions** (`/actions`)
11. **Quiz** (`/quiz`) — Category → Subcategory → "L'hai fatto?"
12. **Suggest** (`/suggest`) — Add categories / subcategories / questions
13. **Inspire** (`/inspire`) — Quests proposed for accept/reject

## Backend
- JWT auth, MongoDB collections: users, categories, subcategories, questions
- Pre-seeded 5 cats × 5 subs × ~5 q (Lavoro has 10 detailed subcategories: Tecnologia/IT, Sanità e medicina, Istruzione e formazione, Commercio e vendite, Turismo e ristorazione, Edilizia e artigianato, Trasporti e logistica, Finanza e amministrazione, Marketing e comunicazione, Arte/media/spettacolo)
- LLM: Anthropic Claude Sonnet 4.6 via Emergent LLM key for /api/inspire
- User profile fields: age, height_cm, gender, lifestyle, hobbies[], goal
- 16 total badges (10 + 6 profile-driven): first_step, explorer_10, veteran_50, legend_100, streak_3/7/30, contributor, questgiver, polymath, introduced, strategist, athlete_seed, bookworm, globe_dreamer, creator

## Frontend
- ThemeProvider with 4 palettes (Cosmo Viola, Tramonto, Bosco Smeraldo, Oceano)
- Full-body SVG avatar with gradient shading (head + neck + torso + arms + hands + legs + shoes + ground shadow)
- Custom SVG pie chart
- Settings gear top-right; missions counter badge; profile mini-stats (age, height) on hero card

## Notes
- "IA"/"AI" words removed from user-visible text — quests are now "missioni proposte"
- Theme palette change is persisted but full live re-theming of static styles is deferred
