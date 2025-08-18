const BASE = process.env.REACT_APP_API_BASE || "http://127.0.0.1:8000";

const safeJson = async (res) => {
  if (!res.ok) throw new Error(await res.text());
  return res.json();
};

const Fallback = {
  databases: [
    { name: "orders-db", host: "127.0.0.1", port: 3306 },
    { name: "billing-db", host: "127.0.0.1", port: 3307 },
  ],
  health(db){
    return {
      db, status: "online", threads_connected: 12, uptime_seconds: 343553,
      version: "8.0.36", last_checked: new Date().toISOString()
    };
  },
  queries(db){
    return [
      { Id: 101, User: "app", Db: db, Time: 12, State:"executing", Info:"SELECT * FROM users WHERE id=123", type:"read" },
      { Id: 102, User: "app", Db: db, Time: 34, State:"updating", Info:"UPDATE orders SET status='SHIPPED' WHERE id=234", type:"write" },
    ];
  }
};

export const API = {
  async listDatabases(){
    try { return await fetch(`${BASE}/databases`).then(safeJson); }
    catch { return Fallback.databases; }
  },
  async health(db){
    try { return await fetch(`${BASE}/databases/${db}/health`).then(safeJson); }
    catch { return Fallback.health(db); }
  },
  async queries(db){
    try { return await fetch(`${BASE}/databases/${db}/queries`).then(safeJson); }
    catch { return Fallback.queries(db); }
  },
  async kill(db, pid, token){
    const opt = { method:"DELETE", headers:{ ...(token?{Authorization:`Bearer ${token}`}:{}) } };
    try { return await fetch(`${BASE}/databases/${db}/queries/${pid}`, opt).then(safeJson); }
    catch { return { ok:true, message:`(demo) killed ${pid} on ${db}` }; }
  },
  async chat(text){
    try {
      return await fetch(`${BASE}/chat`, {
        method:"POST", headers:{ "Content-Type":"application/json" },
        body: JSON.stringify({ text })
      }).then(safeJson);
    } catch {
      // super simple demo intents
      const m = text.toLowerCase();
      if (m.startsWith("show health")) return { action:"health", db:m.split(" ").pop() };
      if (m.startsWith("show queries")) return { action:"queries", db:m.split(" ").pop() };
      const k = m.match(/kill\s+(\d+)\s+on\s+([a-z0-9_\-]+)/);
      if (k) return { action:"kill", pid:Number(k[1]), db:k[2] };
      return { action:"unknown" };
    }
  }
};

const LS_KEY = "prism_logs_v1";
export const Logs = {
  all(){ try{ return JSON.parse(localStorage.getItem(LS_KEY)||"[]"); } catch{ return []; } },
  add(e){ const arr = [ { id:crypto.randomUUID(), ts:new Date().toISOString(), ...e }, ...Logs.all() ]; localStorage.setItem(LS_KEY, JSON.stringify(arr.slice(0,400))); return arr; },
  clear(){ localStorage.removeItem(LS_KEY); }
};
