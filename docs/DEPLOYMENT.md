# GlowBerrie Deployment Guide

GlowBerrie is a **modular monolith**: one Spring Boot backend and one Vite
frontend. There is no second backend service and no second API port.

```
                        ┌──────────────────────────┐
                        │          Vercel          │
                        │  Frontend/ (Vite, static)│
                        │  home, product, cart,    │
                        │  orders, admin, policies │
                        └────────────┬─────────────┘
                                     │ HTTPS JSON + Bearer JWT
                                     │ (HttpOnly cookie also set)
                                     ▼
                        ┌──────────────────────────┐
                        │   Render (Docker)        │
                        │   Spring Boot on :8080   │
                        │   auth, catalog, cart,   │
                        │   orders, Razorpay,      │
                        │   admin, uploads, mail   │
                        └────────────┬─────────────┘
                                     │ TLS JDBC
                                     ▼
                        ┌──────────────────────────┐
                        │      Aiven MySQL         │
                        │  users, products, carts, │
                        │  orders, payments        │
                        └──────────────────────────┘
```

| Piece | Host | What it serves |
|-------|------|----------------|
| Frontend | Vercel | Static Vite build (`Frontend/dist`) |
| Backend | Render (Docker) | All `/api/**` endpoints, `/uploads/**`, `/health` |
| Database | Aiven MySQL | Schema owned by Flyway migrations |
| Payments | Razorpay | Hosted checkout; server verifies every signature |
| Email | Any SMTP provider | Order confirmation and status emails (optional) |

---

## 1. Local development

Prerequisites: Java 21, Maven, Node 18+, MySQL 8.

```powershell
# 1. Start MySQL (this machine uses port 3307)
# 2. Export the local environment (DB, JWT, Razorpay test keys, admin bootstrap)
. .\glowberrie-env.ps1

# 3. Backend on http://localhost:8080
cd Backend\UserService
mvn -o spring-boot:run

# 4. Frontend on http://localhost:5173 (second terminal)
cd Frontend
npm install
npm run dev
```

The frontend `.env` is optional. `VITE_API_URL` defaults to the current host on
port 8080, so `http://localhost:5173` talks to `http://localhost:8080` with no
configuration. See `Frontend/.env.example`.

The backend variables are documented in `Backend/UserService/.env.example`.
Copy only the values you need into your shell or Render dashboard; never commit
a filled-in copy.

---

## 2. Environment variables

### Frontend (Vercel → Project Settings → Environment Variables)

| Key | Required | Example | Notes |
|-----|----------|---------|-------|
| `VITE_API_URL` | Yes in production | `https://glowberrie-api.onrender.com` | Backend origin, no trailing slash |
| `VITE_REGISTER_URL` | No | same as `VITE_API_URL` | Legacy alias; registration is `/api/register` on the same backend |
| `VITE_PRODUCTS_API_URL` | No | same as `VITE_API_URL` | Catalog is served by the same backend |
| `VITE_RAZORPAY_KEY_ID` | No | *(empty)* | Legacy. The key id is fetched from the backend `/config` endpoint |

### Backend (Render → Environment)

