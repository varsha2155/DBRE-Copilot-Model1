import React, { useMemo, useState } from "react";

export default function QueryTable({ rows=[], canKill, onKill }) {
  const [filter, setFilter] = useState("");

  const filtered = useMemo(()=>{
    const f = filter.trim().toLowerCase();
    const arr = [...rows].sort((a,b)=>(b.Time||0)-(a.Time||0));
    if(!f) return arr;
    return arr.filter(r =>
      String(r.Id).includes(f) ||
      (r.Info||"").toLowerCase().includes(f) ||
      (r.Db||"").toLowerCase().includes(f)
    );
  },[rows,filter]);

  const badge = (t) => (
    <span className={`badge ${t==='read'?'read':t==='write'?'write':''}`}>{(t||"other").toUpperCase()}</span>
  );

  return (
    <div className="card" style={{padding:14}}>
      <div style={{display:"flex", justifyContent:"space-between", marginBottom:10}}>
        <strong>Active Queries</strong>
        <input className="input" placeholder="Filter by id/db/sql…" value={filter} onChange={e=>setFilter(e.target.value)} style={{width:260}}/>
      </div>
      <div style={{overflowX:"auto"}}>
        <table className="table">
          <thead>
            <tr>
              <th>PID</th><th>User</th><th>DB</th><th>Time</th><th>State</th><th>Type</th><th style={{minWidth:420}}>SQL</th><th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length===0 && <tr><td colSpan="8" style={{color:"var(--muted)"}}>No queries</td></tr>}
            {filtered.map(q=>(
              <tr key={q.Id}>
                <td>{q.Id}</td>
                <td>{q.User}</td>
                <td>{q.Db||"-"}</td>
                <td>{q.Time??"-"}</td>
                <td>{q.State||"-"}</td>
                <td>{badge(q.type)}</td>
                <td><code style={{fontSize:12}}>{q.Info||""}</code></td>
                <td>
                  <button
                    className="btn btn-danger"
                    disabled={!canKill}
                    title={canKill?"Kill query":"Enter token"}
                    onClick={()=>onKill(q.Id)}>
                      Kill
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
