/**
 * server.js — Express + Socket.IO live dashboard server
 */

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const path = require("path");
const db = require("./db");
const { generateSuggestions, analyzeLocation } = require("./analyzer");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;

// ── REST API ─────────────────────────────────────────────────────────────────
app.get("/api/state", (req, res) => {
  res.json(db.getFullState());
});

app.patch("/api/task/:id", (req, res) => {
  const { status } = req.body;
  db.updateTaskStatus(req.params.id, status);
  broadcastUpdate(db.getFullState());
  res.json({ ok: true });
});

app.post("/api/suggestions", async (req, res) => {
  const state = db.getFullState();
  const suggestions = await generateSuggestions(state);
  res.json({ suggestions });
});

app.post("/api/location-analysis", async (req, res) => {
  const state = db.getFullState();
  const analysis = await analyzeLocation(state);
  res.json(analysis || {});
});

app.post("/api/clear", (req, res) => {
  db.clearAll();
  broadcastUpdate(db.getFullState());
  res.json({ ok: true });
});

// ── Socket.IO ────────────────────────────────────────────────────────────────
io.on("connection", (socket) => {
  console.log("📊 לקוח חדש התחבר ל-dashboard");
  socket.emit("update", db.getFullState());
});

function broadcastUpdate(state) {
  io.emit("update", state);
}

function startServer() {
  server.listen(PORT, () => {
    console.log(`\n🌐 Dashboard זמין בכתובת: http://localhost:${PORT}`);
  });
}

module.exports = { startServer, broadcastUpdate };
