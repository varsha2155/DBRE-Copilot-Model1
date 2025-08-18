import React from "react";

export default function Header({ token, setToken }) {
  return (
    <header style={styles.bar}>
      <div style={styles.title}>DBRE Copilot for MySQL</div>
      <div style={styles.right}>
        <input
          type="password"
          placeholder="Admin token for kill ops"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          style={styles.input}
        />
      </div>
    </header>
  );
}

const styles = {
  bar: {
    display: "flex",
    justifyContent: "space-between",
    padding: "12px 16px",
    borderBottom: "1px solid #eee",
    position: "sticky",
    top: 0,
    background: "#fff",
    zIndex: 2,
  },
  title: { fontWeight: 700, fontSize: 18 },
  right: { display: "flex", gap: 8, alignItems: "center" },
  input: {
    padding: "8px 10px",
    border: "1px solid #ddd",
    borderRadius: 8,
    width: 240,
  },
};
