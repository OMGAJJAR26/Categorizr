import test from "node:test";
import assert from "node:assert/strict";
import { getGmailConnectionStatus } from "./gmailSyncApi.js";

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
