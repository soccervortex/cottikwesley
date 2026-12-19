# Creator payouts (Stripe Connect Express)

## Flow
- Creator presses connect in settings: `POST /api/v1/connect` creates an Express account (`business_type=individual`, monthly payout schedule on day 1) and returns a one time onboarding link. Stripe collects identity and bank details, we store only the account id and a ready flag (kept current by the `account.updated` webhook).
- Plus revenue is pooled per month. `POST /api/v1/admin/payouts {period, poolCents}` splits the pool by Plus downloads, `{run:true}` sends transfers (separate charges and transfers, idempotent per payout) to ready creators with at least `MIN_PAYOUT_CENTS`.
- Platform fee: the platform keeps its share of the pool in its own Stripe balance (this is the fee). `application_fee_amount` applies to destination or direct charges for a sale made on a creator's behalf; Plus is a single platform subscription spread over many creators, so transfers fit better and there is no per-creator charge to attach a fee to.
- Owner share: add the owner's personal payout bank account (individual account) in the Stripe dashboard on the platform account and set its payout schedule to monthly. Not done by code and not verified.

## Switch
`connectEnabled()` needs `STRIPE_SECRET_KEY`. `stripeEnabled()` (Plus checkout) needs `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`; `STRIPE_PRICE_PLUS` is optional (without it a 5 EUR monthly price is created inline). See `docs/MONETIZATION-SETUP.md`.

## Verified against Stripe docs (docs.stripe.com/connect/express-accounts, read 2026-12-15)
- Platforms in the Netherlands can create Express accounts.
- Express accounts can be created with `business_type=individual` and onboarding collects identity and bank data; the platform must complete its Connect platform profile and Express branding in the dashboard.
- Platform can schedule automatic payouts for Express accounts.
## Not verified
- That a Dutch individual without a KvK is accepted for every activity: Stripe decides during onboarding and the docs do not state a KvK rule either way. Test with a Stripe test mode account first, and check Stripe's NL Connect terms.
- Live behaviour of this code: never run against the Stripe API (no key). Tax duties (income reporting, VAT) are not handled.
- Webhook for Connect must be added in the Stripe dashboard (Connect events, `account.updated`).
