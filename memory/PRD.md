# GDR Personale — PRD (v5)

## Concept
Personal RPG-style "experience tracker" in Italian. Risponde a "Hai fatto questa esperienza?" tra 7 categorie ricche. SÌ → +15 XP & +1 esperienza. NON ANCORA → 0 XP. Stats infinite.

## Pages
1. /auth, 2. /onboarding (4 step), 3. /dashboard, 4. /avatar, 5. /settings (con Modifica scheda), 6. /credits ("CIAO"), 7. /missions, 8. /category-detail, 9. /share, 10. /actions (Schedario), 11. /quiz, 12. /suggest, 13. /inspire

## Backend
- JWT auth, MongoDB
- 7 categorie pre-seedate × 55 sottocategorie × 275 domande
- Categorie: Lavoro & Professione (12 sub), Amore & Relazioni (7), Vita Quotidiana (7), Sport & Movimento (8), Viaggi & Avventura (8), Cultura & Arte (7), Crescita Personale (6)
- LLM: Anthropic Claude Sonnet 4.6 via Emergent LLM key per /api/inspire
- Auto-preset avatar bg in base al gender alla prima onboarding (f→pink, m→cyan, nb→violet)
- 16 badge totali con sblocco automatico

## Frontend
- Onboarding: 4 step (età, altezza, gender+lifestyle, hobbies con 16 opzioni). Edit mode preselezionato quando l'utente è già onboarded
- Dashboard: avatar a corpo intero, settings gear top-right, niente icona Esci, action row = [Missioni (count) | Badge (count) | Carta], CTA principale = "Schedario" con icona library
- Schedario (`/actions`): redesign diegetico — kicker "· ARCHIVIO PERSONALE ·", 3 cartelle archivio (I. Registro delle esperienze / II. Codice del Cronista / III. Pergamene del Mentore) con strip laterale colorata e copy in stile codex
- Settings: Tema (4 palette), Modifica scheda personaggio, Crediti, Esci dall'app
- ThemeProvider con 4 palette (Cosmo Viola, Tramonto, Bosco Smeraldo, Oceano) — selezione persistita
- Nessun riferimento esplicito a "IA" nei testi user-facing
