// backend/server.js
import express from "express";
import cors from "cors";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import mysql from "mysql2";
import jwt from "jsonwebtoken";
import http from "http";
import { Server as IOServer } from "socket.io";
import rateLimit from "express-rate-limit";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const io = new IOServer(server, { cors: { origin: "*" } });

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || "change_this_secret_for_prod";

app.use(cors());
app.use(express.json());

// simple rate limiter
app.use(
  rateLimit({
    windowMs: 10000,
    max: 50,
    message: { error: "Too many requests, slow down" },
  })
);

// ---------- helpers ----------
async function readDbConfigs() {
  const cfgPath = path.join(__dirname, "db-config.json");
  const raw = await fs.readFile(cfgPath, "utf8");
  return JSON.parse(raw);
}

function createConnectionFor(cfg) {
  return mysql.createConnection({
    host: cfg.host,
    user: cfg.user,
    password: cfg.password,
    database: cfg.database,
    port: cfg.port || 3306,
    connectTimeout: 5000,
  });
}

async function writeAudit({ actor = "unknown", action, target_db = null, target_id = null, details = null, success = 0, ip = null }) {
  try {
    const cfgs = await readDbConfigs();
    if (!cfgs.test) return; // audit goes into the local `test` DB
    const conn = createConnectionFor(cfgs.test);
    const sql = `INSERT INTO audit_logs (actor, action, target_db, target_id, details, success, ip_address) VALUES (?, ?, ?, ?, ?, ?, ?)`;
    conn.query(sql, [actor, action, target_db, target_id, details ? JSON.stringify(details) : null, success, ip], (err) => {
      conn.end();
      if (err) console.error("Audit write failed:", err);
    });
  } catch (e) {
    console.error("Audit writer error:", e);
  }
}

// JWT auth middleware
function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
  const token = auth.split(" ")[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    return next();
  } catch (e) {
    return res.status(401).json({ error: "Invalid token" });
  }
}

function requireKillRole(req, res, next) {
  if (!req.user || !req.user.role) return res.status(403).json({ error: "Forbidden" });
  const allowed = ["dba", "admin"];
  if (!allowed.includes(req.user.role)) return res.status(403).json({ error: "Insufficient privileges" });
  next();
}

// classify queries helper
function classifyQuery(info, command) {
  const txt = info ? String(info).trim() : "";
  if (/^\s*select\s+/i.test(txt)) return "READ";
  if (/^\s*(insert|update|delete|replace|truncate|alter|create|drop)\s+/i.test(txt)) return "WRITE";
  if (command && /Sleep/i.test(command)) return "IDLE";
  return "OTHER";
}

// fetch processes for a db (returns Promise)
function fetchProcessesForDb(cfg, caller = "unknown") {
  return new Promise((resolve, reject) => {
    const conn = createConnectionFor(cfg);
    const sql = `SELECT ID, USER, HOST, DB, COMMAND, TIME, STATE, INFO FROM INFORMATION_SCHEMA.PROCESSLIST WHERE INFO IS NOT NULL OR COMMAND <> 'Sleep'`;
    conn.query(sql, (err, rows) => {
      conn.end();
      if (err) return reject(err);
      const classified = rows.map(r => ({ ...r, classification: classifyQuery(r.INFO, r.COMMAND) }));
      resolve(classified);
    });
  });
}

// kill process helper
function killProcessOnDb(cfg, id) {
  return new Promise((resolve, reject) => {
    const conn = createConnectionFor(cfg);
    conn.query(`SELECT * FROM INFORMATION_SCHEMA.PROCESSLIST WHERE ID = ?`, [id], (err, rows) => {
      if (err) {
        conn.end();
        return reject(err);
      }
      if (!rows || rows.length === 0) {
        conn.end();
        return reject(new Error("Process not found"));
      }
      // perform kill
      conn.query(`KILL ${id}`, (killErr) => {
        conn.end();
        if (killErr) return reject(killErr);
        resolve(true);
      });
    });
  });
}

