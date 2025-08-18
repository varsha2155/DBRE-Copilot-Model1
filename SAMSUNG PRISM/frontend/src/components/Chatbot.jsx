// frontend/src/components/Chatbot.jsx
import React, { useEffect, useRef, useState } from "react";
import io from "socket.io-client";
import axios from "axios";

const API_BASE = "http://localhost:5000";

export default function Chatbot() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [role, setRole] = useState(localStorage.getItem("role") || "");
  const [processes, setProcesses] = useState([]);
  const [subscribedDb, setSubscribedDb] = useState(null);
  const socketRef = useRef(null);

  useEffect(() => {
    socketRef.current = io(API_BASE);
    socketRef.current.on("connect", () => console.log("socket connected"));
    socketRef.current.on("disconnect", () => console.log("socket disconnected"));

    // handle process updates for current DB
    socketRef.current.on("process-update:test", (rows) => {
      if (subscribedDb === "test") setProcesses(rows);
    });
    socketRef.current.on("killed:test", (info) => {
      // show a bot message about killed event
      setMessages(m => [...m, { sender: "bot", text: `Process ${info.id} was killed by ${info.by}.` }]);
      // refresh processes
      if (subscribedDb === "test") fetchProcesses("test");
    });

    return () => {
      socketRef.current.disconnect();
    };
  }, [subscribedDb]);

  // login (demo)
  async function handleLogin(username, password) {
    try {
      const r = await axios.post(`${API_BASE}/auth/login`, { username, password });
      localStorage.setItem("token", r.data.token);
      localStorage.setItem("role", r.data.role);
      setToken(r.data.token);
      setRole(r.data.role);
      setMessages(m => [...m, { sender: "bot", text: `Logged in as ${username} (${r.data.role})` }]);
    } catch (e) {
      console.error(e);
      setMessages(m => [...m, { sender: "bot", text: `Login failed: ${e.response?.data?.error || e.message}` }]);
    }
  }

  async function fetchProcesses(dbName) {
    try {
      if (!token) {
        setMessages(m => [...m, { sender: "bot", text: "Please login to fetch processes (demo users: viewer/dbapass, dba/dbapass, admin/adminpass)." }]);
        return;
      }
      const r = await axios.get(`${API_BASE}/api/processes?db=${dbName}`, { headers: { Authorization: `Bearer ${token}` } });
      setProcesses(r.data);
      setMessages(m => [...m, { sender: "bot", text: `Fetched ${r.data.length} processes for ${dbName}.` }]);
    } catch (e) {
      console.error(e);
      setMessages(m => [...m, { sender: "bot", text: `Failed to fetch processes: ${e.response?.data?.error || e.message}` }]);
    }
  }

  async function handleSend() {
    if (!input.trim()) return;
    const userMsg = input.trim();
    setMessages(m => [...m, { sender: "user", text: userMsg }]);
    setInput("");

    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const r = await axios.post(`${API_BASE}/api/query`, { message: userMsg }, { headers });
      const payload = r.data;
      // simple reply
      if (payload.reply) setMessages(m => [...m, { sender: "bot", text: payload.reply }]);

      // if it returns processes, display them and subscribe to real-time
      if (payload.action && payload.action.type === "SHOW_PROCESSES") {
        const db = payload.action.db;
        setSubscribedDb(db);
        socketRef.current.emit("subscribe", db);
        if (payload.processes) setProcesses(payload.processes);
      }

      // if it returns kill intent, push an interactive confirm message
      if (payload.action && payload.action.type === "KILL_INTENT") {
        const { db, id } = payload.action;
        setMessages(m => [...m, { sender: "bot", text: `Click Confirm to kill ${id} on ${db}`, confirm: { db, id } }]);
      }
    } catch (e) {
      console.error(e);
      setMessages(m => [...m, { sender: "bot", text: `Error: ${e.response?.data?.error || e.message}` }]);
    }
  }

  async function confirmKill(db, id) {
    // call /api/kill - need token and role
    if (!token) {
      setMessages(m => [...m, { sender: "bot", text: "You must login as dba/admin to kill." }]);
      return;
    }
    try {
      const r = await axios.post(`${API_BASE}/api/kill`, { db, id, reason: "confirmed via chat UI" }, { headers: { Authorization: `Bearer ${token}` } });
      if (r.data.success) {
        setMessages(m => [...m, { sender: "bot", text: `Killed process ${id} on ${db}` }]);
        // refresh
        fetchProcesses(db);
      } else {
        setMessages(m => [...m, { sender: "bot", text: `Kill returned: ${JSON.stringify(r.data)}` }]);
      }
    } catch (e) {
      console.error(e);
      setMessages(m => [...m, { sender: "bot", text: `Kill failed: ${e.response?.data?.error || e.message}` }]);
    }
  }

  // UI helpers
  function renderMessages() {
    return messages.map((m, i) => (
      <div key={i} style={{ margin: "8px 0" }}>
        <strong style={{ color: m.sender === "user" ? "#1a73e8" : "#222" }}>{m.sender === "user" ? "You" : "Bot"}:</strong>{" "}
        <span>{m.text}</span>
        {m.confirm && <button style={{ marginLeft: 12 }} onClick={() => confirmKill(m.confirm.db, m.confirm.id)}>Confirm Kill</button>}
      </div>
    ));
  }

  return (
    <div style={{ padding: 20, fontFamily: "Arial, sans-serif" }}>
      <h2>DBRE Copilot — Chat</h2>

      <div style={{ marginBottom: 12 }}>
        <strong>Login (demo):</strong>
        <button onClick={() => handleLogin("viewer", "viewerpass")} style={{ marginLeft: 8 }}>Login viewer</button>
        <button onClick={() => handleLogin("dba", "dbapass")} style={{ marginLeft: 8 }}>Login dba</button>
        <button onClick={() => handleLogin("admin", "adminpass")} style={{ marginLeft: 8 }}>Login admin</button>
        <span style={{ marginLeft: 12 }}>Token: {token ? "present" : "not logged in"} ({role || "-"})</span>
      </div>

      <div style={{ border: "1px solid #ddd", padding: 12, height: 240, overflow: "auto", background: "#fafafa" }}>
        {renderMessages()}
      </div>

      <div style={{ marginTop: 8 }}>
        <input value={input} onChange={e => setInput(e.target.value)} placeholder="Ask: 'list databases' or 'show queries for test' or 'kill 123 in test'" style={{ width: "70%", padding: 8 }} />
        <button onClick={handleSend} style={{ marginLeft: 8, padding: "8px 12px" }}>Send</button>
      </div>

      <hr style={{ margin: "16px 0" }} />

      <h3>Live Processes {subscribedDb ? `for ${subscribedDb}` : ""}</h3>
      <button onClick={() => { setSubscribedDb("test"); socketRef.current.emit("subscribe", "test"); fetchProcesses("test"); }}>Subscribe test</button>
      <table style={{ width: "100%", marginTop: 8, borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ border: "1px solid #ccc", padding: 6 }}>ID</th>
            <th style={{ border: "1px solid #ccc", padding: 6 }}>User</th>
            <th style={{ border: "1px solid #ccc", padding: 6 }}>DB</th>
            <th style={{ border: "1px solid #ccc", padding: 6 }}>Time</th>
            <th style={{ border: "1px solid #ccc", padding: 6 }}>Classification</th>
            <th style={{ border: "1px solid #ccc", padding: 6 }}>Action</th>
          </tr>
        </thead>
        <tbody>
          {processes.map(p => (
            <tr key={p.ID}>
              <td style={{ border: "1px solid #eee", padding: 6 }}>{p.ID}</td>
              <td style={{ border: "1px solid #eee", padding: 6 }}>{p.USER}</td>
              <td style={{ border: "1px solid #eee", padding: 6 }}>{p.DB}</td>
              <td style={{ border: "1px solid #eee", padding: 6 }}>{p.TIME}</td>
              <td style={{ border: "1px solid #eee", padding: 6 }}>{p.classification}</td>
              <td style={{ border: "1px solid #eee", padding: 6 }}>
                <button onClick={() => setMessages(m => [...m, { sender: "bot", text: `Prepare to kill ${p.ID} on ${p.DB}`, confirm: { db: p.DB || "test", id: p.ID } }])}>Kill</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
