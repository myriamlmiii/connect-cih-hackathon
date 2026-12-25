# Connect

**[Run the interactive demo ↗](https://myriamlmiii.github.io/myriamlmiii/#connect)** · [Experiment index](https://github.com/myriamlmiii/myriamlmiii/blob/main/PROJECTS.md)

How much can a courier spend after a shift? The prototype uses centimes. Reserve 1% and 2% for two illustrative pots, then save a share of the remaining balance. This scenario omits debt and prior shifts. These are demo settings only.

**Connect is a fintech startup, powered by CIH Bank & Lana Cash.** A plugin inside the Glovo courier app pays couriers every evening for free, sorts the money (tax, CNSS, savings, spending), prepares the quarterly declaration and, after 3 months of verified payouts, unlocks a Sofac advance. Lana Cash holds the wallet and prepaid card, CIH's treasury advances each payout, Sofac lends: Connect never holds money.

CIH Bank "Seamless Banking" hackathon, Track 2 (micro-businesses, freelancers and self-employed). *Paid today, compliant automatically, bankable in 3 months instead of 24.*

> Concept prototype — not affiliated with Glovo. Banking APIs are mocked behind one adapter. The code and folder names still say "Khlass" (the earlier working name): read Khlass = Connect.

[Demo recording](docs/demo.webm) · [Screen walkthrough](docs/story-shots) · [Wireframes](docs/wireframes/board.png) · [Architecture](docs/ARCHITECTURE.md)

## Run the demo locally

Requirements: Node 20+.

```bash
cd apps/courier && npm install && npm run build && cd ../.. && npm run serve
```

Then open **http://localhost:3200/story**. It runs fully offline: the money rules run in the browser, with the same numbers every time (312, 200 → 112, Q1 turnover 21,000, score 827, MAD 3,000).

| URL | What |
|---|---|
| `/story` | Story Mode: 10 beats, 16:9. Keys: `→`/`Space` next · `←` back · `1`–`0` jump · `R` reset · `M` mute · `A` API drawer · `P` presenter notes · `L` phone Darija/English · `F` fullscreen |
| `/story?autoplay=1` | All beats on a timer (about 96 s) |
| `/?mode=juror` | Phone-only page for a juror: **End shift** → notification → real app. `npm run qr` makes `docs/qr-juror.png` |
| `/?presenter=1` | The original presenter panel with the whole app |

## Deploy (Vercel)

The build is plain static files in `apps/courier/out` (`vercel.json` there enables clean URLs, so `/story` works).

```bash
npx vercel login
npx vercel deploy apps/courier/out --prod
npm run qr -- https://<your-app>.vercel.app/?mode=juror
```

## Deliverables

- Wireframe board: [`docs/wireframes/board.png`](docs/wireframes/board.png) (every beat and phone screen in `docs/wireframes/`; regenerate with `npm run wireframes`)
- [API integration note](docs/API_INTEGRATION_NOTE.md)
- [Architecture](docs/ARCHITECTURE.md)
- Demo recording: [`docs/demo.webm`](docs/demo.webm) (`npm run record`)

## Developing

```bash
npm run setup      # once: Python venv + npm workspaces
npm test           # pytest + typecheck (the done-gate)
npm run e2e        # Playwright; BASE_URL=http://localhost:3200/ with the static build served
npm run dev        # backend :8000 + courier :3000 (set NEXT_PUBLIC_BACKEND=api to use it)
```

See the [contributor guide](./CONTRIBUTING.md) for the project rules (money in int centimes, rates only in `config/rules.json`, strings only in `i18n/{ary,ar,en}.json`). `SPEC.md` is the product spec, `progress.md` the build log.

Brand assets: `scripts/make-brand.py` derives the transparent logos from `apps/courier/public/brand/connect-logo.jpg`.