// ---------- APIs ----------

// GET /api/databases  -> list configured DBs + quick health
app.get("/api/databases", async (req, res) => {
  try {
    const cfgs = await readDbConfigs();
    const out = [];
    await Promise.all(Object.keys(cfgs).map(async (name) => {
      const cfg = cfgs[name];
      const conn = createConnectionFor(cfg);
      const row = { name, ok: false, version: null };
      await new Promise(resolve => {
        conn.query("SELECT VERSION() AS v", (err, rows) => {
          if (!err && rows && rows[0]) {
            row.ok = true;
            row.version = rows[0].v;
          }
          conn.end();
          resolve();
        });
      });
      out.push(row);
    }));
    res.json(out);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to list databases" });
  }
});

// GET /api/processes?db=<name>  (requires auth)
app.get("/api/processes", authMiddleware, async (req, res) => {
  const dbName = req.query.db;
  if (!dbName) return res.status(400).json({ error: "db param required" });
  try {
    const cfgs = await readDbConfigs();
    const cfg = cfgs[dbName];
    if (!cfg) return res.status(404).json({ error: "Unknown db" });
    const rows = await fetchProcessesForDb(cfg, req.user?.username || "unknown");
    await writeAudit({ actor: req.user?.username || "unknown", action: "FETCH_PROCESSES", target_db: dbName, details: { count: rows.length }, success: 1, ip: req.ip });
    io.emit(`process-update:${dbName}`, rows);
    res.json(rows);
  } catch (e) {
    console.error("Process fetch error:", e);
    await writeAudit({ actor: req.user?.username || "unknown", action: "FETCH_PROCESSES", target_db: dbName, details: { error: e.message }, success: 0, ip: req.ip });
    res.status(500).json({ error: "Failed to fetch processes" });
  }
});

