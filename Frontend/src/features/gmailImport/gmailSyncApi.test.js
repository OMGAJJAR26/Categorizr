import test from "node:test";
import assert from "node:assert/strict";
import { checkNewEmails, connectGmailWithCode, getGmailConnectionStatus, getGmailSyncHistory } from "./gmailSyncApi.js";

const withFetch = async (reply, run) => {
  const original = globalThis.fetch;
  globalThis.localStorage = { getItem: () => "token" };
  globalThis.fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify(reply) });
  try {
    return await run();
  } finally {
    globalThis.fetch = original;
  }
};

test("a status reply is returned as it is", async () => {
  const reply = { is_connected: true, accounts: [] };
  assert.deepEqual(await withFetch(reply, () => getGmailConnectionStatus()), reply);
});

test("an error body with HTTP 200 becomes an error", async () => {
  await assert.rejects(
    withFetch({ code: "011", message: "bad" }, () => getGmailConnectionStatus()),
    (e) => e.code === "011" && e.message === "bad"
  );
});

test("an expired session (010) is reported as such", async () => {
  await assert.rejects(
    withFetch({ code: "010", message: "Session Token Invalid" }, () => getGmailConnectionStatus()),
    (e) => e.code === "010"
  );
});

test("connecting sends only the Google code, as a POST with the access token", async () => {
  const original = globalThis.fetch;
  let seen;
  globalThis.localStorage = { getItem: () => "token" };
  globalThis.fetch = async (url, init) => {
    seen = { url, init };
    return { ok: true, status: 200, text: async () => JSON.stringify({ gmail_email: "a@gmail.com", gmail_status: 1 }) };
  };
  try {
    const result = await connectGmailWithCode("4/abc");
    assert.equal(result.gmail_email, "a@gmail.com");
    assert.equal(seen.url, "/api/gmailsync/connectGmailWithCode");
    assert.equal(seen.init.method, "POST");
    assert.equal(seen.init.headers.Accesstoken, "token");
    assert.deepEqual(JSON.parse(seen.init.body), { code: "4/abc" });
  } finally {
    globalThis.fetch = original;
  }
});

test("a rejected code (011) becomes an error with the server's message", async () => {
  await assert.rejects(
    withFetch({ code: "011", message: "The code was already used" }, () => connectGmailWithCode("4/old")),
    (e) => e.code === "011" && e.message === "The code was already used"
  );
});

test("sync history asks for one Gmail address with a GET", async () => {
  const original = globalThis.fetch;
  let seen;
  globalThis.localStorage = { getItem: () => "token" };
  globalThis.fetch = async (url, init) => {
    seen = { url, init };
    return { ok: true, status: 200, text: async () => JSON.stringify({ gmail_email: "a@gmail.com", is_first_sync: false }) };
  };
  try {
    await getGmailSyncHistory("a@gmail.com");
    assert.match(seen.url, /^\/api\/gmailsync\/getGmailSyncHistory\?gmail_email=a%40gmail\.com$/);
    assert.notEqual(seen.init.method, "POST");
  } finally {
    globalThis.fetch = original;
  }
});

test("check sync status posts only the Gmail address", async () => {
  const original = globalThis.fetch;
  let seen;
  globalThis.localStorage = { getItem: () => "token" };
  globalThis.fetch = async (url, init) => {
    seen = { url, init };
    return { ok: true, status: 200, text: async () => JSON.stringify({ gmail_email: "a@gmail.com", is_active: true }) };
  };
  try {
    const result = await checkNewEmails("a@gmail.com");
    assert.equal(result.is_active, true);
    assert.equal(seen.url, "/api/gmailsync/checkNewEmails");
    assert.equal(seen.init.method, "POST");
    assert.deepEqual(JSON.parse(seen.init.body), { gmail_email: "a@gmail.com" });
  } finally {
    globalThis.fetch = original;
  }
});

test("a missing Gmail address (011) becomes an error", async () => {
  await assert.rejects(
    withFetch({ code: "011", message: "gmail_email is invalid" }, () => checkNewEmails("")),
    (e) => e.code === "011"
  );
});
