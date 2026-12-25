import test from "node:test";
import assert from "node:assert/strict";
import {
  checkNewEmails,
  connectGmailWithCode,
  disconnectGmail,
  getGmailConnectionStatus,
  getGmailSyncHistory,
  getScanStatus,
  startScan,
} from "./gmailSyncApi.js";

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

const capture = async (reply, run) => {
  const original = globalThis.fetch;
  let seen;
  globalThis.localStorage = { getItem: () => "token" };
  globalThis.fetch = async (url, init) => {
    seen = { url, init };
    return { ok: true, status: 200, text: async () => JSON.stringify(reply) };
  };
  try {
    return { result: await run(), seen };
  } finally {
    globalThis.fetch = original;
  }
};

test("starting a scan POSTs only the Gmail address", async () => {
  const { result, seen } = await capture({ scan_id: 12, status: "running", percent: 0 }, () => startScan("a@gmail.com"));
  assert.equal(result.scan_id, 12);
  assert.equal(seen.url, "/api/gmailsync/startScan");
  assert.equal(seen.init.method, "POST");
  assert.deepEqual(JSON.parse(seen.init.body), { gmail_email: "a@gmail.com" });
});

test("scan progress is read with a GET and the scan id", async () => {
  const { seen } = await capture({ has_scan: true, status: "running" }, () => getScanStatus({ scanId: 12 }));
  assert.equal(seen.url, "/api/gmailsync/getScanStatus?scan_id=12");
  assert.equal(seen.init.method, "GET");
});

test("the latest scan of one account is read by its Gmail address", async () => {
  const { seen } = await capture({ has_scan: false }, () => getScanStatus({ gmailEmail: "a@gmail.com" }));
  assert.equal(seen.url, "/api/gmailsync/getScanStatus?gmail_email=a%40gmail.com");
});

test("a scan refused for now (429) keeps how long to wait", async () => {
  await assert.rejects(
    withFetch({ code: "429", message: "Please wait.", retry_after_seconds: 240 }, () => startScan("a@gmail.com")),
    (e) => e.code === "429" && e.retryAfterSeconds === 240
  );
});

test("disconnecting POSTs the Gmail address", async () => {
  const { result, seen } = await capture({ gmail_email: "a@gmail.com", gmail_status: 0, is_connected: false }, () =>
    disconnectGmail("a@gmail.com")
  );
  assert.equal(result.gmail_status, 0);
  assert.equal(seen.url, "/api/gmailsync/disconnectGmail");
  assert.equal(seen.init.method, "POST");
  assert.deepEqual(JSON.parse(seen.init.body), { gmail_email: "a@gmail.com" });
});