// POST /api/kill  (requires auth + role)
app.post("/api/kill", authMiddleware, requireKillRole, async (req, res) => {
  const { db: dbName, id, reason } = req.body;
  if (!dbName || !id) return res.status(400).json({ error: "db and id required" });

  try {
    const cfgs = await readDbConfigs();
    const cfg = cfgs[dbName];
    if (!cfg) return res.status(404).json({ error: "Unknown db" });

    // check process details first
    const conn = createConnectionFor(cfg);
    conn.query(`SELECT * FROM INFORMATION_SCHEMA.PROCESSLIST WHERE ID = ?`, [id], async (err, rows) => {
      if (err) {
        conn.end();
        await writeAudit({ actor: req.user.username, action: "KILL_ATTEMPT", target_db: dbName, target_id: id, details: { error: err.message }, success: 0, ip: req.ip });
        return res.status(500).json({ error: "Failed to fetch process" });
      }
      if (!rows || rows.length === 0) {
        conn.end();
        await writeAudit({ actor: req.user.username, action: "KILL_ATTEMPT", target_db: dbName, target_id: id, details: { msg: "Not found" }, success: 0, ip: req.ip });
        return res.status(404).json({ error: "Process not found" });
      }
      const proc = rows[0];
      if (proc.TIME < 5 && req.user.role !== "admin") {
        conn.end();
        return res.status(403).json({ error: "Refusing to kill short-lived process. Admin override required." });
      }

      // do the kill
      conn.query(`KILL ${id}`, async (killErr) => {
        conn.end();
        if (killErr) {
          console.error("Kill error:", killErr);
          await writeAudit({ actor: req.user.username, action: "KILL", target_db: dbName, target_id: id, details: { error: killErr.message, reason }, success: 0, ip: req.ip });
          return res.status(500).json({ error: "Failed to kill process" });
        }
        await writeAudit({ actor: req.user.username, action: "KILL", target_db: dbName, target_id: id, details: { reason }, success: 1, ip: req.ip });
        io.emit(`killed:${dbName}`, { id, by: req.user.username, reason });
        return res.json({ success: true, id });
      });
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Internal error" });
  }
});

// Simple login (demo)
app.post("/auth/login", async (req, res) => {
  const { username, password } = req.body;
  const users = {
    viewer: { password: "viewerpass", role: "viewer" },
    dba: { password: "dbapass", role: "dba" },
    admin: { password: "adminpass", role: "admin" }
  };
  if (!users[username] || users[username].password !== password) {
    await writeAudit({ actor: username || "unknown", action: "AUTH_FAIL", success: 0, ip: req.ip });
    return res.status(401).json({ error: "Invalid credentials" });
  }
  const token = jwt.sign({ username, role: users[username].role }, JWT_SECRET, { expiresIn: "8h" });
  await writeAudit({ actor: username, action: "AUTH_SUCCESS", success: 1, ip: req.ip });
  res.json({ token, role: users[username].role });
});

// ---------- Conversational endpoint (/api/query) ----------
// parse natural language command -> structured intent
function parseCommand(text) {
  const t = String(text || "").trim();
  const low = t.toLowerCase();

  if (/^(help|\?)$/.test(low) || /what can you do/.test(low)) return { intent: "HELP" };

  if (/list databases|show databases|list dbs/.test(low)) return { intent: "LIST_DBS" };

  let m = low.match(/show (?:queries|processes|connections) (?:for|on)?\s*([a-zA-Z0-9_\-]+)?/);
  if (m) {
    return { intent: "SHOW_PROCESSES", db: m[1] || null };
  }

  m = low.match(/kill (?:query|process)?\s*(\d+)(?: (?:in|on) ([a-zA-Z0-9_\-]+))?/);
  if (m) {
    return { intent: "KILL", id: Number(m[1]), db: m[2] || null };
  }

  m = low.match(/confirm kill (?:query|process)?\s*(\d+)(?: (?:in|on) ([a-zA-Z0-9_\-]+))?/);
  if (m) {
    return { intent: "CONFIRM_KILL", id: Number(m[1]), db: m[2] || null };
  }

  return { intent: "UNKNOWN" };
}

// POST /api/query  - accepts { message }
app.post("/api/query", async (req, res) => {
  const { message } = req.body;
  if (!message) return res.status(400).json({ error: "message required" });

  const intent = parseCommand(message);

  // HELP
  if (intent.intent === "HELP") {
    return res.json({
      reply: "I can: list databases, show queries/processes for a DB, and prepare/confirm kills. Examples: 'list databases', 'show queries for test', 'kill 123 in test'.",
    });
  }

  // LIST_DBS (public)
  if (intent.intent === "LIST_DBS") {
    try {
      const cfgs = await readDbConfigs();
      const out = [];
      await Promise.all(Object.keys(cfgs).map(async (name) => {
        const cfg = cfgs[name];
        const conn = createConnectionFor(cfg);
        const row = { name, ok: false, version: null };
        await new Promise(resolve => {
          conn.query("SELECT VERSION() AS v", (err, rows) => {
            if (!err && rows && rows[0]) {
              row.ok = true;
              row.version = rows[0].v;
            }
            conn.end();
            resolve();
          });
        });
        out.push(row);
      }));
      return res.json({ reply: `I can monitor ${out.length} DB(s).`, databases: out });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Failed to list DBs" });
    }
  }

  // For SHOW_PROCESSES and KILL intents we require authentication headers
  const authHeader = req.headers.authorization;
  let user = null;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    try {
      user = jwt.verify(authHeader.split(" ")[1], JWT_SECRET);
    } catch (e) {
      // invalid token; user stays null
    }
  }

  if (intent.intent === "SHOW_PROCESSES") {
    const dbName = intent.db || "test";
    if (!user) return res.json({ reply: "Please login first to view processes. Use /auth/login (demo users: viewer/dbapass, dba/dbapass, admin/adminpass)." });

    try {
      const cfgs = await readDbConfigs();
      const cfg = cfgs[dbName];
      if (!cfg) return res.json({ reply: `Unknown DB ${dbName}` });

      const rows = await fetchProcessesForDb(cfg, user.username);
      await writeAudit({ actor: user.username, action: "FETCH_PROCESSES_via_query", target_db: dbName, details: { count: rows.length }, success: 1, ip: req.ip });
      // return a short summary plus the rows
      const readCount = rows.filter(r => r.classification === "READ").length;
      const writeCount = rows.filter(r => r.classification === "WRITE").length;
      const idleCount = rows.filter(r => r.classification === "IDLE").length;
      return res.json({
        reply: `Found ${rows.length} active processes on ${dbName} — Reads:${readCount} Writes:${writeCount} Idle:${idleCount}.`,
        action: { type: "SHOW_PROCESSES", db: dbName },
        processes: rows
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: "Failed to fetch processes" });
    }
  }

  if (intent.intent === "KILL") {
    const dbName = intent.db || "test";
    if (!user) return res.json({ reply: "Please login first to request a kill. Use /auth/login." });

    // do a safety-first reply (do NOT kill yet)
    return res.json({
      reply: `I can kill process ${intent.id} on ${dbName}. This is destructive. Please confirm by typing: "confirm kill ${intent.id} in ${dbName}" or press Confirm in UI.`,
      action: { type: "KILL_INTENT", db: dbName, id: intent.id }
    });
  }

  if (intent.intent === "CONFIRM_KILL") {
    const dbName = intent.db || "test";
    if (!user) return res.json({ reply: "Please login first to kill." });

    // enforce role
    if (!["dba", "admin"].includes(user.role)) return res.status(403).json({ reply: "Insufficient privileges to perform kill." });

    try {
      const cfgs = await readDbConfigs();
      const cfg = cfgs[dbName];
      if (!cfg) return res.json({ reply: `Unknown DB ${dbName}` });

      // check process time and then kill
      // reuse helper killProcessOnDb
      const cfgConn = createConnectionFor(cfg);
      cfgConn.query(`SELECT * FROM INFORMATION_SCHEMA.PROCESSLIST WHERE ID = ?`, [intent.id], async (err, rows) => {
        if (err || !rows || rows.length === 0) {
          cfgConn.end();
          return res.json({ reply: `Process ${intent.id} not found on ${dbName}.` });
        }
        const proc = rows[0];
        if (proc.TIME < 5 && user.role !== "admin") {
          cfgConn.end();
          return res.json({ reply: "Refusing to kill short-lived process. Admin override required." });
        }
        cfgConn.query(`KILL ${intent.id}`, async (killErr) => {
          cfgConn.end();
          if (killErr) {
            await writeAudit({ actor: user.username, action: "KILL_via_query", target_db: dbName, target_id: intent.id, details: { error: killErr.message }, success: 0, ip: req.ip });
            return res.json({ reply: `Failed to kill ${intent.id}: ${killErr.message}` });
          }
          await writeAudit({ actor: user.username, action: "KILL_via_query", target_db: dbName, target_id: intent.id, details: null, success: 1, ip: req.ip });
          io.emit(`killed:${dbName}`, { id: intent.id, by: user.username, reason: "Confirmed via chat" });
          return res.json({ reply: `Successfully killed process ${intent.id} on ${dbName}.` });
        });
      });
      return;
    } catch (e) {
      console.error(e);
      return res.status(500).json({ reply: "Internal error while killing." });
    }
  }

  // fallback
  return res.json({ reply: "Sorry, I didn't understand that. Try: 'list databases', 'show queries for test', or 'kill 123 in test'." });
});

// Serve frontend statics (if present)
app.use(express.static(path.join(__dirname, "../frontend")));

// Socket.IO connections
io.on("connection", (socket) => {
  console.log("socket connected", socket.id);
  socket.on("subscribe", (dbName) => {
    socket.join(`room:${dbName}`);
    console.log("socket join", socket.id, "room:", dbName);
  });
  socket.on("disconnect", () => {
    console.log("socket disconnected", socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`🔥 Server running on http://localhost:${PORT}`);
});
