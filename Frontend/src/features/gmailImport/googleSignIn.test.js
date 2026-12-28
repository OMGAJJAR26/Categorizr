import test from "node:test";
import assert from "node:assert/strict";
import { GoogleSignInError, codeFromGoogleResponse, isQuietGoogleError, kindFromPopupError } from "./googleSignIn.js";

const kindOf = (fn) => {
  try {
    fn();
  } catch (e) {
    return e instanceof GoogleSignInError ? e.kind : "other";
  }
  return "no error";
};

test("a good reply gives the code", () => {
  assert.equal(codeFromGoogleResponse({ code: "4/abc", scope: "x" }), "4/abc");
});

test("the user saying no gives 'denied'", () => {
  assert.equal(kindOf(() => codeFromGoogleResponse({ error: "access_denied" })), "denied");
});

test("closing the window gives 'closed', which is not treated as a failure", () => {
  assert.equal(kindOf(() => codeFromGoogleResponse({ error: "popup_closed_by_user" })), "closed");
  assert.equal(isQuietGoogleError(new GoogleSignInError("closed")), true);
  assert.equal(isQuietGoogleError(new GoogleSignInError("denied")), false);
});

test("a reply without a code, or with another error, gives 'failed'", () => {
  assert.equal(kindOf(() => codeFromGoogleResponse({})), "failed");
  assert.equal(kindOf(() => codeFromGoogleResponse(undefined)), "failed");
  assert.equal(kindOf(() => codeFromGoogleResponse({ error: "server_error" })), "failed");
});

test("a code without the Gmail permission gives 'scope'", () => {
  assert.equal(kindOf(() => codeFromGoogleResponse({ code: "4/abc" }, () => false)), "scope");
});

test("popup errors from Google map to closed, blocked or failed", () => {
  assert.equal(kindFromPopupError({ type: "popup_closed" }), "closed");
  assert.equal(kindFromPopupError({ type: "popup_failed_to_open" }), "blocked");
  assert.equal(kindFromPopupError({ type: "unknown" }), "failed");
  assert.equal(kindFromPopupError(undefined), "failed");
});

test("every kind has a plain message", () => {
  for (const kind of ["closed", "blocked", "denied", "scope", "failed"]) {
    assert.ok(new GoogleSignInError(kind).message.length > 20);
  }
});
