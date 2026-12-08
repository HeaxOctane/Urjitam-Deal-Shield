"use client";
import { useEffect, useState, useRef } from "react";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://" + "ffqihfqovtvkhplihurh" + ".supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmcWloZnFvdnR2a2hwbGlodXJoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MjQ0NzcsImV4cCI6MjExMjIwMDQ3N30.O6As4Z60FWyH3MJPVxMY12jLs47CmoVqsYbuARsMK_o";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const DEFAULT_OBSERVERS = ["info@urjitamgroup.com", "tohexaoctane@gmail.com"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  const day = d.getDate() < 10 ? "0" + d.getDate() : String(d.getDate());
  let hrs = d.getHours();
  const mins = d.getMinutes() < 10 ? "0" + d.getMinutes() : String(d.getMinutes());
  const ampm = hrs >= 12 ? "PM" : "AM";
  hrs = hrs % 12 || 12;
  return `${day} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${hrs}:${mins} ${ampm}`;
}

export default function DealShieldRoom() {
  const [roomId, setRoomId] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [loginInput, setLoginInput] = useState("");
  const [linkSent, setLinkSent] = useState(false);
  const [sendingLink, setSendingLink] = useState(false);

  const [deal, setDeal] = useState(null);
  const [dealLoading, setDealLoading] = useState(false);
  const [messages, setMessages] = useState([]);
  const [isObserver, setIsObserver] = useState(false);

  // Create new room form states (when no ?room= param)
  const [newTitle, setNewTitle] = useState("");
  const [partyAName, setPartyAName] = useState("");
  const [partyBName, setPartyBName] = useState("");
  const [partyBEmail, setPartyBEmail] = useState("");
  const [creatingRoom, setCreatingRoom] = useState(false);

  // Chat & Attachment states
  const [msgText, setMsgText] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Support Ticket Modal states
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [ticketCompany, setTicketCompany] = useState("");
  const [ticketPhone, setTicketPhone] = useState("");
  const [ticketQuery, setTicketQuery] = useState("");
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [resolvedBannerText, setResolvedBannerText] = useState("");

  const chatBottomRef = useRef(null);
  const fileInputRef = useRef(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rId = params.get("room")?.trim() || "";
    const code = params.get("code");
    setRoomId(rId);

    if (code) {
      supabase.auth.exchangeCodeForSession(code).finally(() => {
        const cleanUrl = rId ? `${window.location.origin}/?room=${rId}` : window.location.origin;
        window.history.replaceState({}, "", cleanUrl);
      });
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUserEmail(session?.user?.email?.toLowerCase().trim() || "");
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_e, session) => {
      setUserEmail(session?.user?.email?.toLowerCase().trim() || "");
      setAuthLoading(false);
    });

    return () => listener?.subscription?.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userEmail) {
      setIsObserver(false);
      return;
    }
    if (DEFAULT_OBSERVERS.includes(userEmail)) {
      setIsObserver(true);
      return;
    }
    supabase.from("observer_team").select("email").eq("email", userEmail).maybeSingle()
      .then(({ data }) => setIsObserver(Boolean(data)));
  }, [userEmail]);

  const loadRoomData = async (targetRoomId) => {
    if (!targetRoomId) return;
    setDealLoading(true);
    const { data: dealRow } = await supabase
      .from("deals")
      .select("*")
      .eq("id", targetRoomId)
      .maybeSingle();

    const { data: msgRows } = await supabase
      .from("messages")
      .select("*")
      .eq("deal_id", targetRoomId)
      .order("created_at", { ascending: true });

    setDeal(dealRow || null);
    setMessages(msgRows || []);
    setDealLoading(false);
    setTimeout(() => chatBottomRef.current?.scrollIntoView({ behavior: "smooth" }), 150);
  };

  useEffect(() => {
    if (!roomId || !userEmail) return;
    loadRoomData(roomId);

    const channel = supabase.channel(`deal-room-${roomId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "deals", filter: `id=eq.${roomId}` },
        (payload) => {
          if (payload.new) setDeal(payload.new);
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `deal_id=eq.${roomId}` },
        (payload) => {
          if (payload.new) {
            setMessages((prev) => (prev.some((m) => m.id === payload.new.id) ? prev : [...prev, payload.new]));
            setTimeout(() => chatBottomRef.current?.scrollIntoView({ behavior: "smooth" }), 120);

            if (
              payload.new.sender_role === "Admin" &&
              String(payload.new.content || "").includes("[TICKET RESOLVED]")
            ) {
              setResolvedBannerText("✅ Your support ticket has been resolved by Urjitam Admin.");
              alert("✅ Your support ticket has been resolved by Urjitam Admin.");
            }
          }
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [roomId, userEmail]);
  const handleSendLoginLink = async (e) => {
    e.preventDefault();
    const target = loginInput.trim().toLowerCase();
    if (!target) return;
    setSendingLink(true);
    const redirectUrl = roomId ? `${window.location.origin}/?room=${roomId}` : window.location.origin;
    const { error } = await supabase.auth.signInWithOtp({
      email: target,
      options: { emailRedirectTo: redirectUrl }
    });
    setSendingLink(false);
    if (error) alert(error.message);
    else setLinkSent(true);
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !userEmail) return;
    setCreatingRoom(true);
    const { data, error } = await supabase
      .from("deals")
      .insert({
        title: newTitle.trim(),
        customer_name: partyAName.trim() || userEmail.split("@")[0],
        customer_email: userEmail,
        party_b_name: partyBName.trim() || "Counterparty",
        party_b_email: partyBEmail.trim().toLowerCase(),
        status: "pending"
      })
      .select()
      .single();

    setCreatingRoom(false);
    if (error) {
      alert("Could not create room: " + error.message);
      return;
    }

    await supabase.from("messages").insert({
      deal_id: data.id,
      sender_role: "System",
      sender_name: "Deal Shield",
      sender_email: userEmail,
      content: `🛡️ Deal Shield Room "${data.title}" initialized. All messages and uploaded files are timestamped for audit protection.`
    });

    window.location.href = `${window.location.origin}/?room=${data.id}`;
  };

  const getSenderRoleLabel = () => {
    if (isObserver) return "Admin";
    if (deal?.customer_email?.toLowerCase() === userEmail) return "Party A";
    if (deal?.party_b_email?.toLowerCase() === userEmail) return "Party B";
    return "Participant";
  };

  const getSenderDisplayName = () => {
    if (isObserver) return "Urjitam Admin";
    if (deal?.customer_email?.toLowerCase() === userEmail && deal?.customer_name) return deal.customer_name;
    if (deal?.party_b_email?.toLowerCase() === userEmail && deal?.party_b_name) return deal.party_b_name;
    return userEmail.split("@")[0];
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if ((!msgText.trim() && !selectedFile) || !roomId || sendingMsg) return;
    if (deal?.status === "closed" || deal?.status === "archived") {
      alert("This deal room is locked and read-only.");
      return;
    }

    setSendingMsg(true);
    let uploadedUrl = "";
    let uploadedName = "";

    if (selectedFile) {
      const safeName = `${Date.now()}_${selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const path = `${roomId}/${safeName}`;
      const { error: upErr } = await supabase.storage.from("Deal Files").upload(path, selectedFile);
      if (upErr) {
        alert("File upload failed: " + upErr.message);
        setSendingMsg(false);
        return;
      }
      const { data: pubData } = supabase.storage.from("Deal Files").getPublicUrl(path);
      uploadedUrl = pubData?.publicUrl || "";
      uploadedName = selectedFile.name;
    }

    const { error } = await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: getSenderRoleLabel(),
      sender_name: getSenderDisplayName(),
      sender_email: userEmail,
      content: msgText.trim(),
      file_name: uploadedName || null,
      file_url: uploadedUrl || null
    });

    if (error) {
      alert("Failed to send message: " + error.message);
    } else {
      setMsgText("");
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      await supabase.from("deals").update({ last_active_at: new Date().toISOString() }).eq("id", roomId);
    }
    setSendingMsg(false);
  };

  const handleRaiseTicketSubmit = async (e) => {
    e.preventDefault();
    if (!ticketQuery.trim() || !roomId) return;
    setSubmittingTicket(true);

    const ticketContent = [
      "[SUPPORT TICKET]",
      `Company: ${ticketCompany.trim() || "Not Specified"}`,
      `Email: ${userEmail}`,
      `Phone: ${ticketPhone.trim() || "Not Provided"}`,
      `Query: ${ticketQuery.trim()}`
    ].join("\n");

    const { error } = await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: getSenderRoleLabel(),
      sender_name: getSenderDisplayName(),
      sender_email: userEmail,
      content: ticketContent
    });

    setSubmittingTicket(false);
    if (error) {
      alert("Error raising ticket: " + error.message);
      return;
    }

    setTicketModalOpen(false);
    setTicketCompany("");
    setTicketPhone("");
    setTicketQuery("");
    alert("✅ Support ticket has been raised");
  };

  const copyRoomLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/?room=${roomId}`);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };
  const ROOM_STYLES = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #060e21; color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .ds-shell { max-width: 960px; margin: 0 auto; padding: 20px 14px 40px; min-height: 100vh; display: flex; flex-direction: column; }
    .ds-header { background: linear-gradient(135deg, #0b2254 0%, #1d4ed8 72%, #0284c7 100%); border-radius: 18px; padding: 18px 22px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; box-shadow: 0 16px 40px rgba(2, 8, 23, 0.65); margin-bottom: 14px; }
    .ds-card { background: #0b1833; border: 1px solid #1e3a6e; border-radius: 18px; padding: 22px; }
    .ds-input { width: 100%; background: #071126; border: 1.5px solid #2d5599; color: #f8fafc; padding: 11px 14px; border-radius: 11px; font-size: 14px; outline: none; }
    .ds-input:focus { border-color: #38bdf8; box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.18); }
    .ds-btn { background: #163163; border: 1px solid #2d5599; color: #e0f2fe; padding: 8px 13px; border-radius: 10px; font-size: 12px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; text-decoration: none; }
    .ds-btn:hover { background: #2563eb; border-color: #60a5fa; color: #fff; }
    .ds-btn-primary { background: #2563eb; border-color: #60a5fa; color: #fff; }
    .ds-btn-ticket { background: rgba(239, 68, 68, 0.18); border: 1px solid #f87171; color: #fecaca; }
    .ds-btn-ticket:hover { background: #dc2626; color: #fff; }
    .ds-chat-box { flex: 1; background: #09142b; border: 1px solid #1e3a6e; border-radius: 18px; padding: 16px; display: flex; flex-direction: column; gap: 10px; max-height: 58vh; overflow-y: auto; margin-bottom: 12px; }
    .ds-msg { max-width: 78%; padding: 11px 14px; border-radius: 14px; font-size: 14px; line-height: 1.45; word-break: break-word; }
    .ds-msg.mine { align-self: flex-end; background: #1d4ed8; border: 1px solid #3b82f6; color: #ffffff; }
    .ds-msg.other { align-self: flex-start; background: #0f2147; border: 1px solid #264885; color: #f1f5f9; }
    .ds-msg.system { align-self: center; max-width: 92%; background: rgba(56, 189, 248, 0.12); border: 1px solid rgba(56, 189, 248, 0.35); color: #bae6fd; font-size: 12px; text-align: center; }
    .ds-msg.resolved { align-self: center; max-width: 92%; background: rgba(16, 185, 129, 0.2); border: 1.5px solid #10b981; color: #6ee7b7; font-size: 13px; font-weight: 700; text-align: center; }
  `;

  if (authLoading) {
    return (
      <div style={{ minHeight: "100vh", background: "#060e21", color: "#93c5fd", display: "flex", alignItems: "center", justifyContent: "center" }}>
        Initializing Urjitam Deal Shield...
      </div>
    );
  }

  if (!userEmail) {
    return (
      <>
        <style>{ROOM_STYLES}</style>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div className="ds-card" style={{ width: "100%", maxWidth: 420 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: "#38bdf8", textTransform: "uppercase" }}>🛡️ Urjitam Deal Shield</span>
            <h2 style={{ fontSize: 20, marginTop: 4, marginBottom: 8 }}>Secure Deal Room Verification</h2>
            <p style={{ fontSize: 13, color: "#94a3b8", marginBottom: 16 }}>
              Enter your email address to receive an instant verification link to enter{roomId ? ` Deal Room (${roomId})` : " or create a Deal Room"}.
            </p>
            {linkSent ? (
              <div style={{ background: "rgba(16,185,129,0.16)", border: "1px solid #10b981", borderRadius: 12, padding: 14, color: "#6ee7b7", fontSize: 13 }}>
                ✓ Verification link sent to <strong>{loginInput}</strong>. Open your inbox and click the link to continue.
              </div>
            ) : (
              <form onSubmit={handleSendLoginLink} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <input type="email" required value={loginInput} onChange={(e) => setLoginInput(e.target.value)} placeholder="Enter your work or personal email..." className="ds-input" />
                <button disabled={sendingLink} type="submit" className="ds-btn ds-btn-primary" style={{ justifyContent: "center", padding: 12, fontSize: 14 }}>
                  {sendingLink ? "Sending Link..." : "Send Verification Link →"}
                </button>
              </form>
            )}
          </div>
        </div>
      </>
    );
  }

  if (!roomId) {
    return (
      <>
        <style>{ROOM_STYLES}</style>
        <div className="ds-shell" style={{ justifyContent: "center", maxWidth: 540 }}>
          <div className="ds-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#38bdf8", textTransform: "uppercase" }}>🛡️ Urjitam Deal Shield</span>
              <button onClick={() => supabase.auth.signOut()} className="ds-btn">Sign Out</button>
            </div>
            <h2 style={{ fontSize: 21, marginBottom: 6 }}>Create New Protected Deal Room</h2>
            <p style={{ fontSize: 13, color: "#94a3b8", marginBottom: 18 }}>
              Signed in as <strong>{userEmail}</strong>. Start a timestamped room and invite the counterparty.
            </p>
            <form onSubmit={handleCreateRoom} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, color: "#93c5fd", display: "block", marginBottom: 4 }}>Deal / Transaction Title *</label>
                <input type="text" required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g., Supply Agreement — Batch #402" className="ds-input" />
              </div>
              <div>
                <label style={{ fontSize: 12, color: "#93c5fd", display: "block", marginBottom: 4 }}>Your Name / Company (Party A)</label>
                <input type="text" value={partyAName} onChange={(e) => setPartyAName(e.target.value)} placeholder="Your name or company..." className="ds-input" />
              </div>
              <div>
                <label style={{ fontSize: 12, color: "#93c5fd", display: "block", marginBottom: 4 }}>Counterparty Name (Party B)</label>
                <input type="text" value={partyBName} onChange={(e) => setPartyBName(e.target.value)} placeholder="Counterparty name..." className="ds-input" />
              </div>
              <div>
                <label style={{ fontSize: 12, color: "#93c5fd", display: "block", marginBottom: 4 }}>Counterparty Email (Party B)</label>
                <input type="email" value={partyBEmail} onChange={(e) => setPartyBEmail(e.target.value)} placeholder="counterparty@company.com" className="ds-input" />
              </div>
              <button disabled={creatingRoom} type="submit" className="ds-btn ds-btn-primary" style={{ justifyContent: "center", padding: 12, fontSize: 14, marginTop: 4 }}>
                {creatingRoom ? "Creating Deal Room..." : "Create Deal Room →"}
              </button>
            </form>
          </div>
        </div>
      </>
    );
  }
  const isLocked = deal?.status === "closed" || deal?.status === "archived";

  return (
    <>
      <style>{ROOM_STYLES}</style>
      <div className="ds-shell">
        <div className="ds-header">
          <div>
            <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#bae6fd" }}>
              🛡️ Urjitam Deal Shield • Protected Room
            </span>
            <h1 style={{ fontSize: 20, fontWeight: 800, marginTop: 3 }}>
              {dealLoading ? "Loading Room..." : deal?.title || "Deal Room"}
            </h1>
            <p style={{ fontSize: 12, color: "#dbeafe", marginTop: 3 }}>
              Room ID: <code>{roomId}</code> • Status: <strong>{String(deal?.status || "pending").toUpperCase()}</strong> • You: <strong>{userEmail}</strong>
            </p>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" onClick={() => setTicketModalOpen(true)} className="ds-btn ds-btn-ticket">
              🎫 Raise Support Ticket
            </button>
            <button type="button" onClick={copyRoomLink} className="ds-btn">
              {copiedLink ? "✓ Link Copied" : "🔗 Invite Link"}
            </button>
            <button type="button" onClick={() => supabase.auth.signOut()} className="ds-btn">
              Sign Out
            </button>
          </div>
        </div>

        {resolvedBannerText && (
          <div style={{ background: "rgba(16, 185, 129, 0.22)", border: "1.5px solid #10b981", color: "#6ee7b7", padding: "12px 16px", borderRadius: 12, marginBottom: 12, display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, fontWeight: 700 }}>
            <span>{resolvedBannerText}</span>
            <button type="button" onClick={() => setResolvedBannerText("")} style={{ background: "none", border: "none", color: "#6ee7b7", cursor: "pointer", fontSize: 15 }}>✕</button>
          </div>
        )}

        {!dealLoading && !deal ? (
          <div className="ds-card" style={{ textAlign: "center", padding: 40 }}>
            <h3 style={{ color: "#fca5a5", marginBottom: 8 }}>Deal Room Not Found</h3>
            <p style={{ fontSize: 13, color: "#94a3b8", marginBottom: 16 }}>This room link may be invalid or may have been deleted by an administrator.</p>
            <a href="/" className="ds-btn ds-btn-primary">Create a New Deal Room</a>
          </div>
        ) : (
          <>
            <div className="ds-chat-box">
              {messages.length === 0 && (
                <div style={{ textAlign: "center", color: "#64748b", fontSize: 13, margin: "auto 0" }}>
                  No messages yet. Start the conversation below.
                </div>
              )}

              {messages.map((m) => {
                const raw = String(m.content || "");
                const isResolvedMsg = raw.includes("[TICKET RESOLVED]");
                const isSys = m.sender_role === "System";
                const isMine = m.sender_email?.toLowerCase() === userEmail && !isSys && !isResolvedMsg;

                let displayBody = raw;
                if (raw.includes("[SUPPORT TICKET]")) {
                  displayBody = "🎫 Support ticket raised with Urjitam Admin.";
                } else if (isResolvedMsg) {
                  displayBody = raw.replace("[TICKET RESOLVED]", "").trim();
                }

                return (
                  <div
                    key={m.id}
                    className={`ds-msg ${isResolvedMsg ? "resolved" : isSys ? "system" : isMine ? "mine" : "other"}`}
                  >
                    {!isSys && !isResolvedMsg && (
                      <div style={{ fontSize: 11, opacity: 0.8, marginBottom: 4 }}>
                        <strong>{m.sender_name || m.sender_email}</strong> ({m.sender_role}) • {formatDateTime(m.created_at)}
                      </div>
                    )}
                    {displayBody && <div style={{ whiteSpace: "pre-wrap" }}>{displayBody}</div>}
                    {m.file_name && m.file_url && (
                      <div style={{ marginTop: 6 }}>
                        <a
                          href={m.file_url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: isMine ? "#bae6fd" : "#38bdf8", fontSize: 12, fontWeight: 600, textDecoration: "underline" }}
                        >
                          📎 {m.file_name}
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={chatBottomRef} />
            </div>

            {isLocked ? (
              <div style={{ background: "rgba(245,158,11,0.16)", border: "1px solid #f59e0b", color: "#fcd34d", padding: 14, borderRadius: 12, textAlign: "center", fontSize: 13, fontWeight: 600 }}>
                🔒 This deal room is {String(deal.status).toUpperCase()} and read-only.
              </div>
            ) : (
              <form onSubmit={handleSendMessage} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {selectedFile && (
                  <div style={{ background: "#0f2147", border: "1px solid #2d5599", padding: "6px 12px", borderRadius: 8, fontSize: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>📎 Ready to upload: <strong>{selectedFile.name}</strong></span>
                    <button type="button" onClick={() => { setSelectedFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }} style={{ background: "none", border: "none", color: "#fca5a5", cursor: "pointer" }}>✕</button>
                  </div>
                )}
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    style={{ display: "none" }}
                  />
                  <button type="button" onClick={() => fileInputRef.current?.click()} className="ds-btn" title="Attach file or document">
                    📎 Attach
                  </button>
                  <input
                    type="text"
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                    placeholder="Type a timestamped message..."
                    className="ds-input"
                  />
                  <button disabled={sendingMsg} type="submit" className="ds-btn ds-btn-primary" style={{ padding: "0 18px", fontSize: 13 }}>
                    {sendingMsg ? "Sending..." : "Send"}
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {ticketModalOpen && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.85)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}>
            <div style={{ width: "100%", maxWidth: 440, background: "#0b1833", border: "1.5px solid #38bdf8", borderRadius: 18, padding: 24, boxShadow: "0 20px 50px rgba(0,0,0,0.8)" }}>
              <h3 style={{ fontSize: 18, color: "#ffffff", marginBottom: 6 }}>🎫 Raise Support Ticket</h3>
              <p style={{ fontSize: 12, color: "#93c5fd", marginBottom: 14 }}>
                Room ID: <code>{roomId}</code> • Email: <strong>{userEmail}</strong>
              </p>
              <form onSubmit={handleRaiseTicketSubmit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div>
                  <label style={{ fontSize: 12, color: "#cbd5e1", display: "block", marginBottom: 4 }}>Company Name</label>
                  <input type="text" value={ticketCompany} onChange={(e) => setTicketCompany(e.target.value)} placeholder="Your company name..." className="ds-input" />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: "#cbd5e1", display: "block", marginBottom: 4 }}>Phone Number *</label>
                  <input type="tel" required value={ticketPhone} onChange={(e) => setTicketPhone(e.target.value)} placeholder="+91 98765 43210" className="ds-input" />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: "#cbd5e1", display: "block", marginBottom: 4 }}>Describe Your Query *</label>
                  <textarea
                    required
                    rows={3}
                    value={ticketQuery}
                    onChange={(e) => setTicketQuery(e.target.value)}
                    placeholder="How can Urjitam Admin assist you?"
                    className="ds-input"
                    style={{ resize: "vertical" }}
                  />
                </div>
                <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 6 }}>
                  <button type="button" onClick={() => setTicketModalOpen(false)} className="ds-btn">Cancel</button>
                  <button disabled={submittingTicket} type="submit" className="ds-btn ds-btn-primary">
                    {submittingTicket ? "Submitting..." : "Submit Ticket"}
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
