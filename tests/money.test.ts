import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { verifyStripeSignature } from "../src/lib/stripe";
import { distributePool, splitRevenue } from "../src/lib/revenue";
const sign = (raw: string, t: number, secret: string) => `t=${t},v1=${crypto.createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex")}`;
test("stripe signature: valid, tampered, expired, wrong secret", () => {
  const raw = '{"id":"evt_1"}', now = 1_800_000_000;
  assert.ok(verifyStripeSignature(raw, sign(raw, now, "whsec_x"), "whsec_x", now));
  assert.ok(!verifyStripeSignature(raw + " ", sign(raw, now, "whsec_x"), "whsec_x", now));
  assert.ok(!verifyStripeSignature(raw, sign(raw, now - 1000, "whsec_x"), "whsec_x", now));
  assert.ok(!verifyStripeSignature(raw, sign(raw, now, "other"), "whsec_x", now));
  assert.ok(!verifyStripeSignature(raw, "", "whsec_x", now));
});
test("revenue split is 70% below and 75% from 100k downloads and never loses cents", () => {
  assert.deepEqual(splitRevenue(1000, 10), { gross: 1000, creator: 700, platform: 300 });
  assert.equal(splitRevenue(1000, 100_000).creator, 750);
  const out = distributePool(1001, { a: 1, b: 2 }); assert.ok(Object.values(out).reduce((s, x) => s + x.creator + x.platform, 0) <= 1001);
});
