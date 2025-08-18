import React from "react";

export default function Layout({ header, sidebar, children }) {
  return (
    <div style={{display:"grid",gridTemplateColumns:"280px 1fr", minHeight:"100vh"}}>
      <aside className="card" style={{padding:18, position:"sticky", top:0, height:"100vh"}}>
        {sidebar}
      </aside>
      <div>
        <div className="card" style={{margin:16, padding:14}}>{header}</div>
        <div style={{padding:"0 16px 24px"}}>{children}</div>
      </div>
    </div>
  );
}
