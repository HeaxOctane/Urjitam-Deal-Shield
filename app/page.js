"use client";
import { useEffect, useState, useRef } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  "https://" + "ffqihfqovtvkhplihurh.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmcWloZnFvdnR2a2hwbGlodXJoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MjQ0NzcsImV4cCI6MjExMjIwMDQ3N30.O6As4Z60FWyH3MJPVxMY12jLs47CmoVqsYbuARsMK_o"
);

function extractCleanName(rawName, fallback) {
  if (!rawName) return fallback;
  const cleaned = String(rawName).split("(").slice(0, 1).pop().trim();
  if (!cleaned || cleaned.toLowerCase().startsWith("undefined")) return fallback;
  return cleaned;
}

export default function ChatRoom() {
  const [deal, setDeal] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [joined, setJoined] = useState(false);
  const [roomId, setRoomId] = useState("");
  const [role, setRole] = useState("Guest");
  const [copied, setCopied] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("room");
    const r = params.get("role") || "Guest";
    const paidRedirect = params.get("razorpay_payment_link_status") === "paid";
    setRoomId(id);
    setRole(r);
    if (r === "Observer") {
      setName("Urjitam Observer");
      setJoined(true);
    }

    if (!id) return;

    supabase
      .from("deals")
      .select("*")
      .eq("id", id)
      .single()
      .then(async ({ data, error }) => {
        if (error || !data) {
          setErrorMsg(error ? error.message : "Room not found.");
        } else {
          let loadedDeal = data;
          if (paidRedirect && data.status === "pending_payment") {
            const { data: updated } = await supabase
              .from("deals")
              .update({ status: "active" })
              .eq("id", id)
              .select()
              .single();
            if (updated) loadedDeal = updated;
          }
          setDeal(loadedDeal);

          if (r === "Customer") {
            const prefillA = extractCleanName(loadedDeal.customer_name, "");
            if (prefillA) setName(prefillA);
          } else if (r === "PartyB") {
            const prefillB = extractCleanName(loadedDeal.party_b_name, "");
            if (prefillB) setName(prefillB);
          }
        }
      });

    supabase
      .from("messages")
      .select("*")
      .eq("deal_id", id)
      .order("created_at", { ascending: true })
      .then(({ data }) => setMessages(data || []));

    const channel = supabase
      .channel(`room-${id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `deal_id=eq.${id}` },
        (payload) => setMessages((prev) => prev.concat(payload.new))
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "deals", filter: `id=eq.${id}` },
        (payload) => setDeal(payload.new)
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const partyADisplayName = extractCleanName(deal?.customer_name, "Party A");
  const partyBDisplayName = extractCleanName(deal?.party_b_name, "Party B");

  const getPartyBLink = () => `${window.location.origin}?room=${roomId}&role=PartyB`;

  const getInviteMessage = () =>
    `Hi ${partyBDisplayName}, please join our monitored Urjitam Deal Shield Chat Room for "${deal?.project_name || "our project"}" using this link:\n${getPartyBLink()}`;

  const copyPartyBLink = () => {
    navigator.clipboard.writeText(getPartyBLink());
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleShareClick = async () => {
    const link = getPartyBLink();
    const shareText = getInviteMessage();

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Urjitam Deal Shield: ${deal?.project_name || "Deal Room"}`,
          text: shareText,
          url: link
        });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    setShareMenuOpen((prev) => !prev);
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!text.trim() || deal?.status !== "active") return;
    const msg = text;
    setText("");
    await supabase
      .from("messages")
      .insert({ deal_id: roomId, sender_role: role, sender_name: name, content: msg });
    await supabase
      .from("deals")
      .update({ last_active_at: new Date().toISOString() })
      .eq("id", roomId);
  };

  const closeDeal = async () => {
    if (!confirm("Close this deal permanently? Chat will lock.")) return;
    await supabase.from("deals").update({ status: "closed" }).eq("id", roomId);
  };
  if (!roomId) {
    return <div style={{ padding: 40, fontFamily: "sans-serif" }}>Urjitam Deal Shield — Invalid Project Link.</div>;
  }
  if (errorMsg) {
    return <div style={{ padding: 40, fontFamily: "sans-serif", color: "#b91c1c" }}>Error: {errorMsg}</div>;
  }
  if (!deal) {
    return <div style={{ padding: 40, fontFamily: "sans-serif" }}>Loading Urjitam Deal Shield Room...</div>;
  }

  if (!joined) {
    const joiningLabel =
      role === "Customer"
        ? `${partyADisplayName} (Party A)`
        : role === "PartyB"
        ? `${partyBDisplayName} (Party B)`
        : role;

    return (
      <div style={{ maxWidth: 420, margin: "80px auto", padding: 24, background: "#fff", border: "1px solid #ddd", borderRadius: 10, fontFamily: "sans-serif" }}>
        <div style={{ fontSize: 12, fontWeight: "bold", color: "#0f172a", marginBottom: 4 }}>URJITAM DEAL SHIELD</div>
        <h3 style={{ margin: "0 0 8px" }}>{deal.project_name}</h3>
        <p style={{ fontSize: 14, color: "#475569" }}>
          Joining as: <strong>{joiningLabel}</strong>
        </p>
        <input
          placeholder="Enter your full name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={{ width: "100%", padding: 10, marginBottom: 12, boxSizing: "border-box", border: "1px solid #cbd5e1", borderRadius: 6 }}
        />
        <button
          onClick={() => name.trim() && setJoined(true)}
          style={{ width: "100%", padding: 12, background: "#0f172a", color: "#fff", border: "none", borderRadius: 6, fontWeight: "bold", cursor: "pointer" }}
        >
          Open Deal Room
        </button>
      </div>
    );
  }

  const waUrl = "https://" + "https://whatsapp.com" + encodeURIComponent(getInviteMessage());
  const tgUrl = "https://" + "t.me/share/url?url=" + encodeURIComponent(getPartyBLink()) + "&text=" + encodeURIComponent(getInviteMessage());
  const mailUrl = "mailto:?subject=" + encodeURIComponent("Urjitam Deal Shield Room: " + deal.project_name) + "&body=" + encodeURIComponent(getInviteMessage());
  const smsUrl = "sms:?body=" + encodeURIComponent(getInviteMessage());

  return (
    <div style={{ maxWidth: 740, margin: "16px auto", background: "#fff", border: "1px solid #ddd", borderRadius: 10, display: "flex", flexDirection: "column", height: "92vh", fontFamily: "sans-serif" }}>
      <div style={{ padding: 14, borderBottom: "1px solid #ddd", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#f8fafc" }}>
        <div>
          <strong>{deal.project_name}</strong>{" "}
          <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 12, background: deal.status === "active" ? "#dcfce7" : "#fee2e2", color: deal.status === "active" ? "#166534" : "#991b1b" }}>
            {deal.status.toUpperCase()}
          </span>
          <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>{name} ({role === "Customer" ? "Party A" : role})</div>
        </div>
        {deal.status === "active" && (
          <button onClick={closeDeal} style={{ padding: "7px 12px", fontSize: 12, background: "#dc2626", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer" }}>
            Close Deal
          </button>
        )}
      </div>

      {deal.status === "active" && role === "Customer" && (
        <div style={{ padding: "12px 16px", background: "#eff6ff", borderBottom: "1px solid #bfdbfe" }}>
          <div style={{ fontSize: 13, color: "#1e3a8a", marginBottom: 10, lineHeight: 1.45 }}>
            <strong>Instructions:</strong> Copy link and share with <strong>{partyBDisplayName}</strong> to access your Deal Shield Chat.
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <button
              onClick={copyPartyBLink}
              style={{ padding: "8px 14px", fontSize: 13, fontWeight: "bold", background: "#0f172a", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer" }}
            >
              {copied ? "✓ Link Copied!" : "📋 Copy Link"}
            </button>
            <button
              onClick={handleShareClick}
              style={{ padding: "8px 14px", fontSize: 13, fontWeight: "bold", background: "#16a34a", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer" }}
            >
              📤 Share Room Link
            </button>
          </div>

          {shareMenuOpen && (
            <div style={{ marginTop: 10, padding: 10, background: "#ffffff", border: "1px solid #cbd5e1", borderRadius: 8, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <span style={{ fontSize: 12, color: "#475569", fontWeight: "bold" }}>Select App:</span>
              <a href={waUrl} target="_blank" rel="noreferrer" style={{ padding: "6px 12px", fontSize: 12, fontWeight: "bold", background: "#25D366", color: "#fff", borderRadius: 6, textDecoration: "none" }}>
                WhatsApp
              </a>
              <a href={tgUrl} target="_blank" rel="noreferrer" style={{ padding: "6px 12px", fontSize: 12, fontWeight: "bold", background: "#0088cc", color: "#fff", borderRadius: 6, textDecoration: "none" }}>
                Telegram
              </a>
              <a href={mailUrl} style={{ padding: "6px 12px", fontSize: 12, fontWeight: "bold", background: "#334155", color: "#fff", borderRadius: 6, textDecoration: "none" }}>
                Email App
              </a>
              <a href={smsUrl} style={{ padding: "6px 12px", fontSize: 12, fontWeight: "bold", background: "#0284c7", color: "#fff", borderRadius: 6, textDecoration: "none" }}>
                SMS / Messages
              </a>
            </div>
          )}
        </div>
      )}

      <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
        {messages.map((m) => (
          <div key={m.id} style={{ marginBottom: 12, textAlign: m.sender_name === name ? "right" : "left" }}>
            <div style={{ fontSize: 11, color: "#64748b", marginBottom: 2 }}>{m.sender_name} • {m.sender_role}</div>
            <div style={{ display: "inline-block", padding: "8px 12px", borderRadius: 8, background: m.sender_name === name ? "#0070f3" : "#f1f5f9", color: m.sender_name === name ? "#fff" : "#0f172a", maxWidth: "75%", textAlign: "left" }}>
              {m.content}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {deal.status === "active" ? (
        <form onSubmit={sendMessage} style={{ display: "flex", borderTop: "1px solid #ddd", padding: 10 }}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a message..."
            style={{ flex: 1, padding: 10, border: "1px solid #cbd5e1", borderRadius: 6 }}
          />
          <button type="submit" style={{ marginLeft: 8, padding: "10px 20px", background: "#0070f3", color: "#fff", border: "none", borderRadius: 6, fontWeight: "bold", cursor: "pointer" }}>
            Send
          </button>
        </form>
      ) : (
        <div style={{ padding: 16, textAlign: "center", background: "#fff3cd", color: "#856404", fontWeight: "bold" }}>
          This chat is {deal.status}. No new messages can be sent.
        </div>
      )}
    </div>
  );
}
