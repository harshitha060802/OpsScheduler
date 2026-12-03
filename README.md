# OpsScheduler

**AI-assisted crew scheduling for small field-service businesses** (solar, roofing, remodeling, electrical).

Small operations teams often schedule crews in a giant spreadsheet. It works, but it's hard to read, double bookings are easy to miss, and answering "who's free next week?" means scrolling and counting. OpsScheduler gives that team a visual board, catches problems automatically, and adds AI where it saves real time. A person still approves every change.

> All data in the demo is made up (company: *Desert Ridge Builders*). Dates are relative to today, so the demo always looks current.

## Features

**Scheduling**
- **Project board.** Projects × weeks, with each crew lead on top and their members underneath. Drag people between weeks and projects (on phones, press and hold, then drag), remove them, and undo or redo any change.
- **People view.** Everyone × weeks, so you can see who's free (dashed green) or double-booked (orange).
- **Assign panel.** Assign individuals or a whole crew. Free people with the right skills are listed first, and if someone is booked elsewhere you're told before they're moved.
- **Crews.** Crew cards show the lead, members, skills and how busy each crew is over the next 4 weeks. You can add, edit or remove people, create or delete crews, change a lead, and drag people between crews. Removing someone shows their upcoming bookings first.
- **Projects.** Create, edit or delete projects. If you shorten a project's dates, you're told which bookings will be removed.
- **Dashboard.** People scheduled, utilization by week, double bookings, projects starting and ending, and projects short on crew.

**AI features** (a human approves every change)
| Feature | What it does |
|---|---|
| Ask the schedule | Plain-English questions like "Who's free next week with electrical skills?" |
| Conflict fix | For each double booking, suggests the best replacement and explains why. Nothing changes until you click Approve. |
| Best crew match | When assigning a whole crew, recommends the one where nobody has to move and the skills fit |
| Project from text | "Roof replacement for Mesa Homes, Jan 19 to Feb 6, 4 people" fills in the new-project form for you to check |
| Weekly summary | A one-click briefing for the ops manager, ready to paste into an email |

**Demo mode.** If no AI key is connected, every AI feature falls back to built-in rules and is labelled *Demo mode*, so the app never breaks during a demo.

## Tech stack

- React 19 + TypeScript + Vite
- Tailwind CSS v4
- React Router
- State: React context + reducer with undo/redo history, saved to `localStorage`
- AI: Anthropic Claude API, called from a Vercel serverless function (`api/ai.ts`) so the API key never reaches the browser. It has a per-IP rate limit, and the model's answers are checked before the app uses them.
- Hosting: Vercel

## Run it locally

```bash
npm install
npm run dev          # http://localhost:5173 (AI features run in demo mode)
```

To test the real AI locally, install the Vercel CLI and run `vercel dev` with `ANTHROPIC_API_KEY` set in a `.env` file. Don't commit the `.env` file.

## Deploy to Vercel

1. Push this repo to GitHub.
2. In Vercel, click **Add New → Project**, import the repo, and keep the defaults (Vite is detected automatically).
3. In **Settings → Environment Variables**, add:
   - `ANTHROPIC_API_KEY`: your key from console.anthropic.com
   - `ANTHROPIC_MODEL` (optional): defaults to `claude-haiku-5-5`
4. Redeploy. Tip: set a monthly spend limit in the Anthropic Console.

## Project structure

```
api/ai.ts                  Serverless AI endpoint (prompts, rate limit, JSON checks)
src/data/                  Types + seed data for the demo company
src/store/store.tsx        App state, undo/redo, localStorage
src/lib/schedule.ts        Scheduling logic: conflicts, availability, crew grouping
src/lib/ai.ts              AI features + rules-based demo-mode fallbacks
src/components/            Layout, assign panel, ask panel, conflict cards
src/pages/                 Project board, People view, Dashboard, Projects, Crews
src/lib/useDrag.ts         Drag and drop for mouse and touch (press and hold on phones)
src/config.ts              App name (change it in one place)
```

## Product decisions

- **A human approves every AI action.** AI suggests, and a person approves. Scheduling mistakes cost real money, so trust matters more than automation.
- **Crews stay together.** Field teams work as crews under a lead, so the board groups by crew rather than showing a flat list of names.
- **Leads stay put.** A lead can't be dragged out of their own crew. You choose a new lead first, so a crew is never left without one by accident.
- **Always demo-able.** The rules-based fallback means the product works with no API key, no network, and no surprise bill.
- **Out of scope for v1:** logins and multiple companies, time off, and payroll.
