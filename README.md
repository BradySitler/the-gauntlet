# The Gauntlet

Real-life mini games for the group. The first game, **Finding Glinda**, is the whole site for now.

## Finding Glinda

- `/` is the live case board everyone opens on their phone: current holder, Overtime and month-end countdowns, photo deadline, rules, sightings, chain of custody, roster and past months. It refreshes every few seconds.
- `/gm` is the Game Master console (password protected). Log finds, Overtime tags, holder changes and notes, attach photos, edit or delete entries, and manage players. Every entry has a "When" field, so past months can be entered by hand.
- `/case/YYYY-MM` is a filed month.

Game code lives in `src/games/finding-glinda/` so later mini games can sit beside it.

## Setup on Vercel

Environment variables:

| Name | What it is |
| --- | --- |
| `GM_PASSWORD` | Used once to bring the original single game into a GM account ("Bring it over" on the New Game screen), and as the session-signing fallback when `AUTH_SECRET` is unset. |
| `DATABASE_URL` | Postgres connection string. Add a Neon database from the Vercel Marketplace and it is set for you. Tables are created on first load. |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob store for photos. Create a Blob store in the project's Storage tab and it is set for you. |

Without `DATABASE_URL` and `BLOB_READ_WRITE_TOKEN` the app falls back to a local `.data/` folder, which is only for development.

## Local development

```bash
npm install
GM_PASSWORD=changeme npm run dev
```
