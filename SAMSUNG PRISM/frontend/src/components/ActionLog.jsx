import React from "react";

export default function ActionLog({ logs=[], onClear }) {
  return (
    <div className="card" style={{padding:14}}>
      <div style={{display:"flex", justifyContent:"space-between"}}><strong>Action History</strong>
        <button className="btn" onClick={onClear}>Clear</button>
      </div>
      <div style={{maxHeight:240, overflow:"auto", marginTop:8}}>
        {logs.length===0 && <div style={{color:"var(--muted)"}}>No actions yet.</div>}
        {logs.map(l=>(
          <div key={l.id} style={{borderTop:"1px solid var(--border)", padding:"10px 0"}}>
            <div style={{fontSize:12, color:"var(--muted)"}}>{new Date(l.ts).toLocaleString()}</div>
            <div>{l.message}</div>
            {l.meta && <pre style={{background:"#0e1224", padding:8, borderRadius:8, overflow:"auto"}}>{JSON.stringify(l.meta,null,2)}</pre>}
          </div>
        ))}
      </div>
    </div>
  );
}
