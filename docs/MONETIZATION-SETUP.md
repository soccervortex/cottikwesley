# Payments, tips and bounties: what the owner still has to set up

Everything runs in Stripe test mode with `sk_test_` keys and stays off without keys. Nothing was tested against live Stripe in development (no keys); the webhook, signature and idempotency logic are covered by tests and `npm run smoke`.

## Stripe (test mode first)
1. Stripe dashboard: create an account, enable Connect (Express) and copy the test secret key into `STRIPE_SECRET_KEY` (env only).
2. Add a webhook endpoint `https://<site>/api/v1/webhooks/stripe` with events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `account.updated`. Put the signing secret in `STRIPE_WEBHOOK_SECRET`. Local: `stripe listen --forward-to localhost:3000/api/v1/webhooks/stripe`.
3. Optional: a recurring 5 EUR price in `STRIPE_PRICE_PLUS`. Without it checkout creates the price inline.
4. Replays: every event id is stored (`stripe_events`) in the same transaction as its effects. Duplicates are acknowledged and ignored.

## Plus (5 EUR per month)
Creator share 70%, 75% from 100,000 downloads per month (`src/lib/revenue.ts`). Pool = active Plus subscriptions x 5 EUR, split by downloads of Plus mods (premium flag). Admin runs payouts: `POST /api/v1/admin/payouts {"period":"2026-11","poolCents":N}` then `{"run":true}`. Perks: no ads (no ad network exists, `ADS_ENABLED` is off), CDN downloads (`PLUS_CDN_URL`, needs a CDN you configure), cloud modpacks (`/api/v1/modpacks`), update API for the companion (`/api/v1/updates`).

## Tips (0% platform fee)
Card tips are Stripe destination charges to the creator's Connect account with no application fee. Stripe's processing fee is then paid by the platform account; decide if you accept that. Creators can add a PayPal.me link in Settings (shown as an outgoing link, ModPlatform never touches that money).

## Bounties
Pledges are charged to the platform Stripe balance and held until the requester accepts the delivery; then one transfer goes to the creator (minus `BOUNTY_FEE_PERCENT`, default 10%). Cancelling refunds. Holding customer funds can fall under payment-institution rules in some countries; get advice before going live. Open items: automatic release after a timeout, dispute handling, tax/VAT.

## Not done
Tax and VAT handling, invoices, KYC beyond Stripe's, a legal review of terms and privacy.
