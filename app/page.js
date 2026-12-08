"use client";
import { useEffect, useState, useRef } from "react";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://" + "ffqihfqovtvkhplihurh" + ".supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmcWloZnFvdnR2a2hwbGlodXJoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MjQ0NzcsImV4cCI6MjExMjIwMDQ3N30.O6As4Z60FWyH3MJPVxMY12jLs47CmoVqsYbuARsMK_o";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const DEFAULT_OBSERVERS = ["info@urjitamgroup.com", "tohexaoctane@gmail.com"];

function cleanName(raw, fallback) {
  if (!raw) return fallback;
  const part = String(raw).split("(")[0].trim();
  return !part || part.toLowerCase().startsWith("undefined") ? fallback : part;
}

function maskEmail(email) {
  if (!email || !email.includes("@")) return "registered email";
  const parts = email.split("@");
  return parts[0].slice(0, 2) + "***@" + parts[1];
}

function formatTime(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

const CHAT_STYLES = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #090d16; color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
  .ds-center-screen { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; background: radial-gradient(circle at top, #111c33 0%, #090d16 70%); }
  .ds-card { width: 100%; max-width: 420px; background: #111827; border: 1px solid #1f2937; border-radius: 20px; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.5); }
  .ds-badge { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #34d399; background: rgba(16,185,129,0.12); border: 1px solid rgba(16,185,129,0.3); padding: 5px 12px; border-radius: 999px; }
  .ds-input { width: 100%; background: #0b1120; border: 1px solid #334155; color: #f8fafc; padding: 12px 14px; border-radius: 12px; font-size: 14px; outline: none; transition: border-color 0.2s; }
  .ds-input:focus { border-color: #10b981; }
  .ds-btn-primary { width: 100%; background: linear-gradient(135deg, #10b981, #059669); color: #fff; border: none; padding: 12px 16px; border-radius: 12px; font-size: 14px; font-weight: 600; cursor: pointer; transition: opacity 0.2s; }
  .ds-btn-primary:hover { opacity: 0.92; }
  .ds-btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
  .ds-shell { height: 100vh; max-width: 900px; margin: 0 auto; display: flex; flex-direction: column; background: #0f172a; border-left: 1px solid #1e293b; border-right: 1px solid #1e293b; box-shadow: 0 0 60px rgba(0,0,0,0.6); }
  .ds-header { background: #111827; border-bottom: 1px solid #1e293b; padding: 14px 18px; display: flex; align-items: center; justify-content: space-between; gap: 12px; z-index: 20; }
  .ds-avatar { width: 40px; height: 40px; border-radius: 12px; background: linear-gradient(135deg, #10b981, #0284c7); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 16px; color: #fff; flex-shrink: 0; }
  .ds-chip-btn { background: #1e293b; border: 1px solid #334155; color: #e2e8f0; padding: 7px 12px; border-radius: 10px; font-size: 12px; font-weight: 500; cursor: pointer; transition: background 0.15s; }
  .ds-chip-btn:hover { background: #334155; }
  .ds-chip-green { background: rgba(16,185,129,0.15); border: 1px solid rgba(16,185,129,0.4); color: #6ee7b7; }
  .ds-drawer { background: #0b1120; border-bottom: 1px solid #1e293b; padding: 14px 18px; }
  .ds-feed { flex: 1; overflow-y: auto; padding: 20px 18px; display: flex; flex-direction: column; gap: 12px; background-color: #0b1120; background-image: radial-gradient(#1e293b 1px, transparent 1px); background-size: 20px 20px; }
  .ds-msg-row { display: flex; flex-direction: column; max-width: 75%; }
  .ds-msg-row.mine { align-self: flex-end; align-items: flex-end; }
  .ds-msg-row.theirs { align-self: flex-start; align-items: flex-start; }
  .ds-msg-meta { display: flex; align-items: center; gap: 8px; font-size: 11px; color: #94a3b8; margin-bottom: 4px; padding: 0 4px; }
  .ds-bubble { padding: 10px 14px; border-radius: 16px; font-size: 14px; line-height: 1.45; position: relative; word-break: break-word; box-shadow: 0 2px 8px rgba(0,0,0,0.25); }
  .ds-bubble.mine { background: linear-gradient(135deg, #059669, #047857); color: #ffffff; border-bottom-right-radius: 4px; }
  .ds-bubble.theirs { background: #1e293b; border: 1px solid #334155; color: #f1f5f9; border-bottom-left-radius: 4px; }
  .ds-time { display: block; font-size: 10px; opacity: 0.7; text-align: right; margin-top: 4px; }
  .ds-quote { background: rgba(0,0,0,0.28); border-left: 3px solid #34d399; padding: 6px 10px; border-radius: 6px; margin-bottom: 6px; font-size: 12px; }
  .ds-system { align-self: center; background: rgba(30,41,59,0.85); border: 1px solid #334155; color: #94a3b8; font-size: 11px; padding: 5px 14px; border-radius: 999px; margin: 4px 0; text-align: center; }
  .ds-footer { background: #111827; border-top: 1px solid #1e293b; padding: 12px 16px; }
  .ds-composer { display: flex; align-items: center; gap: 8px; }
  .ds-icon-btn { width: 42px; height: 42px; border-radius: 12px; background: #1e293b; border: 1px solid #334155; color: #e2e8f0; font-size: 18px; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
  .ds-icon-btn:hover { background: #334155; }
  .ds-send-btn { height: 42px; padding: 0 18px; border-radius: 12px; background: #10b981; border: none; color: #fff; font-weight: 600; font-size: 14px; cursor: pointer; flex-shrink: 0; }
  .ds-send-btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .ds-menu { position: absolute; right: 0; top: 44px; width: 220px; background: #111827; border: 1px solid #334155; border-radius: 12px; padding: 6px; box-shadow: 0 12px 30px rgba(0,0,0,0.5); z-index: 40; }
  .ds-menu-item { width: 100%; text-align: left; background: transparent; border: none; color: #e2e8f0; padding: 9px 12px; border-radius: 8px; font-size: 12px; cursor: pointer; display: block; }
  .ds-menu-item:hover { background: #1e293b; }
`;

export default function ChatRoom() {
  const [deal, setDeal] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [roomId, setRoomId] = useState("");
  const [role, setRole] = useState("Guest");
  const [userEmail, setUserEmail] = useState("");
  const [loginEmailInput, setLoginEmailInput] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [linkSent, setLinkSent] = useState(false);
  const [sendingLink, setSendingLink] = useState(false);
  const [isObserverTeam, setIsObserverTeam] = useState(false);

  const [copied, setCopied] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [showMediaGallery, setShowMediaGallery] = useState(false);
  const [signedUrls, setSignedUrls] = useState({});
  const [uploading, setUploading] = useState(false);
  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get("room");
    const savedRoom = localStorage.getItem("deal_shield_pending_room");
    const id = urlRoom || savedRoom || "";

    const r = params.get("role") || localStorage.getItem("deal_shield_pending_role") || "Guest";
    const paidRedirect = params.get("razorpay_payment_link_status") === "paid";

    if (id) {
      localStorage.setItem("deal_shield_pending_room", id);
      localStorage.setItem("deal_shield_pending_role", r);
    }

    setRoomId(id);
    setRole(r);

    const code = params.get("code");
    if (code) {
      supabase.auth.exchangeCodeForSession(code).finally(() => {
        const cleanUrl = `${window.location.origin}${window.location.pathname}${id ? `?room=${id}&role=${r}` : ""}`;
        window.history.replaceState({}, "", cleanUrl);
      });
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUserEmail(session?.user?.email?.toLowerCase().trim() || "");
      setAuthLoading(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_e, session) => {
      setUserEmail(session?.user?.email?.toLowerCase().trim() || "");
      setAuthLoading(false);
    });

    if (!id) {
      setAuthLoading(false);
      return () => authListener?.subscription?.unsubscribe();
    }

    supabase.from("deals").select("*").eq("id", id).single().then(async ({ data, error }) => {
      if (error || !data) {
        setErrorMsg(error ? error.message : "Room not found.");
      } else {
        let loaded = data;
        if (paidRedirect && data.status === "pending_payment") {
          const { data: updated } = await supabase.from("deals").update({ status: "active" }).eq("id", id).select().single();
          if (updated) loaded = updated;
        }
        setDeal(loaded);
      }
    });

    supabase.from("messages").select("*").eq("deal_id", id).order("created_at", { ascending: true })
      .then(({ data }) => setMessages(data || []));

    const channel = supabase.channel(`room-${id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `deal_id=eq.${id}` },
        (payload) => setMessages((prev) => prev.concat(payload.new)))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "deals", filter: `id=eq.${id}` },
        (payload) => setDeal(payload.new))
      .subscribe();

    return () => {
      authListener?.subscription?.unsubscribe();
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (!userEmail) { setIsObserverTeam(false); return; }
    if (DEFAULT_OBSERVERS.includes(userEmail)) { setIsObserverTeam(true); return; }
    supabase.from("observer_team").select("email").eq("email", userEmail).maybeSingle()
      .then(({ data }) => setIsObserverTeam(Boolean(data)));
  }, [userEmail]);

  useEffect(() => {
    if (!userEmail || !messages.length) return;
    messages.forEach(async (m) => {
      if (m.file_url && !signedUrls[m.id]) {
        const { data } = await supabase.storage.from("deal-files").createSignedUrl(m.file_url, 3600);
        if (data?.signedUrl) {
          setSignedUrls((prev) => ({ ...prev, [m.id]: data.signedUrl }));
        }
      }
    });
  }, [messages, userEmail]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendDeviceAccessLink = async (e) => {
    e.preventDefault();
    const target = loginEmailInput.trim().toLowerCase();
    if (!target) return;

    const allowed = (deal?.allowed_emails || []).map((x) => String(x).toLowerCase().trim());
    const isAllowed = allowed.includes(target) || DEFAULT_OBSERVERS.includes(target);
    if (!isAllowed) {
      const { data: obs } = await supabase.from("observer_team").select("email").eq("email", target).maybeSingle();
      if (!obs) {
        alert("Access Denied: This email ID is not registered in this Deal Shield room.");
        return;
      }
    }

    if (roomId) {
      localStorage.setItem("deal_shield_pending_room", roomId);
      localStorage.setItem("deal_shield_pending_role", role);
    }

    setSendingLink(true);
    const redirectUrl = `${window.location.origin}${window.location.pathname}${roomId ? `?room=${roomId}&role=${role}` : ""}`;
    const { error } = await supabase.auth.signInWithOtp({
      email: target,
      options: { emailRedirectTo: redirectUrl }
    });
    setSendingLink(false);
    if (error) alert(error.message);
    else setLinkSent(true);
  };

  const switchAccount = async () => {
    await supabase.auth.signOut();
    setUserEmail("");
    setLinkSent(false);
  };

  const grantMemberAccess = async (e) => {
    e.preventDefault();
    const emailToAdd = newMemberEmail.trim().toLowerCase();
    if (!emailToAdd || !emailToAdd.includes("@")) return;
    const currentList = (deal?.allowed_emails || []).map((x) => String(x).toLowerCase().trim());
    if (currentList.includes(emailToAdd)) {
      alert("This email already has access.");
      return;
    }
    const updatedList = currentList.concat(emailToAdd);
    await supabase.from("deals").update({ allowed_emails: updatedList }).eq("id", roomId);
    setNewMemberEmail("");
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: "System",
      sender_name: "Urjitam Security",
      sender_email: userEmail,
      content: `Access granted to ${emailToAdd} by ${userEmail}`
    });
  };

  const partyAName = cleanName(deal?.customer_name, "Party A");
  const partyBName = cleanName(deal?.party_b_name, "Party B");

  const getSenderLabel = () => {
    if (isObserverTeam && role === "Observer") return "Urjitam Observer";
    if (userEmail === String(deal?.customer_email || "").toLowerCase().trim()) return partyAName;
    if (userEmail === String(deal?.party_b_email || "").toLowerCase().trim()) return partyBName;
    return userEmail.split("@")[0];
  };

  const getSenderRole = () => {
    if (isObserverTeam && role === "Observer") return "Observer";
    if (userEmail === String(deal?.customer_email || "").toLowerCase().trim()) return "Party A";
    if (userEmail === String(deal?.party_b_email || "").toLowerCase().trim()) return "Party B";
    return isObserverTeam ? "Observer" : "Member";
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!text.trim() || deal?.status !== "active") return;
    const msg = text;
    const quote = replyTo;
    setText("");
    setReplyTo(null);
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: getSenderRole(),
      sender_name: getSenderLabel(),
      sender_email: userEmail,
      content: msg,
      reply_to_id: quote ? quote.id : null,
      reply_sender: quote ? quote.sender_name : null,
      reply_preview: quote ? (quote.content || quote.file_name || "Media") : null
    });
    await supabase.from("deals").update({ last_active_at: new Date().toISOString() }).eq("id", roomId);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || deal?.status !== "active") return;
    setUploading(true);
    const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const filePath = `${roomId}/${safeName}`;

    const { error: uploadErr } = await supabase.storage.from("deal-files").upload(filePath, file);
    if (uploadErr) {
      alert("Upload failed: " + uploadErr.message);
      setUploading(false);
      return;
    }

    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: getSenderRole(),
      sender_name: getSenderLabel(),
      sender_email: userEmail,
      content: "",
      file_url: filePath,
      file_name: file.name,
      file_type: file.type
    });
    await supabase.from("deals").update({ last_active_at: new Date().toISOString() }).eq("id", roomId);
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const copyRoomLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const allowedEmails = (deal?.allowed_emails || []).map((x) => String(x).toLowerCase().trim());
  const hasRoomAccess =
    Boolean(userEmail) &&
    (allowedEmails.includes(userEmail) || DEFAULT_OBSERVERS.includes(userEmail) || isObserverTeam);
  const mediaMessages = messages.filter((m) => m.file_url);

  if (authLoading || (!deal && !errorMsg && roomId)) {
    return (
      <>
        <style>{CHAT_STYLES}</style>
        <div className="ds-center-screen">
          <div className="ds-card" style={{ textAlign: "center" }}>
            <p style={{ fontSize: "15px", color: "#94a3b8" }}>Verifying Deal Shield session...</p>
          </div>
        </div>
      </>
    );
  }

  if (!roomId || errorMsg) {
    return (
      <>
        <style>{CHAT_STYLES}</style>
        <div className="ds-center-screen">
          <div className="ds-card" style={{ textAlign: "center" }}>
            <h1 style={{ fontSize: "18px", color: "#f87171", marginBottom: "8px" }}>Room Unavailable</h1>
            <p style={{ fontSize: "13px", color: "#94a3b8" }}>{errorMsg || "Invalid or missing Deal Shield room link."}</p>
          </div>
        </div>
      </>
    );
  }

  if (!userEmail) {
    return (
      <>
        <style>{CHAT_STYLES}</style>
        <div className="ds-center-screen">
          <div className="ds-card">
            <span className="ds-badge">🛡️ Deal Shield Security</span>
            <h1 style={{ fontSize: "21px", fontWeight: 700, marginTop: "14px" }}>{deal?.title || "Protected Deal Room"}</h1>
            <p style={{ fontSize: "13px", color: "#94a3b8", marginTop: "6px", marginBottom: "20px" }}>
              Verify your registered email to unlock end-to-end logged communication.
            </p>

            {linkSent ? (
              <div style={{ background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.3)", borderRadius: "12px", padding: "14px" }}>
                <p style={{ fontSize: "14px", fontWeight: 600, color: "#6ee7b7" }}>Verification link sent!</p>
                <p style={{ fontSize: "12px", color: "#cbd5e1", marginTop: "4px" }}>
                  Check <strong>{loginEmailInput}</strong> and click the link to enter this room.
                </p>
                <button
                  type="button"
                  onClick={() => setLinkSent(false)}
                  style={{ background: "none", border: "none", color: "#34d399", fontSize: "12px", textDecoration: "underline", marginTop: "10px", cursor: "pointer" }}
                >
                  Use a different email
                </button>
              </div>
            ) : (
              <form onSubmit={sendDeviceAccessLink} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <input
                  type="email"
                  required
                  value={loginEmailInput}
                  onChange={(e) => setLoginEmailInput(e.target.value)}
                  placeholder="Enter your registered email..."
                  className="ds-input"
                />
                <button type="submit" disabled={sendingLink} className="ds-btn-primary">
                  {sendingLink ? "Sending Access Link..." : "Send Secure Access Link"}
                </button>
              </form>
            )}
          </div>
        </div>
      </>
    );
  }

  if (!hasRoomAccess) {
    return (
      <>
        <style>{CHAT_STYLES}</style>
        <div className="ds-center-screen">
          <div className="ds-card" style={{ textAlign: "center" }}>
            <h2 style={{ fontSize: "18px", color: "#f87171", marginBottom: "8px" }}>Access Restricted</h2>
            <p style={{ fontSize: "13px", color: "#94a3b8", marginBottom: "18px" }}>
              Signed in as <strong style={{ color: "#fff" }}>{userEmail}</strong>, which is not authorized for this Deal Shield room.
            </p>
            <button type="button" onClick={switchAccount} className="ds-chip-btn">
              Switch Email Account
            </button>
          </div>
        </div>
      </>
    );
  }

  const roomTitle = deal?.title || `Deal Room #${roomId.slice(0, 8)}`;

  return (
    <>
      <style>{CHAT_STYLES}</style>
      <div className="ds-shell">
        <header className="ds-header">
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
            <div className="ds-avatar">{roomTitle.slice(0, 1).toUpperCase()}</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <h1 style={{ fontSize: "15px", fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {roomTitle}
                </h1>
                <span style={{ fontSize: "11px", padding: "2px 8px", borderRadius: "999px", background: deal?.status === "active" ? "rgba(16,185,129,0.18)" : "#1e293b", color: deal?.status === "active" ? "#34d399" : "#fbbf24", border: "1px solid rgba(255,255,255,0.1)" }}>
                  {deal?.status === "active" ? "● Active" : deal?.status || "Pending"}
                </span>
              </div>
              <p style={{ fontSize: "12px", color: "#94a3b8", marginTop: "2px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {partyAName} &amp; {partyBName} • You: {getSenderLabel()}
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", position: "relative", flexShrink: 0 }}>
            <button type="button" onClick={() => { setShowMediaGallery(!showMediaGallery); setShowMembers(false); }} className="ds-chip-btn">
              📎 Files ({mediaMessages.length})
            </button>
            <button type="button" onClick={() => { setShowMembers(!showMembers); setShowMediaGallery(false); }} className="ds-chip-btn">
              👥 Members
            </button>
            <button type="button" onClick={() => setShareMenuOpen(!shareMenuOpen)} className="ds-chip-btn ds-chip-green">
              {copied ? "✓ Copied" : "Share ▾"}
            </button>

            {shareMenuOpen && (
              <div className="ds-menu">
                <button type="button" onClick={() => { copyRoomLink(); setShareMenuOpen(false); }} className="ds-menu-item">
                  🔗 Copy Room Invite Link
                </button>
                <button type="button" onClick={switchAccount} className="ds-menu-item" style={{ color: "#f87171" }}>
                  🚪 Sign Out ({maskEmail(userEmail)})
                </button>
              </div>
            )}
          </div>
        </header>

        {deal?.status !== "active" && (
          <div style={{ background: "rgba(245,158,11,0.15)", borderBottom: "1px solid rgba(245,158,11,0.35)", padding: "10px 18px", fontSize: "12px", color: "#fde68a", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
            <span>🔒 Room is locked ({deal?.status}). Messaging unlocks once activated.</span>
            {deal?.payment_link && (
              <a href={deal.payment_link} target="_blank" rel="noreferrer" style={{ background: "#f59e0b", color: "#090d16", fontWeight: 700, padding: "6px 12px", borderRadius: "8px", textDecoration: "none", flexShrink: 0 }}>
                Complete Payment
              </a>
            )}
          </div>
        )}

        {showMembers && (
          <div className="ds-drawer">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: "#94a3b8" }}>Authorized Room Members</span>
              <button type="button" onClick={() => setShowMembers(false)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: "12px" }}>✕ Close</button>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "10px" }}>
              {allowedEmails.map((em) => (
                <span key={em} style={{ fontSize: "12px", background: "#1e293b", border: "1px solid #334155", padding: "4px 10px", borderRadius: "999px", color: "#cbd5e1" }}>
                  {em}
                </span>
              ))}
            </div>
            <form onSubmit={grantMemberAccess} style={{ display: "flex", gap: "8px" }}>
              <input
                type="email"
                value={newMemberEmail}
                onChange={(e) => setNewMemberEmail(e.target.value)}
                placeholder="Add participant email..."
                className="ds-input"
                style={{ padding: "8px 12px", fontSize: "13px" }}
              />
              <button type="submit" className="ds-send-btn" style={{ height: "36px", fontSize: "12px" }}>
                + Grant Access
              </button>
            </form>
          </div>
        )}

        {showMediaGallery && (
          <div className="ds-drawer">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: "#94a3b8" }}>Shared Deal Files</span>
              <button type="button" onClick={() => setShowMediaGallery(false)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: "12px" }}>✕ Close</button>
            </div>
            {mediaMessages.length === 0 ? (
              <p style={{ fontSize: "12px", color: "#64748b" }}>No files uploaded in this room yet.</p>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "8px" }}>
                {mediaMessages.map((m) => (
                  <a
                    key={m.id}
                    href={signedUrls[m.id] || "#"}
                    target="_blank"
                    rel="noreferrer"
                    style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#111827", border: "1px solid #1e293b", padding: "8px 12px", borderRadius: "8px", textDecoration: "none", fontSize: "12px" }}
                  >
                    <span style={{ color: "#34d399", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.file_name || "Attachment"}</span>
                    <span style={{ color: "#64748b", marginLeft: "8px", flexShrink: 0 }}>{m.sender_name}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        <main className="ds-feed">
          {messages.length === 0 && (
            <div className="ds-system">🛡️ End-to-end Deal Shield logging is active. Start the conversation below.</div>
          )}

          {messages.map((m) => {
            if (m.sender_role === "System") {
              return (
                <div key={m.id} className="ds-system">
                  {m.content}
                </div>
              );
            }

            const isMine = String(m.sender_email || "").toLowerCase().trim() === userEmail;
            const fileLink = signedUrls[m.id];

            return (
              <div key={m.id} className={`ds-msg-row ${isMine ? "mine" : "theirs"}`}>
                <div className="ds-msg-meta">
                  <span>{m.sender_name} • {m.sender_role}</span>
                  <button
                    type="button"
                    onClick={() => setReplyTo(m)}
                    style={{ background: "none", border: "none", color: "#64748b", fontSize: "11px", cursor: "pointer" }}
                  >
                    ↩ Reply
                  </button>
                </div>

                <div className={`ds-bubble ${isMine ? "mine" : "theirs"}`}>
                  {m.reply_preview && (
                    <div className="ds-quote">
                      <strong style={{ display: "block", fontSize: "11px", color: "#6ee7b7" }}>{m.reply_sender}</strong>
                      <span style={{ opacity: 0.85 }}>{m.reply_preview}</span>
                    </div>
                  )}

                  {m.file_url && (
                    <div style={{ marginBottom: m.content ? "6px" : "0" }}>
                      {fileLink ? (
                        m.file_type?.startsWith("image/") ? (
                          <a href={fileLink} target="_blank" rel="noreferrer">
                            <img src={fileLink} alt={m.file_name} style={{ maxHeight: "240px", borderRadius: "10px", display: "block" }} />
                          </a>
                        ) : (
                          <a href={fileLink} target="_blank" rel="noreferrer" style={{ color: "#a7f3d0", fontWeight: 600, fontSize: "13px", textDecoration: "underline" }}>
                            📎 {m.file_name || "Download File"}
                          </a>
                        )
                      ) : (
                        <span style={{ fontSize: "12px", opacity: 0.75 }}>Loading attachment...</span>
                      )}
                    </div>
                  )}

                  {m.content && <p style={{ whiteSpace: "pre-wrap" }}>{m.content}</p>}
                  <span className="ds-time">{formatTime(m.created_at)}</span>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </main>

        <footer className="ds-footer">
          {replyTo && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#0b1120", border: "1px solid #1e293b", borderRadius: "10px", padding: "7px 12px", marginBottom: "8px", fontSize: "12px" }}>
              <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                <span style={{ color: "#34d399", fontWeight: 600 }}>Replying to {replyTo.sender_name}: </span>
                <span style={{ color: "#94a3b8" }}>{replyTo.content || replyTo.file_name || "Media"}</span>
              </div>
              <button type="button" onClick={() => setReplyTo(null)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", marginLeft: "10px" }}>
                ✕
              </button>
            </div>
          )}

          <form onSubmit={sendMessage} className="ds-composer">
            <input ref={fileInputRef} type="file" onChange={handleFileUpload} style={{ display: "none" }} />
            <button
              type="button"
              disabled={uploading || deal?.status !== "active"}
              onClick={() => fileInputRef.current?.click()}
              title="Attach file"
              className="ds-icon-btn"
            >
              {uploading ? "⏳" : "📎"}
            </button>

            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={deal?.status !== "active"}
              placeholder={deal?.status === "active" ? "Type a verified message..." : "Room locked until active"}
              className="ds-input"
              style={{ height: "42px" }}
            />

            <button
              type="submit"
              disabled={!text.trim() || deal?.status !== "active"}
              className="ds-send-btn"
            >
              Send ➤
            </button>
          </form>
        </footer>
      </div>
    </>
  );
}
