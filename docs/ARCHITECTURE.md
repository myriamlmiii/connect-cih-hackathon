# Connect — architecture

**Connect is a plugin, not an app, and it never holds money.** It owns the courier experience, the Glovo integration and the logic (netting, split, tax/CNSS, 80k Guard, income score). The CIH group holds and moves the funds.

```mermaid
flowchart LR
  subgraph Glovo["Glovo (host app + shift API)"]
    GA["Courier app<br/>Connect tab (plugin)"]
    GS["Shift API"]
  end
  subgraph Connect["Connect (startup, no licence)"]
    FE["Connect plugin UI<br/>Darija / Arabic / English"]
    BE["Connect backend<br/>netting · split · declaration · 80k Guard · score"]
    CC["CIHClient<br/>(one interface)"]
  end
  subgraph CIH["CIH group"]
    LC["Lana Cash<br/>Wallet API: wallet + prepaid card"]
    CB["CIH Bank<br/>BaaS Pro &amp; TPE API: treasury, settlement"]
    SF["Sofac<br/>financing"]
  end
  CM["CIH Mobile<br/>same Connect module"]

  GA --> FE
  GS -- "confirmed shift (HMAC webhook)" --> BE
  FE --> BE
  BE --> CC
  CC -- "accounts, transfers, balance" --> LC
  CC -- "treasury advance, card payments" --> CB
  CC -- "loan offer, accept, repay" --> SF
  CB -. "advances the payout each evening" .-> LC
  GS -. "repays CIH weekly (automatic debit)" .-> CB
  CM --> BE
```

## Roles

| Party | Does | Does not |
|---|---|---|
| Connect | Courier UX, Glovo integration, split/tax/CNSS engine, 80k Guard, income score; instructs the CIH group | Hold funds, lend, need a licence |
| Lana Cash | KYC, white-label wallet and prepaid card ("powered by Lana Cash"), QR tips, cash points | Decide credit |
| CIH Bank | Treasury advancing each evening payout, Glovo's settlement account and reserve, full account after 3 months | Share balances with Glovo |
| Sofac | Decides and funds the advance, paid to the partner garage, repaid at 8% of each payout | |
| Glovo | Confirms shifts by API, repays CIH weekly by automatic debit | See balances (only `enrolled` and `last_payout_sent_on`) |

## Money flow of one evening payout

1. Glovo confirms the shift (`POST /platform/shifts`, signed, idempotent).
2. Connect computes advance = earnings − customer cash held, then the split (tax → CNSS → repayment → 80k reserve → savings → spend).
3. `CIHClient.transfer`: CIH treasury → courier wallet at Lana Cash. Connect's code never credits an account itself.
4. Weekly, Glovo repays CIH (`/platform/settlements`); the reserve and an early-warning rule (income −40% pauses repayments) limit CIH's risk.

## Code layout (repo `khlass/`, internal name kept)

- `apps/courier`: Next.js 15 static app; `/story` Story Mode, `?mode=juror`, `?presenter=1`. `src/lib/engine.ts` is the in-browser port of the backend rules.
- `services/api`: FastAPI; `domain/` pure rules (int centimes) → `usecases/` → `api/` routes; `integration/` holds `CIHClient` and the only wire-aware file `cih_http.py`.
- `services/mock-cih`: standalone mock of the CIH APIs. Swapping to CIH's sandbox: see `docs/API_INTEGRATION_NOTE.md`.
- Rates and thresholds only in `config/rules.json` (and its copy in `apps/courier/src/config/rules.json`).

## Contracts and compliance

Contract summary in Darija, signed by SMS code (e-signature, law 43-20); data consent is a separate screen (law 09-08); the Sofac credit contract is separate (written offer, 7-day withdrawal). Copy never says "factoring": it is a platform-confirmed earnings advance.
