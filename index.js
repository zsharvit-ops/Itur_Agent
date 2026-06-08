/**
 * Itur Agent — AI-powered WhatsApp group tracker for Search & Rescue
 * Reads group messages in real-time, extracts info via Groq AI, updates live dashboard
 */

require("dotenv").config();
const { Client, LocalAuth } = require("whatsapp-web.js");
const qrcode = require("qrcode-terminal");
const { analyzeMessage } = require("./analyzer");
const { startServer, broadcastUpdate } = require("./server");
const db = require("./db");

const TARGET_GROUP = process.env.TARGET_GROUP_NAME || "קבוצת האיתור";

// ── WhatsApp Client ─────────────────────────────────────────────────────────
const client = new Client({
  authStrategy: new LocalAuth(),
  puppeteer: {
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  },
});

client.on("qr", (qr) => {
  console.log("\n📱 סרוק את קוד ה-QR עם הטלפון:\n");
  qrcode.generate(qr, { small: true });
});

client.on("ready", () => {
  console.log("✅ מחובר ל-WhatsApp!");
  console.log(`👂 מאזין לקבוצה: "${TARGET_GROUP}"`);
  startServer();
});

client.on("disconnected", (reason) => {
  console.log("❌ התנתק:", reason);
});

// ── Message handler ─────────────────────────────────────────────────────────
client.on("message", async (msg) => {
  try {
    const chat = await msg.getChat();

    // Only process group messages from target group
    if (!chat.isGroup) return;
    if (!chat.name.includes(TARGET_GROUP) && TARGET_GROUP !== "*") return;

    const sender = msg.author || msg.from;
    const contact = await client.getContactById(sender);
    const senderName = contact.pushname || contact.name || sender.split("@")[0];
    const body = msg.body?.trim();

    if (!body || body.length < 3) return;

    console.log(`\n💬 [${senderName}]: ${body.substring(0, 80)}`);

    // Analyze with AI
    const result = await analyzeMessage(body, senderName);
    if (!result) return;

    // Save to DB and broadcast
    db.saveExtraction(senderName, body, result);
    const state = db.getFullState();
    broadcastUpdate(state);

    console.log(`   → [${result.type}] ${JSON.stringify(result.data).substring(0, 100)}`);
  } catch (err) {
    console.error("שגיאה בעיבוד הודעה:", err.message);
  }
});

client.initialize();
