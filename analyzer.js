/**
 * analyzer.js — Groq AI message analyzer
 * Classifies each WhatsApp message and extracts structured data
 */

const axios = require("axios");

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

const SYSTEM_PROMPT = `אתה מנתח הודעות בקבוצת WhatsApp של יחידת חילוץ והצלה.
לכל הודעה — החזר JSON עם השדות הבאים:

{
  "type": "MISSING_PERSON_DETAIL" | "TASK" | "CONTACT" | "LOCATION" | "AI_SUGGESTION" | "OTHER",
  "data": { ... תלוי בסוג ... },
  "confidence": 0.0-1.0
}

לפי סוג:

MISSING_PERSON_DETAIL — פרטים על הנעדר:
  data: { field: "שם/גיל/תיאור/ביגוד/מצב רפואי/...", value: "הערך" }

TASK — משימה לביצוע:
  data: { description: "תיאור המשימה", assignee: "שם מי שקיבל/null", status: "pending/done" }

CONTACT — איש קשר:
  data: { name: "שם", phone: "טלפון/null", relation: "קשר לנעדר", interviewed: false }

LOCATION — מיקום רלוונטי:
  data: { description: "תיאור המיקום", type: "last_seen/search_area/checkpoint" }

OTHER — לא רלוונטי:
  data: {}

החזר JSON בלבד. confidence נמוך מ-0.4 → סוג OTHER.`;

async function analyzeMessage(text, senderName) {
  try {
    const response = await axios.post(
      GROQ_URL,
      {
        model: "llama-3.1-8b-instant",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: `שולח: ${senderName}\nהודעה: ${text}` },
        ],
        temperature: 0,
        response_format: { type: "json_object" },
      },
      {
        headers: {
          Authorization: `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        timeout: 15000,
      }
    );

    const raw = response.data.choices[0].message.content;
    const parsed = JSON.parse(raw);

    if (!parsed.type || parsed.type === "OTHER" || (parsed.confidence || 1) < 0.4) {
      return null;
    }

    return parsed;
  } catch (err) {
    console.error("שגיאת Groq:", err.message);
    return null;
  }
}

// ── AI suggestions: proactive task recommendations ──────────────────────────
async function generateSuggestions(state) {
  try {
    const summary = JSON.stringify(state, null, 2).substring(0, 3000);
    const response = await axios.post(
      GROQ_URL,
      {
        model: "llama-3.1-8b-instant",
        messages: [
          {
            role: "system",
            content: `אתה קצין מבצעים מנוסה בחיפוש והצלה. בהתבסס על מצב האירוע — הצע 3-5 משימות שטרם בוצעו ועשויות לסייע. החזר JSON: { "suggestions": ["משימה 1", "משימה 2", ...] }`,
          },
          { role: "user", content: `מצב האירוע:\n${summary}` },
        ],
        temperature: 0.3,
        response_format: { type: "json_object" },
      },
      {
        headers: {
          Authorization: `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        timeout: 15000,
      }
    );

    const raw = response.data.choices[0].message.content;
    return JSON.parse(raw).suggestions || [];
  } catch (err) {
    console.error("שגיאת suggestions:", err.message);
    return [];
  }
}

// ── Location analysis ────────────────────────────────────────────────────────
async function analyzeLocation(state) {
  try {
    const summary = JSON.stringify(state, null, 2).substring(0, 3000);
    const response = await axios.post(
      GROQ_URL,
      {
        model: "llama-3.1-8b-instant",
        messages: [
          {
            role: "system",
            content: `אתה מומחה חיפוש והצלה. בהתבסס על הנתונים — נתח היכן הנעדר עשוי להימצא. שקול: מיקום אחרון, שעה, פרופיל הנעדר, ניסיון שטח. החזר JSON: { "analysis": "ניתוח טקסטואלי", "priority_areas": ["אזור 1", "אזור 2"], "radius_km": X }`,
          },
          { role: "user", content: `נתוני האירוע:\n${summary}` },
        ],
        temperature: 0.3,
        response_format: { type: "json_object" },
      },
      {
        headers: {
          Authorization: `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        timeout: 15000,
      }
    );

    const raw = response.data.choices[0].message.content;
    return JSON.parse(raw);
  } catch (err) {
    console.error("שגיאת location analysis:", err.message);
    return null;
  }
}

module.exports = { analyzeMessage, generateSuggestions, analyzeLocation };
