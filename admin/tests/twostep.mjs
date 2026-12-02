// Shared by the live tests: two-step sign-in is compulsory, so each test person gets an authenticator set up in the
// database (a known test secret) and the test types the code the way a phone app would.
import { createHmac } from 'node:crypto';
export const SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
export function totp(secret = SECRET, at = Date.now()) {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = '';
  for (const c of secret.replace(/=+$/, '')) bits += abc.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(at / 30000)));
  const mac = createHmac('sha1', key).update(msg).digest(), o = mac[19] & 15;
  return String((mac.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
export const factorSql = (uid) => `insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, secret, created_at, updated_at)
  values (gen_random_uuid(), '${uid}', 'test', 'totp', 'verified', '${SECRET}', now(), now());`;
// Type the app code on the "Second step" screen (or in the "Confirm it's you" box) until the server accepts it.
// This test machine's internet address changes between requests, which the sign-in system refuses on purpose: keep trying.
export async function typeCode(page, input, button, done, tries = 8) {
  await page.waitForSelector(input, { timeout: 20000 });
  for (let i = 0; i < tries; i++) {
    await page.fill(input, totp()); await page.click(button);
    if (await page.waitForSelector(done, { timeout: 9000 }).then(() => true).catch(() => false)) return true;
    if (i % 2) await page.waitForTimeout(Math.max(0, 30000 - (Date.now() % 30000)) + 500);   // next code
  }
  return false;
}
export const secondStep = (page) => typeCode(page, '#app', 'button:has-text("Continue")', 'nav a');