| Key | Required | Example / notes |
|-----|----------|-----------------|
| `DB_URL` | Yes | `jdbc:mysql://<host>:<port>/glowberrie?ssl-mode=REQUIRED` |
| `DB_USERNAME` | Yes | Aiven service user (for example `avnadmin`) |
| `DB_PASSWORD` | Yes | Aiven password (secret) |
| `JWT_SECRET` | Yes | ≥ 32 bytes of UTF-8 text, e.g. `openssl rand -base64 48` |
| `JWT_ISSUER` | No | `glowberrie-auth` |
| `JWT_ACCESS_EXPIRY_MINUTES` | No | `30` |
| `JWT_REFRESH_EXPIRY_HOURS` | No | `168` |
| `JWT_COOKIE_SECURE` | Prod | `true` |
| `JWT_COOKIE_SAME_SITE` | Prod | `None` (cross-site Vercel → Render) |
| `CORS_ALLOWED_ORIGINS` | Yes | `https://your-app.vercel.app` (comma-separated, no `*`) |
| `FRONTEND_URL` | No | Single-origin fallback when `CORS_ALLOWED_ORIGINS` is absent |
| `SITE_URL` | Yes | `https://your-app.vercel.app` (used in email links) |
| `FORWARD_HEADERS_STRATEGY` | No | `framework` (honours `X-Forwarded-*` behind Render TLS) |
| `RAZORPAY_KEY_ID` | Yes* | `rzp_test_...` until go-live, then `rzp_live_...` |
| `RAZORPAY_KEY_SECRET` | Yes* | Secret; never exposed to the browser |
| `RAZORPAY_WEBHOOK_SECRET` | No | Reserved for a future webhook endpoint (not used yet) |
| `MAIL_ENABLED` | No | `true`; set `false` to disable email even with SMTP |
| `SPRING_MAIL_HOST` | No | Empty ⇒ email is skipped, checkout still works |
| `SPRING_MAIL_PORT` | No | `587` |
| `SPRING_MAIL_USERNAME` | No | SMTP user |
| `SPRING_MAIL_PASSWORD` | No | SMTP password (secret) |
| `SPRING_MAIL_PROPERTIES_MAIL_SMTP_AUTH` | No | `true` |
| `SPRING_MAIL_PROPERTIES_MAIL_SMTP_STARTTLS_ENABLE` | No | `true` |
| `MAIL_FROM` | No | `no-reply@glowberrie.com` |
| `MAIL_FROM_NAME` | No | `GlowBerrie` |
| `APP_UPLOADS_DIR` | No | `uploads` or a persistent disk mount (see §7) |
| `ADMIN_BOOTSTRAP_ENABLED` | First deploy | `true`, then `false` after the first admin exists |
| `ADMIN_USERNAME` | First deploy | First admin username |
| `ADMIN_EMAIL` | First deploy | First admin email |
| `ADMIN_PASSWORD` | First deploy | ≥ 8 characters, hashed before storage |
| `ADMIN_PHONE` | No | Optional; a unique placeholder is used when absent |

\* Without Razorpay credentials the backend still starts and the catalogue,
cart, orders and admin panel work. Only the payment endpoints report
`configured: false`.

**Never** put secrets in `application.properties`, `render.yaml`, the frontend
bundle, or a committed `.env`.

---

## 3. Database (Aiven MySQL)

1. Create an Aiven MySQL service (free/startup plan is enough to launch).
2. Copy the **Service URI** and split it into `DB_URL`, `DB_USERNAME`,
   `DB_PASSWORD`. Use `ssl-mode=REQUIRED` (Aiven requires TLS).
3. Allow Render egress: Aiven accepts public connections by default. If you
   enable an IP allowlist, add Render's outbound addresses.
4. Start the backend once. Flyway runs `classpath:db/migration` and creates or
   migrates the schema. Hibernate never alters the schema
   (`ddl-auto=none`).
5. Verify: `GET https://<backend>/health` → `{"status":"UP"}`.

Aiven's free plan has a low connection limit; the production profile already
caps Hikari at 5 connections.

**Do not** point production at the local development database, and do not run
`DROP`, `TRUNCATE`, or a schema reset against a database with real users,
products, orders or payments.

---

## 4. Deploy the backend to Render

1. Push the repository to GitHub.
2. Render → **New → Web Service** → connect the repo.
3. **Root Directory**: `Backend/UserService`.
4. **Runtime**: Docker (the included `Dockerfile` builds Java 21).
5. **Health check path**: `/health`.
6. Add the backend environment variables from §2.
7. Deploy. The URL is `https://<service>.onrender.com` (HTTPS terminated by
   Render; `server.forward-headers-strategy=framework` keeps generated URLs
   correct).

`Backend/UserService/render.yaml` records the same settings. Render only
auto-detects a blueprint at the repository root, so with this layout use the
dashboard steps above (or move the file to the root and adjust `rootDir`).

The Docker image runs with `--spring.profiles.active=prod`, which:
- requires `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`;
- sets the JWT cookie to `Secure` + `SameSite=None`;
- caps the Hikari pool at 5 connections.

---

## 5. Deploy the frontend to Vercel

1. Vercel → **Add New Project** → import the repo.
2. **Root Directory**: `Frontend`.
3. Framework preset **Vite**; build `npm run build`; output `dist`.
4. Add `VITE_API_URL` (and optionally the legacy aliases), then Deploy.
5. `vercel.json` sends `/` and `/index.html` to `home.html`; the shop is public,
   and signed-out visitors get a Sign in link.

