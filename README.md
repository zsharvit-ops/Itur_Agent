# Itur Agent 🔍

**AI-powered WhatsApp group tracker for Search & Rescue operations**

קורא הודעות מקבוצת WhatsApp בזמן אמת, מזהה פרטי נעדר, משימות ואנשי קשר, ומציג דשבורד חי לכל הצוות.

## תכונות
- 📱 קריאת הודעות WhatsApp בזמן אמת
- 🤖 ניתוח AI לכל הודעה (Groq llama-3.1-8b)
- 📋 ניהול משימות אוטומטי
- 👥 רשימת אנשי קשר עם מעקב תשאול
- 📍 מעקב מיקומים
- 💡 המלצות AI למשימות נוספות
- 🗺️ ניתוח AI לאיתור מיקום הנעדר
- 🌐 דשבורד חי (Socket.IO)

## התקנה

```bash
npm install
cp .env.example .env
# ערוך .env והוסף GROQ_API_KEY ושם הקבוצה
npm start
```

סרוק את QR עם WhatsApp → פתח http://localhost:3000
