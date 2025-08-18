import React from "react";
export default function About(){
  return (
    <div className="card" style={{padding:16}}>
      <h2 style={{marginTop:0}}>DBRE Copilot – Overview</h2>
      <ul>
        <li>Consolidated health across monitored MySQL databases</li>
        <li>Live active queries with auto-classification (Reads / Writes)</li>
        <li>Controlled termination via process ID with token + confirmation</li>
        <li>Action history / audit trail (local; plug backend later)</li>
        <li>Chatbot commands: <code>show health &lt;db&gt;</code>, <code>show queries &lt;db&gt;</code>, <code>kill &lt;pid&gt; on &lt;db&gt;</code></li>
      </ul>
    </div>
  );
}
