import React from "react";
import { NavLink } from "react-router-dom";

export default function Sidebar({ dbs=[], selected, onSelect }) {
  return (
    <div>
      <div style={{fontSize:12, letterSpacing:1, color:"var(--muted)", marginBottom:8}}>DBRE COPILOT</div>
      <div style={{fontWeight:800, fontSize:22, marginBottom:18}}>MySQL Console</div>

      <div style={{marginBottom:16, display:"grid", gap:8}}>
        <NavLink to="/" end className="btn">Dashboard</NavLink>
        <NavLink to="/about" className="btn">About</NavLink>
      </div>

      <div style={{fontSize:12, color:"var(--muted)", margin:"12px 0 6px"}}>Databases</div>
      <div style={{display:"grid", gap:8}}>
        {dbs.map(d => (
          <button key={d.name}
            onClick={()=>onSelect(d.name)}
            className="btn"
            style={{
              textAlign:"left",
              borderColor: selected===d.name ? "var(--primary)" : "var(--border)",
              background: selected===d.name ? "rgba(139,92,246,.14)" : "transparent"
            }}>
            <div style={{fontWeight:700}}>{d.name}</div>
            <div style={{fontSize:12, color:"var(--muted)"}}>{d.host}:{d.port}</div>
          </button>
        ))}
        {dbs.length===0 && <div style={{color:"var(--muted)"}}>No databases</div>}
      </div>

      <div style={{marginTop:24, fontSize:12, color:"var(--muted)"}}>© Samsung PRISM</div>
    </div>
  );
}
