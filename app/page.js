"use client";
import { useEffect, useState, useRef } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  "https://" + "ffqihfqovtvkhplihurh.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmcWloZnFvdnR2a2hwbGlodXJoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MjQ0NzcsImV4cCI6MjExMjIwMDQ3N30.O6As4Z60FWyH3MJPVxMY12jLs47CmoVqsYbuARsMK_o"
);

export default function ChatRoom() {
  const [deal, setDeal] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [joined, setJoined] = useState(false);
  const [roomId, setRoomId] = useState("");
  const [role, setRole] = useState("Guest");
  const bottomRef = useRef(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("room");
    const r = params.get("role") || "Guest";
    setRoomId(id);
    setRole(r);
    if (r === "Observer") { setName("Urjitam Observer"); setJoined(true); }

    if (!id) return;

    supabase.from("deals").select("*").eq("id", id).single().then(({ data, error }) => {
      if (error || !data) {
        setErrorMsg(error ? error.message : "Room not found or blocked by Supabase RLS policy.");
      } else {
        setDeal(data);
      }
    });

    supabase.from("messages").select("*").eq("deal_id", id).order("created_at", { ascending: true })
      .then(({ data }) => setMessages(data || []));

    const channel = supabase.channel(`room-${id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `deal_id=eq.${id}` },
        (payload) => setMessages((prev) => [...prev, payload.new]))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "deals", filter: `id=eq.${id}` },
        (payload) => setDeal(payload.new))
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, []);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!text.trim() || deal?.status !== "active") return;
    const msg = text;
    setText("");
    await supabase.from("messages").insert({ deal_id: roomId, sender_role: role, sender_name: name, content: msg });
    await supabase.from("deals").update({ last_active_at: new Date().toISOString() }).eq("id", roomId);
  };

  const closeDeal = async () => {
    if (!confirm("Close this deal permanently? Chat will lock.")) return;
    await supabase.from("deals").update({ status: "closed" }).eq("id", roomId);
  };

  const copyInviteLink = () => {
    const link = `${window.location.origin}?room=${roomId}&role=Additional_Member`;
    navigator.clipboard.writeText(link);
    alert("Browser invite link copied! Share this link with the new person.");
  };

  if (!roomId) return <div style={{ padding: 40, fontFamily: "sans-serif" }}>Urjitam Deal Shield — Invalid Project Link.</div>;
  if (errorMsg) return <div style={{ padding: 40, fontFamily: "sans-serif", color: "#b91c1c" }}>Error loading room: {errorMsg}</div>;
  if (!deal) return <div style={{ padding: 40, fontFamily: "sans-serif" }}>Loading Urjitam Deal Shield Room...</div>;

  if (!joined) {
    return (
      <div style={{ maxWidth: 400, margin: "80px auto", padding: 24, background: "#fff", border: "1px solid #ddd", borderRadius: 8, fontFamily: "sans-serif" }}>
        <h3>{deal.project_name}</h3>
        <p>Joining as: <strong>{role}</strong></p>
        <input placeholder="Enter your name" value={name} onChange={(e) => setName(e.target.value)}
          style={{ width: "100%", padding: 10, marginBottom: 12, boxSizing: "border-box" }} />
        <button onClick={() => name.trim() && setJoined(true)}
          style={{ width: "100%", padding: 10, background: "#000", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer" }}>
          Open Chat Room
        </button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 700, margin: "20px auto", background: "#fff", border: "1px solid #ddd", borderRadius: 8, display: "flex", flexDirection: "column", height: "90vh", fontFamily: "sans-serif" }}>
      <div style={{ padding: 16, borderBottom: "1px solid #ddd", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#f9f9f9" }}>
        <div>
          <strong>{deal.project_name}</strong>{" "}
          <span style={{ fontSize: 12, padding: "2px 8px", borderRadius: 12, background: deal.status === "active" ? "#d4edda" : "#f8d7da" }}>
            {deal.status.toUpperCase()}
          </span>
          <div style={{ fontSize: 12, color: "#666" }}>{name} ({role})</div>
        </div>
        {deal.status === "active" && (
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={copyInviteLink} style={{ padding: "6px 10px", fontSize: 12, cursor: "pointer" }}>+ Add Person</button>
            <button onClick={closeDeal} style={{ padding: "6px 10px", fontSize: 12, background: "#dc3545", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer" }}>Close Deal</button>
          </div>
        )}
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
        {messages.map((m) => (
          <div key={m.id} style={{ marginBottom: 12, textAlign: m.sender_name === name ? "right" : "left" }}>
            <div style={{ fontSize: 11, color: "#666" }}>{m.sender_name} • {m.sender_role}</div>
            <div style={{ display: "inline-block", padding: "8px 12px", borderRadius: 8, background: m.sender_name === name ? "#0070f3" : "#eee", color: m.sender_name === name ? "#fff" : "#000", maxWidth: "75%", textAlign: "left" }}>
              {m.content}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {deal.status === "active" ? (
        <form onSubmit={sendMessage} style={{ display: "flex", borderTop: "1px solid #ddd", padding: 10 }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message..."
            style={{ flex: 1, padding: 10, border: "1px solid #ccc", borderRadius: 4 }} />
          <button type="submit" style={{ marginLeft: 8, padding: "10px 20px", background: "#0070f3", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer" }}>Send</button>
        </form>
      ) : (
        <div style={{ padding: 16, textAlign: "center", background: "#fff3cd", color: "#856404", fontWeight: "bold" }}>
          This chat is {deal.status}. No new messages can be sent.
        </div>
      )}
    </div>
  );
}
