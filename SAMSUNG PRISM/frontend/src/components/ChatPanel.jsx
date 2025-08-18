import React, { useState } from "react";

export default function ChatPanel({ onSend, busy }) {
  const [text,setText]=useState("");
  const submit = (e)=>{ e.preventDefault(); if(!text.trim())return; onSend(text.trim()); setText(""); };
  return (
    <div className="card" style={{padding:14}}>
      <div style={{fontWeight:700, marginBottom:8}}>Chatbot</div>
      <form onSubmit={submit} style={{display:"flex", gap:8}}>
        <input className="input" style={{flex:1}} value={text}
          placeholder="Try: show health billing-db | show queries orders-db | kill 102 on orders-db"
          onChange={e=>setText(e.target.value)}
        />
        <button className="btn btn-primary" disabled={busy}>{busy?"…":"Send"}</button>
      </form>
    </div>
  );
}