After the first deploy, add the Vercel domain to `CORS_ALLOWED_ORIGINS` on
Render and redeploy the backend.

---

## 6. Custom domain and HTTPS

1. Vercel → Project → **Domains** → add `www.example.com` / `example.com`.
   Follow the DNS instructions. Vercel issues and renews the TLS certificate.
2. Render → Service → **Settings → Custom Domains** → add
   `api.example.com`. Render issues TLS for it.
3. Set `VITE_API_URL=https://api.example.com`, `SITE_URL=https://www.example.com`,
   and `CORS_ALLOWED_ORIGINS=https://www.example.com,https://example.com`.
4. Redeploy both sides. Keep `JWT_COOKIE_SECURE=true` and
   `JWT_COOKIE_SAME_SITE=None` for the cross-site cookie.
5. Verify HTTPS redirects and that the browser shows no mixed-content warnings.

The favicon is served from `Frontend/public/favicon.svg` and `favicon.ico` and is
copied into `dist` by Vite. Privacy Policy and Terms & Conditions are static
pages linked from every footer.

---

## 7. Admin image uploads

Admin-uploaded product images are written to `APP_UPLOADS_DIR` and served from
`/uploads/**`. On Render's free plan the filesystem is **ephemeral**: images are
lost on every redeploy/restart.

Choose one:

- **Persistent disk (paid Render plan):** attach a disk (for example mounted at
  `/var/data`) and set `APP_UPLOADS_DIR=/var/data/uploads`.
- **Object storage (recommended at scale):** move uploads to S3/R2 and store the
  public URL in `product_image`, as the catalog already does for imported
  images.

The database stores only the resulting URL, so switching storage later does not
require a schema change.

---

## 8. Razorpay

1. Create a Razorpay account and use **Test mode** first.
2. Copy the **Key ID** and **Key Secret** into `RAZORPAY_KEY_ID` /
   `RAZORPAY_KEY_SECRET` on Render.
3. Enable **UPI** for the account in the Razorpay Dashboard under payment
   methods. Checkout requests UPI together with cards, netbanking, wallets and
   EMI, but Razorpay only shows methods that are enabled for the account and
   allowed for the customer's region.
4. The backend creates every Razorpay order from the persisted order total; the
   browser never sends an amount.
5. Payment success is accepted only after the backend verifies the Razorpay
   signature with the secret. Forged signatures are rejected and the payment is
   marked `FAILED`. The actual method (for example `upi`) is recorded when
   Razorpay can be reached.
6. Before go-live, complete Razorpay KYC, switch to live keys, and re-test a
   small real payment.

Test cards (Razorpay test mode): `4111 1111 1111 1111`, any future expiry, CVV
`123`. The OTP/CAPTCHA step depends on the account's test configuration.

**Known limitation:** confirmation currently happens when the browser returns
from checkout. If the customer closes the tab after paying but before the
verification call, the order stays `PENDING` while Razorpay may hold a captured
payment. Add a Razorpay **webhook** (`payment.captured` / `payment.failed`) and
reconcile it server-side before scaling. `RAZORPAY_WEBHOOK_SECRET` is reserved
for that work.

### Cash on delivery

Checkout offers **Cash on delivery (COD)** alongside Razorpay. The browser sends
`paymentMethod: "COD"` with the delivery details; it never sends an amount.

- A COD order is stored with `payment_method = COD`, status `CONFIRMED`, and a
  payment row with method `COD` and status `PENDING`. Stock is reserved at order
  creation exactly as it is for online payments.
- Razorpay order creation explicitly refuses COD orders, so a customer cannot
  pay twice for the same purchase.
- When an administrator moves the order to `DELIVERED`, the pending COD payment
  becomes `CAPTURED`. Until then it remains `PENDING`, so reports do not claim
  cash was received before delivery.
- Customer/admin cancellation of an unpaid COD order restores tracked stock and
  closes the payment row. Cancelled COD orders do **not** restore cart items.
- Order emails state that payment is due on delivery and never include payment
  identifiers or secrets.

---

## 9. Order emails

Order confirmation and status-change emails are sent asynchronously through
Spring Mail. They include the order number, items, amount and payment status;
they never include card data or tokens.

