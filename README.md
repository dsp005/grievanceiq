# GrievanceIQ – Grievance Root-Cause Intelligence & Repeat-Complaint Prevention

A prototype public-grievance portal. Citizens file and track complaints; officers see **which complaints keep coming back, why, and how to stop them**.

> Prototype for demonstration. It is not an official government website and has no connection to any government body.

## The problem

Complaints are often closed quickly but come back a few days later, because the fix treated the symptom (a tanker, a patch, a re-fuse) and not the cause. The challenge: use AI and technology to **identify recurring grievance patterns, uncover underlying service-delivery issues and prevent complaints from recurring**.

## How the project answers it

| Challenge requirement | What GrievanceIQ does |
|---|---|
| Identify recurring grievance patterns | Detects **repeat complaints** (same ward + issue within 45 days) and **failed fixes** (same complaint within 30 days after a closure); ranks ward–issue **hotspots**; heatmap and monthly trends |
| Uncover underlying service-delivery issues | Classifies each complaint into one of 22 issue themes and gives a data-backed **root-cause hypothesis** for each hotspot (e.g. ageing pipelines, transformer overload, missed collection routes) |
| Prevent complaints from recurring | **Early-warning signals** (a ward–issue pair running well above its baseline), plus an **immediate action, a systemic fix, an owner and a KPI** for every hotspot |
| Use AI | Optional AI report (Claude) written from aggregated statistics only; works without AI through a rule-based engine |

## Features

- **File a complaint** (English / हिन्दी): name, mobile, state, district, city, PIN, address, landmark, ward, optional GPS, 22 problem types, description. A tick confirmation and an SMS-style preview are shown.
- **Track a complaint** with the ticket ID and the registered mobile number.
- **Officer dashboard**: load demo data or upload/paste a CSV; KPIs, hotspots with playbooks, trends, heatmap, early warnings, downloadable report.

## Run it

No build step.

```bash
# open index.html in a browser, or serve the folder
python3 -m http.server 8000     # then visit http://localhost:8000
```

## Tests

The analysis logic (`logic.js`) has no DOM code, so it is unit-tested with Node's built-in test runner (Node 18+).

```bash
npm test
npm run lint
```

The tests cover theme classification, CSV and date parsing, column auto-detection and error messages, repeat and failed-fix rules, hotspot ranking, early-warning spikes, the demo data and the report. A GitHub Actions workflow (`.github/workflows/test.yml`) runs them on every push.

## Project structure

```
index.html      page structure (no inline scripts)
style.css       styles
logic.js        pure analysis logic (classify, parse CSV, repeat detection, hotspots, report)
i18n.js         English / Hindi text, Hindi issue names, list of states
app.js          user interface and event handling
tests/          unit tests
vercel.json     security headers for Vercel
```

## Deploy

- **Vercel**: import the GitHub repo, Framework Preset *Other*, leave build and output settings empty, Deploy.
- **GitHub Pages**: Settings → Pages → deploy from the `main` branch, root folder.

## Privacy and security

- All analysis runs in the browser. Complaints are stored only in the visitor's own browser (`localStorage`); there is no server or database.
- Name and mobile number are never part of the analysis or the AI report. The standard CSV export leaves them out; a separate contact-details export exists for follow-up.
- Strict Content-Security-Policy (no inline scripts, network access only to `api.anthropic.com` for the optional AI report), all user text is HTML-escaped before display, input is validated (mobile, PIN, address, length), no cookies, and the optional API key is typed at runtime and never saved.
- The form warns users not to enter Aadhaar, bank or card details, and shows the 112 emergency number.

## Limitations

- No shared backend yet, so complaints filed on one device are not visible on another; officer login and real SMS delivery would need a server and an SMS gateway.
- Root causes are rule-based, data-driven **hypotheses** to verify on the ground. They are not conclusions.
- Demo data is synthetic.

## AI usage

This project was designed and generated with AI assistance (Claude) through prompts. The optional in-app AI report also uses Claude and receives only aggregated statistics and a few sample complaint texts.

I can improve this site and build it best

