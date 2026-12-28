// Render-relay: простой HTTPS-посредник к Telegram Bot API.
// Домашний компьютер -> https://<relay>.onrender.com/<путь Bot API>
// Relay сам ходит в https://api.telegram.org и возвращает ответ.
// Защита: заголовок X-Relay-Key (секрет задаётся в переменной среды RELAY_KEY).
const http = require("http");

const KEY = process.env.RELAY_KEY || "";
const TG = "https://api.telegram.org";

http
  .createServer(async (req, res) => {
    try {
      if (!KEY || req.headers["x-relay-key"] !== KEY) {
        res.writeHead(403, { "content-type": "text/plain" });
        res.end("forbidden");
        return;
      }
      // путь вида /bot123:abc/getUpdates или /getMe — хост всегда Telegram
      const url = req.url || "/";
      if (!url.startsWith("/") || url.startsWith("//") || url.includes("..")) {
        res.writeHead(400, { "content-type": "text/plain" });
        res.end("bad path");
        return;
      }
      let body;
      if (req.method !== "GET" && req.method !== "HEAD") {
        body = await new Promise((resolve, reject) => {
          const chunks = [];
          req.on("data", (c) => chunks.push(c));
          req.on("end", () => resolve(Buffer.concat(chunks)));
          req.on("error", reject);
        });
      }
      const headers = {};
      const ct = req.headers["content-type"];
      if (ct) headers["content-type"] = ct;
      const r = await fetch(TG + url, { method: req.method, headers, body, redirect: "manual" });
      const buf = Buffer.from(await r.arrayBuffer());
      res.writeHead(r.status, {
        "content-type": r.headers.get("content-type") || "application/json",
      });
      res.end(buf);
    } catch (e) {
      res.writeHead(502, { "content-type": "text/plain" });
      res.end("relay error: " + (e && e.message ? e.message : e));
    }
  })
  .listen(process.env.PORT || 3000, () => console.log("telegram relay up"));