- If `SPRING_MAIL_HOST` is empty, the app starts normally, checkout works, and
  the skipped email is logged (`SMTP is not configured`).
- `MAIL_ENABLED=false` disables email even when SMTP exists.
- A delivery failure is logged and never breaks checkout.
- Set `SITE_URL` so the "view your order" link points at the deployed frontend.

---

## 10. CORS, JWT and security checklist

- [ ] `CORS_ALLOWED_ORIGINS` contains only real frontend origins (no `*`).
- [ ] `JWT_SECRET` is a fresh random value of at least 32 bytes, unique to
      production.
- [ ] `JWT_COOKIE_SECURE=true` and `JWT_COOKIE_SAME_SITE=None` in production.
- [ ] Admin bootstrap variables are removed or `ADMIN_BOOTSTRAP_ENABLED=false`
      after the first admin exists.
- [ ] `RAZORPAY_KEY_SECRET` and SMTP credentials exist only in Render's
      environment, never in git.
- [ ] `/api/admin/**` requires `ROLE_ADMIN`; customer tokens get 403.
- [ ] One customer cannot read, cancel or pay another customer's order.
- [ ] Prices and totals are computed server-side; the browser sends only
      delivery details and the chosen payment method (`RAZORPAY` or `COD`).
- [ ] Order emails contain no secrets or card data.
- [ ] Error responses are JSON (`{status, error, message, path}`) and never leak
      stack traces.
- [ ] `GET /health` returns 200.
- [ ] HTTPS is enforced on both hosts and the favicon and policy pages load.

---

## 11. Launch verification

Run these against the deployed URLs after the final deploy:

```text
GET  https://<backend>/health                         -> 200 {"status":"UP"}
GET  https://<frontend>/                              -> home.html
GET  https://<frontend>/favicon.svg                   -> 200
GET  https://<frontend>/privacy-policy.html           -> 200
GET  https://<frontend>/terms-and-conditions.html     -> 200
POST https://<backend>/api/register                   -> creates a customer
POST https://<backend>/api/login                      -> access + refresh tokens
GET  https://<backend>/api/products                   -> 100 products
POST https://<backend>/api/cart                       -> authenticated add
POST https://<backend>/api/orders                     -> order with server total
                                                     (paymentMethod: RAZORPAY|COD)
GET  https://<backend>/api/payments/razorpay/config   -> configured + key id
POST https://<backend>/api/payments/razorpay/create-order -> Razorpay order
POST https://<backend>/api/payments/razorpay/verify   -> real test payment only
GET  https://<backend>/api/orders                     -> only this customer's orders
```

Browser checks:

- [ ] Sign up, log in, browse, search and filter the catalogue.
- [ ] Add to cart, change quantity, remove, clear.
- [ ] Checkout validates the delivery form and shows the server total.
- [ ] Razorpay modal offers UPI when enabled on the account; cards, netbanking
      and wallets are still available.
- [ ] Selecting **Cash on delivery** places a `CONFIRMED` order without opening
      Razorpay; the orders page shows "Cash on delivery" and no **Pay now** button.
- [ ] Admin marking a COD order `DELIVERED` changes its payment to `CAPTURED`
      with method `COD`.
- [ ] Dismissing the Razorpay modal restores the cart and cancels the order.
- [ ] A successful test payment confirms the order and empties the cart.
- [ ] Orders page lists history, opens details, retries payment, cancels an
      unpaid order.
- [ ] Admin login works; product create/edit/upload works; order status changes
      work; a customer token cannot call admin APIs.
- [ ] Emails arrive (if SMTP configured) with the order number, items, amount
      and payment status.
- [ ] Mobile layout (≈390 px) has no horizontal overflow.

---

## 12. Logging and operations

- Application logs go to stdout; Render captures them. `logging.level.com.reglogin=INFO`.
- Email skips/failures are logged with a masked recipient.
- Unexpected server errors are logged with method + path and returned as a
  generic JSON 500; they never expose internals.
- Razorpay aborts log when a remote captured/authorised payment blocks a
  cancellation.
- Keep the Render health check on `/health`; Render restarts an unhealthy
  instance automatically.
- Back up Aiven MySQL (Aiven automated backups) before any migration or bulk
  catalog change.
