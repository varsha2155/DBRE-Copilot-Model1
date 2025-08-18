import React from "react";

export default function DatabaseList({ items, selected, onSelect }) {
  return (
    <div style={wrap}>
      {items.map((db) => (
        <button
          key={db.name}
          onClick={() => onSelect(db.name)}
          style={{
            ...card,
            border:
              selected === db.name ? "2px solid #2563eb" : "1px solid #e5e7eb",
          }}
        >
          <div style={{ fontWeight: 700 }}>{db.name}</div>
          <div style={{ fontSize: 12, color: "#666" }}>
            {db.host}:{db.port}
          </div>
        </button>
      ))}
      {items.length === 0 && <div style={{ color: "#666" }}>No databases.</div>}
    </div>
  );
}

const wrap = { display: "grid", gap: 12, gridTemplateColumns: "repeat(2, 1fr)" };
const card = {
  padding: 12,
  textAlign: "left",
  background: "#fff",
  borderRadius: 12,
};
