import React from "react";
export default function Footer() {
  return (
    <footer style={{ padding: 12, textAlign: "center", color: "#666" }}>
      © {new Date().getFullYear()} Samsung PRISM – DBRE Copilot (demo UI)
    </footer>
  );
}
