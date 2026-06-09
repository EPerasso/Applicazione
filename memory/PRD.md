# GDR Personale — PRD (v6)

## Concept
Personal RPG-style "experience tracker" in Italian. "Hai fatto questa esperienza?" tra 7 categorie. SÌ → +15 XP. Stats infinite. Avatar 3D animato, missioni dal mentore, badge sbloccabili, tema personalizzabile.

## v6 Highlights
1. **Avatar 3D vero** via Three.js/expo-three: rotating low-poly character (sphere head, torso, arms, legs, hat 3D) con materiali standard + 3 luci. Mappato a config (skin+bg+hat).
2. **Domande personalizzate (Smart)**: GET /api/questions/smart usa Claude Sonnet 4.6 + profilo utente (età, hobby, stile di vita) per generare domande uniche. Bottone "Domanda personalizzata" sopra V/F nel quiz. Smart questions sono scoped al creatore per evitare leak agli altri.
3. **Cronologia in /category-detail**: 2 tab (Sottocategorie / Cronologia · N). Cronologia mostra tutte le domande risposte con pill sottocategoria.

## Stack
- Backend: FastAPI + MongoDB. 7 categorie × 55 subs × 275 q + smart questions per-utente.
- LLM: Emergent LLM Key + Anthropic Claude Sonnet 4.6.
- Frontend: Expo SDK 54, expo-router, expo-gl + expo-three + three.js, react-native-svg, expo-haptics, expo-linear-gradient.

## Features completed (v1→v6)
- Auth JWT, onboarding 4 step, edit scheda da settings
- 7 categorie + 55 subs + 275 domande + community add (+ icone)
- Avatar 3D rotante + customization layered (5 slot)
- Quest: accept/reject/complete + dedicated /missions screen
- Streak giornaliera + 16 badge auto
- Pie chart XP per categoria
- Schedario diegetico (codex style)
- 4 palette tema con persistenza
- Filtro parole volgari, history per categoria, share carta personaggio
