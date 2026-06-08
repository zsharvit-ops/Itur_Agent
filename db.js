/**
 * db.js — SQLite database for incident state
 */

const Database = require("better-sqlite3");
const path = require("path");

const db = new Database(path.join(__dirname, "incident.db"));

// ── Schema ───────────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS missing_person (
    id INTEGER PRIMARY KEY,
    field TEXT UNIQUE,
    value TEXT,
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    description TEXT,
    assignee TEXT,
    status TEXT DEFAULT 'pending',
    created_by TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    phone TEXT,
    relation TEXT,
    interviewed INTEGER DEFAULT 0,
    added_by TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS locations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    description TEXT,
    type TEXT,
    created_by TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS raw_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender TEXT,
    body TEXT,
    type TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

// ── Save extraction ──────────────────────────────────────────────────────────
function saveExtraction(sender, body, result) {
  // Always save raw message
  db.prepare(
    "INSERT INTO raw_messages (sender, body, type) VALUES (?, ?, ?)"
  ).run(sender, body, result.type);

  const d = result.data || {};

  switch (result.type) {
    case "MISSING_PERSON_DETAIL":
      if (d.field && d.value) {
        db.prepare(
          `INSERT INTO missing_person (field, value, updated_at)
           VALUES (?, ?, datetime('now'))
           ON CONFLICT(field) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at`
        ).run(d.field, d.value);
      }
      break;

    case "TASK":
      if (d.description) {
        // Check if similar task exists
        const existing = db.prepare(
          "SELECT id FROM tasks WHERE description LIKE ? AND status='pending'"
        ).get(`%${d.description.substring(0, 20)}%`);
        if (!existing) {
          db.prepare(
            "INSERT INTO tasks (description, assignee, status, created_by) VALUES (?, ?, ?, ?)"
          ).run(d.description, d.assignee || null, d.status || "pending", sender);
        } else if (d.assignee) {
          db.prepare(
            "UPDATE tasks SET assignee=?, updated_at=datetime('now') WHERE id=?"
          ).run(d.assignee, existing.id);
        }
      }
      break;

    case "CONTACT":
      if (d.name) {
        db.prepare(
          "INSERT INTO contacts (name, phone, relation, interviewed, added_by) VALUES (?, ?, ?, ?, ?)"
        ).run(d.name, d.phone || null, d.relation || null, d.interviewed ? 1 : 0, sender);
      }
      break;

    case "LOCATION":
      if (d.description) {
        db.prepare(
          "INSERT INTO locations (description, type, created_by) VALUES (?, ?, ?)"
        ).run(d.description, d.type || "other", sender);
      }
      break;
  }
}

// ── Get full state ────────────────────────────────────────────────────────────
function getFullState() {
  return {
    missing_person: db.prepare("SELECT field, value, updated_at FROM missing_person ORDER BY updated_at DESC").all(),
    tasks: db.prepare("SELECT * FROM tasks ORDER BY created_at DESC").all(),
    contacts: db.prepare("SELECT * FROM contacts ORDER BY created_at DESC").all(),
    locations: db.prepare("SELECT * FROM locations ORDER BY created_at DESC").all(),
    message_count: db.prepare("SELECT COUNT(*) as c FROM raw_messages").get().c,
    last_updated: new Date().toISOString(),
  };
}

// ── Manual updates ────────────────────────────────────────────────────────────
function updateTaskStatus(id, status) {
  db.prepare("UPDATE tasks SET status=?, updated_at=datetime('now') WHERE id=?").run(status, id);
}

function clearAll() {
  db.exec("DELETE FROM missing_person; DELETE FROM tasks; DELETE FROM contacts; DELETE FROM locations; DELETE FROM raw_messages;");
}

module.exports = { saveExtraction, getFullState, updateTaskStatus, clearAll };
