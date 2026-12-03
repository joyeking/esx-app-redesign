# ESX — front-end design study

A **front-end-only** redesign prototype of the ESX (Ethiopian Securities Exchange) trading app.
Built from the 12 unique screenshots in the project folder. No backend, no build step, no dependencies.

## Open it

Double-click `index.html`, or open it in any modern browser.
For the phone-frame presentation, use a desktop browser window; below 900px the layout fills the screen.

Use the **moon/sun button** in the top bar (or the sign-in screen) to switch between light and dark mode. Your choice is saved on the device.

## What's included

| Screen | Highlights |
| --- | --- |
| Sign in | Email/password, show-password toggle, remember me, secure-session note |
| Markets | Market summary, search, Equities/Bonds/ETFs/Favorites, Gainers/Losers/Volume, favorites, sparklines, portfolio shortcut |
| Portfolio | Account card, consistent P/L figures, return chart, allocation donut with external legend, holdings |
| Charts | Candlestick / line / area, volume + MACD panes, six time ranges, working fullscreen |
| Trade | Account picker, symbol picker, order form with live value estimate, Buy/Sell, order book, Details/Orders/Trades tabs |
| Reports | Five report groups with contextual sub-tabs, date/exchange/transaction filters, validation, result table |
| Notifications | Real message list, unread states, "mark all as read", working close/dismiss |

Every control is interactive: navigation, tabs, search, favorites, pickers, forms, chart modes, fullscreen, toasts and sign-out.

## What changed vs. the screenshots

### Bugs and broken states fixed
- **Stuck notification overlay** ("You have 0 Message") → a real notification sheet with messages, unread states, and a working close/backdrop dismiss.
- **WatchList card rendering placeholders as data** (`-`, `0.0`) → honest market summary, including an explicit zero-trade state for the debt market.
- **Contradictory portfolio numbers** (two different P/L totals, `-0` cash) → one consistent P/L (`ETB 11,955.92 / 34.61%`), clean zero values.
- **Meaningless `0.00` columns in list rows** → replaced with relevant bid/ask figures and a sparkline.
- **Order form active with no symbol selected** → disabled state with a clear "Select a security to trade" prompt.
- **Chart rendering as a stepped/spiky line with overlapping panes** → proper candles/line/area with distinct price, volume and MACD panes and readable axis labels.
- **Repeated placeholder returns (4.91% everywhere)** → distinct, deterministic return values per range.
- **"To Date" before "From Date"** → chronological From → To order, with validation for inverted dates.
- **Misaligned bottom-nav labels** → one consistent four-item nav (Markets, Charts, Trade, Reports) with even icon/label alignment.

### Visual overhaul
- **Palette**: new green/ink system (`#0e9f6e` emerald, `#0a3328` deep green, gold accent) replacing the uniform navy. Semantic colours are reserved for gain/loss only.
- **Type**: Manrope for display, DM Sans for UI, Roboto Mono for all figures (tabular numbers).
- **Components**: rounded cards, soft shadows, 14–22px radii, pill badges, segmented controls, bottom sheets with drag handles and backdrop, toast feedback.
- **Density**: single-column mobile layout, generous spacing, clear hierarchy; the order book moved below the form instead of being squeezed beside it.
- **States**: designed empty, disabled, unread and success states for every major surface.

All data is mock data defined at the top of `app.js` — swap it for real API responses later without touching the UI layout.

## Test it on your phone

A local web server is running from this folder on port **8000**.

### Option A — public link (working now)

Scan `phone-qr-live.png` with your phone camera, or open this URL in Safari:

**https://bathrooms-apt-consultancy-separate.trycloudflare.com**

This works over Wi‑Fi or mobile data — no firewall or same-network requirement. It's a temporary quick tunnel; it stops when the tunnel process is closed, and each new launch gets a different address. To start it again:

```powershell
cloudflared tunnel --url http://127.0.0.1:8000
```

### Option B — local network

Connect your phone to the **same Wi‑Fi** as this computer, then scan `phone-qr.png` or open:

**http://192.168.1.5:8000/**

If this fails on iPhone while working on the PC, Windows Firewall is blocking inbound Python. Allow Python through the firewall for Private networks, or just use Option A.

To start the server again later, run this in the project folder:

```powershell
python -m http.server 8000 --bind 0.0.0.0
```

If your phone is on mobile data instead of Wi‑Fi, you can expose it temporarily with a Cloudflare tunnel (installed here):

```powershell
cloudflared tunnel --url http://localhost:8000
```

Use the `https://…trycloudflare.com` URL it prints. Close the tunnel when you're done.

## Dark mode & the original navy

- Dark mode is a real theme with its own surface/ink tokens, not an invert filter. It follows your system preference on first load and remembers manual toggles.
- The deep navy from the original screenshots (`#0d2354`) appears only as a **thin outline on a few actions** — Create account, Trade, Browse securities, Mark all as read — plus a subtle stroke on the portfolio shortcut. In dark mode the stroke lifts to a lighter blue so it stays visible without shouting.

## Files

- `index.html` — markup and SVG icon sprite
- `styles.css` — design tokens and all component styles
- `app.js` — state, rendering, chart generation and interactions


## Refinement pass — UI/UX Pro Max skill

This project now uses the highest-starred design skill on GitHub,
[nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)
(~156k stars). It is installed at `~/.config/opencode/skills/ui-ux-pro-max` and can be
invoked in future sessions with the OpenCode `ui-ux-pro-max` skill.

The skill's searches for **Financial Dashboard** and **Banking/Traditional Finance**
drove this pass. Its generated system is saved in
`design-system/esx-trading/MASTER.md` with `tokens.json` / `tokens.css`.

What changed on top of the first redesign:

| Area | Improvement |
| --- | --- |
| Type | Inter UI + IBM Plex Mono figures; larger supporting copy (no sub-12px body text) |
| Colour | Trust-navy / emerald / gold system; every text token verified at >=4.5:1 in both themes |
| Contrast fixes | Muted text 3.46:1 → 7.24:1; primary button 3.39:1 → 10.36:1; dark fills adjusted for white text |
| Accessibility | Visible focus rings, 44px touch targets, aria-selected/current/pressed, dialog focus trap, Escape to close, screen-reader announcements, decorative SVGs hidden, skip link |
| Forms | Inline validation with `aria-describedby` for sign-in, order and report filters; native disabled states when no security is selected |
| Charts | Crosshair + OHLC tooltip (mouse and arrow keys), MACD legend, toggleable accessible data table, chart title/description |
| Navigation | Real hash routes with working browser Back, focus moved to screen heading, announced screen changes |
| Motion | 120/200/320ms tokens, press feedback without layout shift, `prefers-reduced-motion` honoured |
| Layout | 4/8px spacing rhythm, safe-area insets, 375px and landscape support |

Static checks: `node --check app.js` passes, no duplicate element IDs, no missing icon symbols,
balanced CSS braces. Open the browser pane in OpenCode for the final visual pass.

