# ESX trading demo

Open `index.html` directly. The demo starts on **Markets**. Open **Demo** to change accounts or sign out, or open `index.html#/login` to start with the sample sign-in form. Use only the supplied demo credentials.

This is a front-end prototype. It has no broker connection, authentication service or live market feed. Prices, charts, portfolio balances, and reports are sample data. Orders stay in memory and disappear on reload. The first visit shows a four-step quick tour. Open **Demo → Quick tour** to replay it or **Demo → Manage demo data** to reset the demo. Only the theme choice and tour dismissal are saved in this browser.

## Screens

| Route | What to try |
| --- | --- |
| `#/markets` | Change boards, search by name or ticker, sort securities, or star a favorite. Select a row to open its chart. |
| `#/charts` | Choose a symbol, chart type and period. Expand the chart, use the arrow keys to inspect candles or open the price table. |
| `#/trade` | Choose an account and side. Enter a quantity, select a price from the order book, review the ticket, then cancel or confirm a simulated order. |
| `#/portfolio` | Compare account balances, returns, allocation and holdings. Open a position’s chart or trade ticket. |
| `#/reports` | Select a report and date range. More filters narrows the sample records by exchange, settlement date and transaction type. Report groups share one sample dataset. |
| `#/login` | Try sign-in validation, password visibility and the account help dialogs. |

Open **Demo** for account settings and appearance. On phones, tap the search icon to filter quotes, the asset heading to switch lists, or the Trades / Volume / Value strip to switch boards. The five main destinations move to the bottom edge.

The bell shows the sources of the three newest unread notifications and a count for any others. Tap the stack or bell to open the inbox. Expand one item to read it, or mark all as read. Submitting a simulated order adds a notification. Reloading restores the sample inbox. Alerts stay in this tab; there is no push service.

## Files

- `index.html` — screens, native dialogs and inline SVG icons.
- `styles.css` — active theme variables, component styles and responsive layouts.
- `app.js` — sample data, navigation, SVG plots and interactions.
- `design-system/esx-trading/` — original design references. The demo loads its styles from `styles.css`.

## Test it on your phone

The QR images and addresses below are from a previous preview. They only work while the corresponding server or tunnel is active at that address.

### Option A — temporary public link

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
