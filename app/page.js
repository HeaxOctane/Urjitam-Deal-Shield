"use client";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://" + "ffqihfqovtvkhplihurh" + ".supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmcWloZnFvdnR2a2hwbGlodXJoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MjQ0NzcsImV4cCI6MjExMjIwMDQ3N30.O6As4Z60FWyH3MJPVxMY12jLs47CmoVqsYbuARsMK_o";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const DEFAULT_ADMINS = ["info@urjitamgroup.com", "tohexaoctane@gmail.com"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDateTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const day = d.getDate() < 10 ? "0" + d.getDate() : String(d.getDate());
  let hrs = d.getHours();
  const mins = d.getMinutes() < 10 ? "0" + d.getMinutes() : String(d.getMinutes());
  const ampm = hrs >= 12 ? "PM" : "AM";
  hrs = hrs % 12 || 12;
  return `${day} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${hrs}:${mins} ${ampm}`;
}

export default function DealShieldRoomPage() {
  const [roomId, setRoomId] = useState("");
  const [deal, setDeal] = useState(null);
  const [loadingRoom, setLoadingRoom] = useState(true);

  const [userEmail, setUserEmail] = useState("");
  const [isTeamAdmin, setIsTeamAdmin] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  // In-room Chat Search State
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState("");

  // Raise a Ticket Modal State
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [ticketEmail, setTicketEmail] = useState("");
  const [ticketPhone, setTicketPhone] = useState("");
  const [ticketCompany, setTicketCompany] = useState("");
  const [ticketQuery, setTicketQuery] = useState("");
  const [submittingTicket, setSubmittingTicket] = useState(false);

  // Create New Deal Room Form State (when no ?room= in URL)
  const [newTitle, setNewTitle] = useState("");
  const [partyAName, setPartyAName] = useState("");
  const [partyAEmail, setPartyAEmail] = useState("");
  const [partyAPhone, setPartyAPhone] = useState("");
  const [partyBName, setPartyBName] = useState("");
  const [partyBEmail, setPartyBEmail] = useState("");
  const [creatingRoom, setCreatingRoom] = useState(false);

  const chatEndRef = useRef(null);
  const fileInputRef = useRef(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rId = params.get("room")?.trim() || "";
    setRoomId(rId);

    const code = params.get("code");
    if (code) {
      supabase.auth.exchangeCodeForSession(code).finally(() => {
        const cleanUrl = rId ? `${window.location.origin}/?room=${rId}` : window.location.origin;
        window.history.replaceState({}, "", cleanUrl);
      });
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      const em = session?.user?.email?.toLowerCase().trim() || "";
      setUserEmail(em);
      if (em) setTicketEmail(em);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_e, session) => {
      const em = session?.user?.email?.toLowerCase().trim() || "";
      setUserEmail(em);
      if (em) setTicketEmail(em);
    });

    return () => listener?.subscription?.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userEmail) {
      setIsTeamAdmin(false);
      return;
    }
    if (DEFAULT_ADMINS.includes(userEmail)) {
      setIsTeamAdmin(true);
      return;
    }
    supabase.from("observer_team").select("email").eq("email", userEmail).maybeSingle()
      .then(({ data }) => setIsTeamAdmin(Boolean(data)));
  }, [userEmail]);

  const loadRoomAndMessages = async (targetRoomId) => {
    if (!targetRoomId) {
      setLoadingRoom(false);
      return;
    }
    const { data: dData } = await supabase.from("deals").select("*").eq("id", targetRoomId).maybeSingle();
    setDeal(dData || null);

    const { data: mData } = await supabase
      .from("messages")
      .select("*")
      .eq("deal_id", targetRoomId)
      .order("created_at", { ascending: true });
    setMessages(mData || []);
    setLoadingRoom(false);
  };

  useEffect(() => {
    if (!roomId) {
      setLoadingRoom(false);
      return;
    }
    loadRoomAndMessages(roomId);

    const channel = supabase.channel(`room-live-${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "deals", filter: `id=eq.${roomId}` }, () => loadRoomAndMessages(roomId))
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `deal_id=eq.${roomId}` }, () => loadRoomAndMessages(roomId))
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [roomId]);

  useEffect(() => {
    if (!chatSearchQuery.trim()) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, chatSearchQuery]);

  const getSenderRole = () => {
    if (isTeamAdmin) return "Admin";
    if (!deal || !userEmail) return "Participant";
    if (userEmail === String(deal.customer_email || "").toLowerCase().trim()) return "Party A";
    if (userEmail === String(deal.party_b_email || "").toLowerCase().trim()) return "Party B";
    return "Participant";
  };

  const getSenderName = () => {
    if (isTeamAdmin) return "Urjitam Admin";
    if (!deal || !userEmail) return userEmail || "Guest";
    if (userEmail === String(deal.customer_email || "").toLowerCase().trim()) return deal.customer_name || userEmail;
    if (userEmail === String(deal.party_b_email || "").toLowerCase().trim()) return deal.party_b_name || userEmail;
    return userEmail;
  };

  const exportRoomTranscriptAndUpload = async (reasonLabel) => {
    const rowsHtml = (messages || []).map((m) => `
      <div style="border-bottom:1px solid #e2e8f0;padding:10px 0;">
        <div style="font-size:12px;color:#475569;"><strong>${m.sender_name || "User"}</strong> (${m.sender_role}) • ${formatDateTime(m.created_at)}</div>
        <div style="font-size:14px;color:#0f172a;margin-top:4px;white-space:pre-wrap;">${m.content || ""}</div>
        ${m.file_name ? `<div style="font-size:12px;color:#2563eb;margin-top:4px;">📎 ${m.file_name} (${m.file_url || ""})</div>` : ""}
      </div>
    `).join("");

    const htmlDoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Deal Shield Backup - ${roomId}</title></head>
      <body style="font-family:Arial,sans-serif;max-width:800px;margin:30px auto;padding:20px;color:#0f172a;">
        <h2 style="color:#1d4ed8;">🛡️ Urjitam Deal Shield — Chat Backup (${reasonLabel})</h2>
        <p style="font-size:13px;color:#475569;"><strong>Room Title:</strong> ${deal?.title || "Untitled"} | <strong>Room ID:</strong> ${roomId}</p>
        <p style="font-size:13px;color:#475569;"><strong>Saved At:</strong> ${formatDateTime(new Date().toISOString())}</p>
        <hr style="margin:16px 0;border:none;border-top:2px solid #1d4ed8;" />
        ${rowsHtml || "<p>No messages recorded in this room.</p>"}
      </body></html>`;

    const blob = new Blob([htmlDoc], { type: "text/html" });
    const backupPath = `backups/DealShield_${roomId}_${reasonLabel}_${Date.now()}.html`;
    await supabase.storage.from("Deal Files").upload(backupPath, blob, { contentType: "text/html", upsert: true });

    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `DealShield_${roomId}_${reasonLabel}.html`;
    a.click();
  };
  const handleSendMessage = async (e) => {
    e.preventDefault();
    const text = newMessage.trim();
    if (!text || !roomId || sendingMsg) return;
    if (deal?.status === "closed" && !isTeamAdmin) {
      alert("This deal room is currently closed.");
      return;
    }

    setSendingMsg(true);
    setNewMessage("");
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: getSenderRole(),
      sender_name: getSenderName(),
      sender_email: userEmail,
      content: text
    });
    await supabase.from("deals").update({ last_active_at: new Date().toISOString() }).eq("id", roomId);
    setSendingMsg(false);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !roomId) return;
    if (deal?.status === "closed" && !isTeamAdmin) {
      alert("This deal room is closed.");
      return;
    }

    setUploadingFile(true);
    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${roomId}/${Date.now()}_${cleanName}`;
    const { error: upErr } = await supabase.storage.from("Deal Files").upload(path, file);

    if (upErr) {
      alert("Upload failed: " + upErr.message);
      setUploadingFile(false);
      return;
    }

    const { data: pub } = supabase.storage.from("Deal Files").getPublicUrl(path);
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: getSenderRole(),
      sender_name: getSenderName(),
      sender_email: userEmail,
      content: `Shared file: ${file.name}`,
      file_name: file.name,
      file_url: pub?.publicUrl || ""
    });
    await supabase.from("deals").update({ last_active_at: new Date().toISOString() }).eq("id", roomId);
    setUploadingFile(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleRaiseTicketSubmit = async (e) => {
    e.preventDefault();
    if (!ticketQuery.trim() || !ticketEmail.trim() || !ticketPhone.trim() || !roomId) return;

    setSubmittingTicket(true);
    const structuredTicket = [
      `[SUPPORT TICKET] Room ID: ${roomId}`,
      `Company: ${ticketCompany.trim() || "Not Specified"}`,
      `Email: ${ticketEmail.trim()}`,
      `Phone: ${ticketPhone.trim()}`,
      `Query: ${ticketQuery.trim()}`
    ].join("\n");

    const { error } = await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: getSenderRole(),
      sender_name: getSenderName(),
      sender_email: ticketEmail.trim().toLowerCase(),
      content: structuredTicket
    });

    setSubmittingTicket(false);
    if (error) {
      alert("Could not submit ticket: " + error.message);
      return;
    }

    await supabase.from("deals").update({ last_active_at: new Date().toISOString() }).eq("id", roomId);
    setShowTicketModal(false);
    setTicketQuery("");
    alert("✓ Support Ticket Raised! Urjitam Admin has been prioritized in /admin with your Room ID, Phone, and Email for direct resolution.");
  };

  const handleAdminCloseChatInRoom = async () => {
    if (!window.confirm("Close & lock this chat room? An automatic backup will be saved to Supabase Storage and downloaded to your device.")) return;
    await exportRoomTranscriptAndUpload("CLOSED");
    await supabase.from("deals").update({ status: "closed" }).eq("id", roomId);
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: "System",
      sender_name: "Deal Shield Admin",
      sender_email: userEmail,
      content: `🔒 Chat room closed & backed up by Urjitam Admin (${userEmail}).`
    });
  };

  const handleAdminDeleteChatInRoom = async () => {
    const check = window.prompt(`CONFIRMATION REQUIRED:\nType DELETE to permanently delete Room ${roomId} after automatic cloud + local backup:`);
    if (!check || check.trim().toUpperCase() !== "DELETE") return;
    await exportRoomTranscriptAndUpload("DELETED");
    await supabase.from("messages").delete().eq("deal_id", roomId);
    await supabase.from("deals").delete().eq("id", roomId);
    window.location.href = "/admin";
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    if (!loginEmail.trim()) return;
    setAuthBusy(true);
    const redirectUrl = roomId ? `${window.location.origin}/?room=${roomId}` : window.location.origin;
    const { error } = await supabase.auth.signInWithOtp({
      email: loginEmail.trim().toLowerCase(),
      options: { emailRedirectTo: redirectUrl }
    });
    setAuthBusy(false);
    if (error) alert(error.message);
    else setOtpSent(true);
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !partyAEmail.trim()) return;
    setCreatingRoom(true);
    const { data, error } = await supabase.from("deals").insert({
      title: newTitle.trim(),
      customer_name: partyAName.trim() || "Party A",
      customer_email: partyAEmail.trim().toLowerCase(),
      customer_phone: partyAPhone.trim(),
      party_b_name: partyBName.trim() || "Party B",
      party_b_email: partyBEmail.trim().toLowerCase(),
      status: "active",
      last_active_at: new Date().toISOString()
    }).select().single();

    setCreatingRoom(false);
    if (error) {
      alert(error.message);
      return;
    }
    window.location.href = `/?room=${data.id}`;
  };
  const filteredRoomMessages = chatSearchQuery.trim()
    ? messages.filter((m) => {
        const q = chatSearchQuery.toLowerCase();
        return `${m.sender_name || ""} ${m.sender_email || ""} ${m.content || ""} ${m.file_name || ""}`.toLowerCase().includes(q);
      })
    : messages;

  const PAGE_STYLES = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #060e21; color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .ds-shell { max-width: 960px; margin: 0 auto; height: 100vh; display: flex; flex-direction: column; background: #09152e; border-left: 1px solid #1e3a6e; border-right: 1px solid #1e3a6e; }
    .ds-header { background: linear-gradient(135deg, #0b2254 0%, #1d4ed8 100%); padding: 14px 18px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; border-bottom: 1px solid #2563eb; }
    .ds-chip-btn { background: rgba(15, 23, 42, 0.55); border: 1px solid rgba(147, 197, 253, 0.4); color: #e0f2fe; padding: 6px 11px; border-radius: 9px; font-size: 12px; font-weight: 600; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 5px; }
    .ds-chip-btn:hover { background: #2563eb; color: #fff; }
    .ds-chip-ticket { background: rgba(220, 38, 38, 0.25); border-color: #f87171; color: #fecaca; }
    .ds-chip-ticket:hover { background: #dc2626; color: #fff; }
    .ds-chip-amber { background: rgba(245, 158, 11, 0.22); border-color: #fbbf24; color: #fde68a; }
    .ds-feed { flex: 1; overflow-y: auto; padding: 18px; display: flex; flex-direction: column; gap: 12px; background: #060e21; }
    .ds-msg { max-width: 78%; padding: 11px 14px; border-radius: 14px; background: #0d1d3d; border: 1px solid #1e3a6e; align-self: flex-start; }
    .ds-msg.mine { background: #17346e; border-color: #3b82f6; align-self: flex-end; }
    .ds-msg.system { align-self: center; background: #0a162e; border-color: #334155; font-size: 12px; color: #93c5fd; max-width: 90%; text-align: center; }
    .ds-msg.ticket { background: rgba(127, 29, 29, 0.35); border: 1.5px solid #f87171; }
    .ds-composer { background: #0b1833; border-top: 1px solid #1e3a6e; padding: 12px 16px; display: flex; gap: 8px; align-items: center; }
    .ds-input { flex: 1; background: #060e21; border: 1px solid #2d5599; color: #f8fafc; padding: 10px 14px; border-radius: 10px; font-size: 14px; outline: none; }
    .ds-input:focus { border-color: #38bdf8; }
    .ds-send-btn { background: #2563eb; border: none; color: #fff; padding: 10px 18px; border-radius: 10px; font-weight: 700; font-size: 13px; cursor: pointer; }
    .ds-card { width: 100%; max-width: 460px; background: #0b1833; border: 1px solid #234275; border-radius: 18px; padding: 26px; }
  `;

  if (loadingRoom) {
    return (
      <div style={{ minHeight: "100vh", background: "#060e21", color: "#93c5fd", display: "flex", alignItems: "center", justifyContent: "center" }}>
        Loading Deal Shield Room...
      </div>
    );
  }

  if (!roomId) {
    return (
      <>
        <style>{PAGE_STYLES}</style>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div className="ds-card">
            <h1 style={{ fontSize: 21, marginBottom: 6 }}>🛡️ Urjitam Deal Shield</h1>
            <p style={{ fontSize: 13, color: "#93c5fd", marginBottom: 18 }}>Create a verified escrow &amp; audit chat room for your transaction.</p>
            <form onSubmit={handleCreateRoom} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <input required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Deal / Project Title..." className="ds-input" />
              <input required value={partyAName} onChange={(e) => setPartyAName(e.target.value)} placeholder="Your Name (Party A)..." className="ds-input" />
              <input required type="email" value={partyAEmail} onChange={(e) => setPartyAEmail(e.target.value)} placeholder="Your Email ID..." className="ds-input" />
              <input value={partyAPhone} onChange={(e) => setPartyAPhone(e.target.value)} placeholder="Your Phone Number..." className="ds-input" />
              <input value={partyBName} onChange={(e) => setPartyBName(e.target.value)} placeholder="Counterparty Name (Party B)..." className="ds-input" />
              <input type="email" value={partyBEmail} onChange={(e) => setPartyBEmail(e.target.value)} placeholder="Counterparty Email ID..." className="ds-input" />
              <button disabled={creatingRoom} type="submit" className="ds-send-btn" style={{ padding: 12 }}>
                {creatingRoom ? "Creating Secure Room..." : "Create Deal Shield Room →"}
              </button>
            </form>
          </div>
        </div>
      </>
    );
  }

  if (!deal) {
    return (
      <div style={{ minHeight: "100vh", background: "#060e21", color: "#fca5a5", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
        <h2>Deal Room Not Found</h2>
        <p style={{ color: "#94a3b8", fontSize: 13 }}>Room ID <code>{roomId}</code> does not exist or has been removed.</p>
        <a href="/" style={{ color: "#60a5fa", fontSize: 13 }}>← Return to Home</a>
      </div>
    );
  }

  if (!userEmail) {
    return (
      <>
        <style>{PAGE_STYLES}</style>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div className="ds-card">
            <span style={{ fontSize: 11, color: "#38bdf8", fontWeight: 700 }}>ROOM ID: {deal.id}</span>
            <h2 style={{ fontSize: 19, margin: "6px 0 8px" }}>{deal.title}</h2>
            <p style={{ fontSize: 13, color: "#93c5fd", marginBottom: 16 }}>Verify your email address to enter this encrypted Deal Shield room.</p>
            {otpSent ? (
              <p style={{ fontSize: 13, color: "#6ee7b7" }}>✓ Login link sent to <strong>{loginEmail}</strong>. Check your inbox and click the link to join.</p>
            ) : (
              <form onSubmit={handleSendOtp} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <input required type="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} placeholder="Enter your email address..." className="ds-input" />
                <button disabled={authBusy} type="submit" className="ds-send-btn" style={{ padding: 12 }}>
                  {authBusy ? "Sending Verification Link..." : "Verify Email & Enter Room"}
                </button>
              </form>
            )}
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      <style>{PAGE_STYLES}</style>
      <div className="ds-shell">
        <div className="ds-header">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <h1 style={{ fontSize: 16, fontWeight: 800 }}>🛡️ {deal.title || "Deal Shield Room"}</h1>
              <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 999, background: deal.status === "active" ? "#059669" : "#d97706", fontWeight: 700 }}>
                {String(deal.status || "active").toUpperCase()}
              </span>
            </div>
            <p style={{ fontSize: 11, color: "#bae6fd", marginTop: 3 }}>
              Room ID: <code>{deal.id}</code> • Signed in as <strong>{userEmail}</strong>
            </p>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            <button
              type="button"
              onClick={() => { setShowChatSearch((prev) => !prev); setChatSearchQuery(""); }}
              className="ds-chip-btn"
              title="Search messages in this chat room"
            >
              🔍 Search
            </button>

            <button
              type="button"
              onClick={() => setShowTicketModal(true)}
              className="ds-chip-btn ds-chip-ticket"
              title="Raise a priority support ticket to Urjitam Admin"
            >
              🎫 Raise a Ticket
            </button>

            {isTeamAdmin && (
              <>
                <button type="button" onClick={handleAdminCloseChatInRoom} className="ds-chip-btn ds-chip-amber">
                  🔒 Close Chat
                </button>
                <button
                  type="button"
                  onClick={handleAdminDeleteChatInRoom}
                  className="ds-chip-btn"
                  style={{ borderColor: "#f87171", color: "#fca5a5" }}
                >
                  🗑️ Delete Room
                </button>
                <a href="/admin" className="ds-chip-btn">Admin Panel</a>
              </>
            )}
          </div>
        </div>

        {showChatSearch && (
          <div style={{ padding: "8px 14px", background: "#071126", borderBottom: "1px solid #1e3a6e", display: "flex", alignItems: "center", gap: 8 }}>
            <input
              type="text"
              value={chatSearchQuery}
              onChange={(e) => setChatSearchQuery(e.target.value)}
              placeholder="Search messages, sender names, or attachments in this room..."
              className="ds-input"
              style={{ padding: "7px 12px", fontSize: 13 }}
            />
            {chatSearchQuery && (
              <span style={{ fontSize: 11, color: "#93c5fd" }}>
                {filteredRoomMessages.length} match{filteredRoomMessages.length === 1 ? "" : "es"}
              </span>
            )}
            <button
              type="button"
              onClick={() => { setShowChatSearch(false); setChatSearchQuery(""); }}
              style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: 14 }}
            >
              ✕
            </button>
          </div>
        )}

        <div className="ds-feed">
          {filteredRoomMessages.length === 0 && (
            <div style={{ textAlign: "center", color: "#64748b", fontSize: 13, marginTop: 40 }}>
              {chatSearchQuery ? "No messages match your search." : "No messages yet. Start the verified deal conversation below."}
            </div>
          )}

          {filteredRoomMessages.map((msg) => {
            const isSystem = msg.sender_role === "System";
            const isMine = !isSystem && String(msg.sender_email || "").toLowerCase() === userEmail;
            const isTicket = String(msg.content || "").includes("[SUPPORT TICKET]");

            if (isSystem) {
              return (
                <div key={msg.id} className="ds-msg system">
                  {msg.content} • <span style={{ color: "#64748b" }}>{formatDateTime(msg.created_at)}</span>
                </div>
              );
            }

            return (
              <div key={msg.id} className={`ds-msg ${isMine ? "mine" : ""} ${isTicket ? "ticket" : ""}`}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 11, color: "#93c5fd", marginBottom: 4 }}>
                  <strong>{msg.sender_name || msg.sender_email} ({msg.sender_role})</strong>
                  <span style={{ color: "#64748b" }}>{formatDateTime(msg.created_at)}</span>
                </div>
                <div style={{ fontSize: 14, lineHeight: 1.45, whiteSpace: "pre-wrap" }}>{msg.content}</div>
                {msg.file_url && (
                  <a
                    href={msg.file_url}
                    target="_blank"
                    rel="noreferrer"
                    style={{ display: "inline-block", marginTop: 6, fontSize: 12, color: "#38bdf8", textDecoration: "underline" }}
                  >
                    📎 {msg.file_name || "Download Attachment"}
                  </a>
                )}
              </div>
            );
          })}
          <div ref={chatEndRef} />
        </div>

        <form onSubmit={handleSendMessage} className="ds-composer">
          <input ref={fileInputRef} type="file" onChange={handleFileUpload} style={{ display: "none" }} />
          <button
            type="button"
            disabled={uploadingFile}
            onClick={() => fileInputRef.current?.click()}
            className="ds-chip-btn"
            style={{ padding: "10px 12px" }}
            title="Upload document or proof"
          >
            {uploadingFile ? "Uploading..." : "📎 File"}
          </button>
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder={deal.status === "closed" && !isTeamAdmin ? "Room is closed by Admin" : "Type a message in this Deal Shield room..."}
            disabled={deal.status === "closed" && !isTeamAdmin}
            className="ds-input"
          />
          <button
            type="submit"
            disabled={sendingMsg || (deal.status === "closed" && !isTeamAdmin)}
            className="ds-send-btn"
          >
            Send →
          </button>
        </form>

        {showTicketModal && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.85)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}>
            <div className="ds-card" style={{ border: "1.5px solid #f87171" }}>
              <h3 style={{ fontSize: 18, color: "#fca5a5", marginBottom: 6 }}>🎫 Raise a Priority Support Ticket</h3>
              <p style={{ fontSize: 12, color: "#93c5fd", marginBottom: 14 }}>
                Your ticket will notify Urjitam Admin with high priority along with your <strong>Room ID ({roomId})</strong> for direct resolution.
              </p>
              <form onSubmit={handleRaiseTicketSubmit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <input
                  required
                  type="text"
                  value={ticketCompany}
                  onChange={(e) => setTicketCompany(e.target.value)}
                  placeholder="Company / Organization Name..."
                  className="ds-input"
                />
                <input
                  required
                  type="email"
                  value={ticketEmail}
                  onChange={(e) => setTicketEmail(e.target.value)}
                  placeholder="Your Email ID..."
                  className="ds-input"
                />
                <input
                  required
                  type="tel"
                  value={ticketPhone}
                  onChange={(e) => setTicketPhone(e.target.value)}
                  placeholder="Your Contact / WhatsApp Number..."
                  className="ds-input"
                />
                <textarea
                  required
                  rows={4}
                  value={ticketQuery}
                  onChange={(e) => setTicketQuery(e.target.value)}
                  placeholder="Describe your issue or query clearly..."
                  className="ds-input"
                  style={{ resize: "vertical" }}
                />
                <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 4 }}>
                  <button type="button" onClick={() => setShowTicketModal(false)} className="ds-chip-btn">
                    Cancel
                  </button>
                  <button type="submit" disabled={submittingTicket} className="ds-send-btn" style={{ background: "#dc2626" }}>
                    {submittingTicket ? "Submitting Ticket..." : "Submit Priority Ticket →"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
