// All calls from the frontend to the backend API go through this file.
async function request(path, { json, ...options } = {}) {
  if (json !== undefined) {
    options.method ??= "POST";
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(json);
  }
  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error("Cannot reach the server. Is the backend running?");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = typeof body?.detail === "string" ? body.detail : null;
    const offline = response.status >= 500 && !detail;
    throw new Error(detail ?? (offline ? "The server is not responding. Is the backend running?" : "The server could not complete this request."));
  }
  return body;
}

export const getHealth = () => request("/health");

export const listDocuments = () => request("/api/documents");
export const deleteDocument = (id) => request(`/api/documents/${id}`, { method: "DELETE" });
export const getOverview = (id) => request(`/api/documents/${id}/overview`);

// XMLHttpRequest is used here because fetch cannot report how much of a file was sent.
export function uploadDocument(file, onProgress) {
  return new Promise((resolve, reject) => {
    const body = new FormData();
    body.append("file", file);
    const call = new XMLHttpRequest();
    call.open("POST", "/api/documents");
    call.responseType = "json";
    call.upload.onprogress = (event) => event.lengthComputable && onProgress(Math.round((event.loaded / event.total) * 100));
    call.onerror = () => reject(new Error("Cannot reach the server. Is the backend running?"));
    call.onload = () => {
      if (call.status < 300) resolve(call.response);
      else reject(new Error(typeof call.response?.detail === "string" ? call.response.detail : "The server could not read this file."));
    };
    call.send(body);
  });
}

export function pageImageUrl(id, page, citation) {
  const query = citation ? `?${new URLSearchParams({ chunk: citation.chunk_id, lines: citation.lines })}` : "";
  return `/api/documents/${id}/pages/${page}${query}`;
}

export const listMessages = (id) => request(`/api/documents/${id}/messages`);
export const askQuestion = (id, question) => request(`/api/documents/${id}/messages`, { json: { question } });
export const clearMessages = (id) => request(`/api/documents/${id}/messages`, { method: "DELETE" });

// The natural voice of the teacher: sound with the time of every word and mouth shape.
export const getSpeech = (text) => request("/api/speech", { json: { text } });

// `follows` is the id of the explanation before, so that "Why is it important?" can be understood.
export const explain = (id, question, level, follows) => request(`/api/documents/${id}/explanations`, { json: { question, level, follows } });
export const sendTeachBack = (explanationId, text) => request(`/api/explanations/${explanationId}/teach-back`, { json: { text } });

export const getScores = (id) => request(`/api/documents/${id}/scores`);
export const startRound = (id, game) => request(`/api/documents/${id}/rounds`, { json: { game } });
// `option` is null when the player let all answers pass.
export const sendAnswer = (roundId, questionId, option) =>
  request(`/api/rounds/${roundId}/answers`, { json: { question_id: questionId, option } });
