// frontend/src/components/HeaderBar.jsx
import React from "react";
import "./HeaderBar.css";

export default function HeaderBar() {
  return (
    <header className="header-bar">
      <div className="logo">DBRE Copilot</div>
      <nav className="nav-links">
        <a href="/">Dashboard</a>
        <a href="/queries">Queries</a>
        <a href="/health">Health Status</a>
        <a href="/logs">Logs</a>
      </nav>
    </header>
  );
}
