const app = require("./app");

const PORT = process.env.PORT || 8023;
const HOST = process.env.HOST || undefined;

app.listen(PORT, HOST, () => {
  const display = HOST || "localhost";
  console.log(`[Interval Taskify Service] Listening on http://${display}:${PORT}`);
});
