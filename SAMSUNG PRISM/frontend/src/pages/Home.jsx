import React, { useEffect, useMemo, useState } from "react";
import { API, LogStore } from "../services/api";
import DatabaseList from "../components/DatabaseList";
import QueryTable from "../components/QueryTable";
import ActionLog from "../components/ActionLog";
import Chatbot from "../components/Chatbot";

export default function Home({ token }) {
  const [dbs, setDbs] = useState([]);
  const [selectedDb, setSelectedDb] = useState("");
  const [health, setHealth] = useState(null);
  const [queries, setQueries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState(LogStore.read());
  const [chatBusy, setChatBusy] = useState(false);

  // load db list
  useEffect(() => {
    API.listDatabases()
      .then((d) => {
        setDbs(d);
        if (!selectedDb && d.length) setSelectedDb(d[0].name);
      })
      .catch((e) => toast(`Failed to load databases: ${e.message}`));
    // eslint-disable-next-line
  }, []);

  // refresh health + queries when db changes
  useEffect(() => {
    if (!selectedDb) return;
    refresh();
    const iv = setInterval(refresh, 5000); // simple polling
    return () => clearInterval(iv);
    // eslint-disable-next-line
  }, [selectedDb]);

  const refresh = () => {
    setLoading(true);
    Promise.all([API.health(selectedDb), API.queries(selectedDb)])
      .then(([h, q]) => {
        setHealth(h);
        setQueries(Array.isArray(q) ? q : []);
      })
      .catch((e) => toast(`Refresh error: ${e.message}`))
      .finally(() => setLoading(false));
  };

  const kill = async (pid) => {
    if (!token) return toast("Enter admin token to enable kill.");
    const ok = window.confirm(`Kill query ${pid} on ${selectedDb}?`);
    if (!ok) return;
    try {
      const res = await API.kill(selectedDb, pid, token);
      toast(res.message || `Killed ${pid}`);
      const entry = LogStore.push({
        message: `KILL ${pid} on ${selectedDb}`,
        meta: { db: selectedDb, pid },
      });
      setLogs([entry, ...logs]);
      refresh();
    } catch (e) {
      toast(`Kill failed: ${e.message}`);
    }
  };

  const onCommand = async (text) => {
    setChatBusy(true);
    try {
      const parsed = await API.chat(text);
      // minimal intent handling client-side
      if (parsed.action === "health" && parsed.db) {
        setSelectedDb(parsed.db);
      } else if (parsed.action === "queries" && parsed.db) {
        setSelectedDb(parsed.db);
      } else if (parsed.action === "kill" && parsed.db && parsed.pid) {
        setSelectedDb(parsed.db);
        await kill(parsed.pid);
      } else {
        toast("Unknown command. Try: show health <db> | show queries <db> | kill <pid> on <db>");
      }
    } catch (e) {
      toast(`Chat error: ${e.message}`);
    } finally {
      setChatBusy(false);
    }
  };

  const statusChip = useMemo(() => {
    if (!health) return null;
    const up = health.status === "online";
    return (
      <span
        style={{
          background: up ? "#dcfce7" : "#fee2e2",
          color: up ? "#166534" : "#991b1b",
          padding: "2px 8px",
          borderRadius: 999,
          fontSize: 12,
          marginLeft: 8,
        }}
      >
        {up ? "ONLINE" : "OFFLINE"}
      </span>
    );
  }, [health]);

  return (
    <div style={layout}>
      <section style={leftCol}>
        <h3>Databases</h3>
        <DatabaseList
          items={dbs}
          selected={selectedDb}
          onSelect={setSelectedDb}
        />
        <div style={{ marginTop: 16 }}>
          <Chatbot onCommand={onCommand} busy={chatBusy} />
        </div>
      </section>
      <section style={rightCol}>
        <div style={panel}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <h3 style={{ margin: 0 }}>
              {selectedDb || "–"} {statusChip}
            </h3>
            <button onClick={refresh} disabled={loading} style={btnRefresh}>
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>
          <div style={{ fontSize: 12, color: "#666", marginTop: 4 }}>
            {health?.threads_connected
              ? `Threads connected: ${health.threads_connected}`
              : null}
          </div>
        </div>

        <div style={{ ...panel, marginTop: 12 }}>
          <div style={{ marginBottom: 8, fontWeight: 700 }}>Active Queries</div>
          <QueryTable
            rows={queries}
            onKill={kill}
            canKill={Boolean(token)}
          />
        </div>

        <div style={{ ...panel, marginTop: 12 }}>
          <ActionLog logs={logs} onClear={() => { LogStore.clear(); setLogs([]); }} />
        </div>
      </section>
    </div>
  );
}

const layout = {
  display: "grid",
  gridTemplateColumns: "320px 1fr",
  gap: 16,
  padding: 16,
};
const leftCol = { display: "flex", flexDirection: "column", gap: 12 };
const rightCol = {};
const panel = { background: "#fff", border: "1px solid #eee", borderRadius: 12, padding: 12 };
const btnRefresh = {
  padding: "8px 12px",
  borderRadius: 8,
  border: "1px solid #ddd",
  background: "#fff",
  cursor: "pointer",
};

function toast(msg) {
  console.info("[UI]", msg);
  // lightweight toast
  const el = document.createElement("div");
  el.textContent = msg;
  Object.assign(el.style, {
    position: "fixed",
    top: "12px",
    right: "12px",
    background: "#111827",
    color: "#fff",
    padding: "10px 12px",
    borderRadius: "8px",
    fontSize: "13px",
    zIndex: 9999,
    opacity: "0.95",
  });
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2200);
}
