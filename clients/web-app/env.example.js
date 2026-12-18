// Optional. Copy to env.js (gitignored) only when you need a non-default API
// origin or a bearer token.
//
// When the Express service serves this app (local npm start or the Docker
// image), omit env.js: the client defaults to same-origin `/api/v1`.
// Use env.js for split-origin hosting or file:// opens.
window.ENV = {
  // API_URL: "http://localhost:8023/api/v1",
  // API_TOKEN: "", // optional; sent as Authorization: Bearer <token>
};
