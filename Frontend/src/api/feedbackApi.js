import {
  addToOutbox,
  isAcceptedResponse,
  readOutbox,
  readSubmittedFlag,
  removeFromOutbox,
} from "../utils/feedbackPrompt";

// Talks to the (new) feedback endpoint: POST /api/userfeedback/addFeedback
// See the API description in the project notes for the request and response.
const ENDPOINT = "/api/userfeedback/addFeedback";
const STATUS_ENDPOINT = "/api/userfeedback/getFeedbackStatus";

// One attempt to send. Resolves true only if the server accepted it.
async function postFeedback(payload) {
  const token = localStorage.getItem("token");
  if (!token) return false;
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accesstoken: token },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return false;
    const text = await res.text();
    if (!text) return true;
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return false; // not JSON (for example an HTML error page)
    }
    return isAcceptedResponse(data);
  } catch {
    return false;
  }
}

// Send the user's answer. If it cannot be sent now (no connection, or the endpoint is not
// there yet) it is kept on this device and sent the next time the home page opens, so the
// user is never told "failed" for something they cannot fix. Resolves { sent }.
export async function submitFeedback(payload) {
  const sent = await postFeedback(payload);
  if (!sent) addToOutbox(localStorage, payload);
  return { sent };
}

// Try again to send anything kept from earlier.
export async function flushFeedbackOutbox() {
  for (const payload of readOutbox(localStorage)) {
    if (await postFeedback(payload)) removeFromOutbox(localStorage, payload);
    else break; // still not working; stop and try next time
  }
}

// Has this user already given feedback (on any device)? Resolves true or false, or null when
// the server cannot say (end point missing, offline, an error reply): the caller then goes by
// what this browser remembers.
export async function getFeedbackSubmitted() {
  const token = localStorage.getItem("token");
  if (!token) return null;
  try {
    const res = await fetch(STATUS_ENDPOINT, { headers: { Accesstoken: token } });
    if (!res.ok) return null;
    const text = await res.text();
    if (!text) return null;
    const data = JSON.parse(text);
    if (!isAcceptedResponse(data)) return null; // an error body such as code 010
    return readSubmittedFlag(data);
  } catch {
    return null;
  }
}
