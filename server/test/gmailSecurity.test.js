import test from "node:test";
import assert from "node:assert/strict";

process.env.GMAIL_TOKEN_KEY = "test-key-test-key-test-key-1234";
process.env.GMAIL_CLIENT_ID = "id";
process.env.GMAIL_CLIENT_SECRET = "secret";
process.env.GMAIL_REDIRECT_URI = "https://node.example.com/api/integrations/gmail/callback";
process.env.FRONTEND_URL = "https://staging.example.com";

const { signState, verifyState, buildAuthUrl, SCOPES, isGmailConfigured } = await import("../services/gmailService.js");
const { encryptToken, decryptToken } = await import("../services/gmailStore.js");
const { safeReturnOrigin } = await import("../controllers/gmailController.js");

test("the state proves who started the connection and cannot be edited", () => {
  const s = signState({ uid: "42", returnUrl: "https://categorizr-staging.vercel.app" });
  const data = verifyState(s);
  assert.equal(data.uid, "42");
  const [body, mac] = s.split(".");
  const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url")), uid: "7" })).toString("base64url");
  assert.equal(verifyState(`${forged}.${mac}`), null);
  assert.equal(verifyState("garbage"), null);
  assert.equal(verifyState(""), null);
});

test("an old state is refused", () => {
  const realNow = Date.now;
  const s = signState({ uid: "1" });
  Date.now = () => realNow() + 11 * 60 * 1000;
  try {
    assert.equal(verifyState(s), null);
  } finally {
    Date.now = realNow;
  }
});

test("the Google link asks only for read-only Gmail plus the address", () => {
  const url = new URL(buildAuthUrl("42", "https://app.categorizr.com"));
  assert.equal(url.searchParams.get("scope"), SCOPES);
  assert.match(SCOPES, /gmail\.readonly/);
  assert.doesNotMatch(SCOPES, /gmail\.(modify|send|compose)|mail\.google\.com/);
  assert.equal(url.searchParams.get("access_type"), "offline");
  assert.equal(verifyState(url.searchParams.get("state")).uid, "42");
  assert.ok(isGmailConfigured());
});

test("only the web app's own addresses are accepted as the return address", () => {
  assert.equal(safeReturnOrigin("https://app.categorizr.com/anything?x=1"), "https://app.categorizr.com");
  assert.equal(safeReturnOrigin("https://categorizr-staging.vercel.app"), "https://categorizr-staging.vercel.app");
  assert.equal(safeReturnOrigin("https://staging.example.com"), "https://staging.example.com");
  assert.equal(safeReturnOrigin("http://localhost:5199"), "http://localhost:5199");
  assert.equal(safeReturnOrigin("https://evil.example.com"), null);
  assert.equal(safeReturnOrigin("https://categorizr.com.evil.com"), null);
  assert.equal(safeReturnOrigin("javascript:alert(1)"), null);
  assert.equal(safeReturnOrigin(""), null);
});

test("refresh tokens are encrypted and round-trip", () => {
  const stored = encryptToken("1//refresh-token-value");
  assert.doesNotMatch(stored, /refresh-token-value/);
  assert.equal(decryptToken(stored), "1//refresh-token-value");
  assert.notEqual(encryptToken("same"), encryptToken("same")); // fresh IV each time
  const tampered = stored.slice(0, -2) + (stored.endsWith("AA") ? "BB" : "AA");
  assert.throws(() => decryptToken(tampered));
});
