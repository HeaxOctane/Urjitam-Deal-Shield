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
    const id = params.get("room");
    const r = params.get("role") || "Guest";
    const paidRedirect = params.get("razorpay_payment_link_status") === "paid";
    setRoomId(id);
    setRole(r);

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUserEmail(session?.user?.email?.toLowerCase().trim() || "");
      setAuthLoading(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_e, session) => {
      setUserEmail(session?.user?.email?.toLowerCase().trim() || "");
      setAuthLoading(false);
    });

    if (!id) return () => authListener?.subscription?.unsubscribe();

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

    setSendingLink(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: target,
      options: { emailRedirectTo: window.location.href }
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
    const safeName = Date.now() + "_" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${roomId}/${safeName}`;
    const { error } = await supabase.storage.from("deal-files").upload(filePath, file);
    if (error) {
      alert("Upload failed: " + error.message);
      setUploading(false);
      return;
    }
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: getSenderRole(),
      sender_name: getSenderLabel(),
      sender_email: userEmail,
      content: file.name,
      file_url: filePath,
      file_name: file.name,
      file_type: file.type || "application/octet-stream"
    });
    setUploading(false);
    e.target.value = "";
  };

  const downloadChatBackup = () => {
    const lines = [
      `URJITAM DEAL SHIELD — VERIFIED CHAT BACKUP`,
      `Project: ${deal.project_name}`,
      `Room ID: ${roomId}`,
      `Status: ${deal.status.toUpperCase()}`,
      `Party A: ${deal.customer_name} (${deal.customer_email})`,
      `Party B: ${deal.party_b_name} (${deal.party_b_email})`,
      `Authorized Members: ${(deal.allowed_emails || []).join(", ")}`,
      `Exported By: ${userEmail} on ${new Date().toLocaleString()}`,
      `------------------------------------------------------------`,
      ...messages.map((m) => {
        const time = new Date(m.created_at).toLocaleString();
        const replyTag = m.reply_preview ? ` [Replying to ${m.reply_sender}: "${m.reply_preview}"]` : "";
        const mediaTag = m.file_name ? ` [Attachment: ${m.file_name}]` : "";
return [${time}] ${m.sender_name} (${m.sender_role}):${replyTag}${mediaTag} ${m.content};
})
];
const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
const url = URL.createObjectURL(blob);
const a = document.createElement("a");
a.href = url;
a.download = Urjitam_Deal_Backup_${deal.project_name.replace(/[^a-zA-Z0-9]/g, "_")}.txt;
a.click();
};
const closeDeal = async () => {
if (!confirm("Close this deal permanently? Chat will lock.")) return;
await supabase.from("deals").update({ status: "closed" }).eq("id", roomId);
};
if (!roomId) {
return (
<div style={{ maxWidth: 750, margin: "40px auto", padding: 24, fontFamily: "sans-serif", lineHeight: 1.6, color: "#222" }}>
🛡️ Urjitam Deal Shield
Verified third-party project coordination and observer-monitored deal rooms for businesses and service providers across India.
<a href="/new" style={{ display: "inline-block", padding: "12px 24px", background: "#0070f3", color: "#fff", textDecoration: "none", borderRadius: 6, fontWeight: "bold", margin: "12px 0" }}>
Start a New Protected Deal →

Service Fee Schedule (INR)
Project Value up to ₹200: ₹49 | Up to ₹500: ₹99 | Up to ₹2,500: ₹499 | Up to ₹7,500: ₹1,199 | Up to ₹12,500: ₹1,499 | Up to ₹17,500: ₹1,799 | Up to ₹22,500: ₹1,999 | Up to ₹35,000: ₹2,199 | Up to ₹75,000: ₹2,499 | Up to ₹1,25,000: ₹2,999 | Up to ₹2,50,000: ₹4,999 | Above ₹2,50,000: 2% of project value.
<hr style={{ margin: "24px 0" }} />
Terms & Conditions
Urjitam Deal Shield provides a digital project communication room with observer oversight. Both parties agree to share accurate project details and conduct communication professionally within the assigned room. Rooms inactive for 15 days are automatically paused.
Privacy Policy
We collect party names, email addresses, phone numbers, organization names, and city details solely to create project rooms, process payments via Razorpay, and send deal notifications. We never sell user data to third parties. Closed room records are deleted after 30 days.
Cancellation & Refund Policy
Deal shield facilitation fees are non-refundable once the private project room is generated and invitation links are dispatched to both parties. For duplicate payments or technical billing errors, contact support within 48 hours for a full refund processed within 5–7 business days.
Contact Us
| Pune, Maharashtra, India

Email: YOUR_EMAIL@gmail.com | Phone: +91-YOUR_PHONE
);
}
if (errorMsg) return <div style={{ padding: 40, fontFamily: "sans-serif", color: "#b91c1c" }}>Error: {errorMsg};
if (!deal || authLoading) return <div style={{ padding: 40, fontFamily: "sans-serif" }}>Checking Room Security...;
const allowedList = (deal.allowed_emails || []).map((x) => String(x).toLowerCase().trim());
const isAuthorized = Boolean(userEmail && (allowedList.includes(userEmail) || isObserverTeam));
if (!isAuthorized) {
return (
<div style={{ maxWidth: 440, margin: "60px auto", padding: 28, background: "#fff", border: "1px solid #cbd5e1", borderRadius: 12, fontFamily: "sans-serif" }}>
<div style={{ fontSize: 12, fontWeight: "bold", color: "#0f172a", marginBottom: 4 }}>🔒 URJITAM DEAL SHIELD SECURITY
<h3 style={{ margin: "0 0 8px" }}>{deal.project_name}
Access is strictly restricted to registered email IDs logged into this device ({maskEmail(deal.customer_email)}, {maskEmail(deal.party_b_email)}, or authorized members). No password or OTP allowed.
{userEmail && (
<div style={{ padding: 12, marginBottom: 14, background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, fontSize: 13, color: "#991b1b" }}>
Access Denied: Logged in as {userEmail}, which is not authorized for this room.
<div style={{ marginTop: 8 }}>
<button onClick={switchAccount} style={{ padding: "6px 10px", fontSize: 12, background: "#991b1b", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer" }}>
Use Different Email



)}
{!linkSent ? (

<input
type="email"
required
placeholder="Enter your registered email ID"
value={loginEmailInput}
onChange={(e) => setLoginEmailInput(e.target.value)}
style={{ width: "100%", padding: 11, marginBottom: 10, boxSizing: "border-box", border: "1px solid #cbd5e1", borderRadius: 6 }}
/>
<button
type="submit"
disabled={sendingLink}
style={{ width: "100%", padding: 12, background: "#0f172a", color: "#fff", border: "none", borderRadius: 6, fontWeight: "bold", cursor: "pointer" }}
>
{sendingLink ? "Sending Access Link..." : "Verify via Device Mail App (1-Tap Link)"}


) : (
<div style={{ padding: 14, background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 8, fontSize: 13, color: "#166534" }}>
✓ Access Link Sent! Open your Mail app on this device (logged into {loginEmailInput}) and tap the link to enter the room immediately.

)}

);
}
const partyBLink = ${window.location.origin}?room=${roomId}&role=PartyB;
const inviteMsg = Hi ${partyBName}, join our monitored Urjitam Deal Shield Chat Room for "${deal.project_name}":\n${partyBLink};
const mediaMessages = messages.filter((m) => m.file_url);
const waHref = ["https:/", "whatsapp.com", "send?text=" + encodeURIComponent(inviteMsg)].join("/");
const tgHref = ["https:/", "t.me", "share", "url?url=" + encodeURIComponent(partyBLink) + "&text=" + encodeURIComponent(inviteMsg)].join("/");
const mailHref = "mailto:?subject=" + encodeURIComponent(deal.project_name) + "&body=" + encodeURIComponent(inviteMsg);
return (
<div style={{ maxWidth: 780, margin: "12px auto", background: "#fff", border: "1px solid #cbd5e1", borderRadius: 10, display: "flex", flexDirection: "column", height: "94vh", fontFamily: "sans-serif" }}>
<div style={{ padding: 12, borderBottom: "1px solid #ddd", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#f8fafc", flexWrap: "wrap", gap: 8 }}>

{deal.project_name}{" "}
<span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 12, background: deal.status === "active" ? "#dcfce7" : "#fee2e2", color: deal.status === "active" ? "#166534" : "#991b1b" }}>
{deal.status.toUpperCase()}

<div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
{getSenderLabel()} ({getSenderRole()}) • {userEmail}


<div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
{isObserverTeam && (
<a href="/observer" style={{ padding: "6px 10px", fontSize: 12, background: "#0f172a", color: "#fff", borderRadius: 6, textDecoration: "none", fontWeight: "bold" }}>
All Rooms

)}
<button onClick={() => setShowMembers(!showMembers)} style={{ padding: "6px 10px", fontSize: 12, background: "#e2e8f0", border: "none", borderRadius: 6, cursor: "pointer", fontWeight: "bold" }}>
👥 Members ({allowedList.length})

<button onClick={() => setShowMediaGallery(!showMediaGallery)} style={{ padding: "6px 10px", fontSize: 12, background: "#e2e8f0", border: "none", borderRadius: 6, cursor: "pointer", fontWeight: "bold" }}>
🖼️ Media ({mediaMessages.length})

<button onClick={downloadChatBackup} style={{ padding: "6px 10px", fontSize: 12, background: "#0284c7", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer", fontWeight: "bold" }}>
💾 Backup

{deal.status === "active" && (
<button onClick={closeDeal} style={{ padding: "6px 10px", fontSize: 12, background: "#dc2626", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer" }}>
Close Deal

)}

{deal.status === "active" && userEmail === String(deal.customer_email || "").toLowerCase().trim() && (
<div style={{ padding: "10px 14px", background: "#eff6ff", borderBottom: "1px solid #bfdbfe", display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: "space-between" }}>
<span style={{ fontSize: 12, color: "#1e3a8a" }}>
Instructions: Copy link and share with {partyBName} to access your Deal Shield Chat.

<div style={{ display: "flex", gap: 6 }}>
<button onClick={() => { navigator.clipboard.writeText(partyBLink); setCopied(true); setTimeout(() => setCopied(false), 3000); }}
style={{ padding: "6px 12px", fontSize: 12, fontWeight: "bold", background: "#0f172a", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer" }}>
{copied ? "✓ Copied" : "📋 Copy Link"}

<button onClick={async () => {
if (navigator.share) { try { await navigator.share({ title: deal.project_name, text: inviteMsg, url: partyBLink }); return; } catch {} }
setShareMenuOpen(!shareMenuOpen);
}} style={{ padding: "6px 12px", fontSize: 12, fontWeight: "bold", background: "#16a34a", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer" }}>
📤 Share Room Link


{shareMenuOpen && (
<div style={{ width: "100%", display: "flex", gap: 8, marginTop: 4 }}>
<a href={waHref} target="_blank" rel="noreferrer" style={{ padding: "5px 10px", fontSize: 12, background: "#25D366", color: "#fff", borderRadius: 5, textDecoration: "none" }}>WhatsApp
<a href={tgHref} target="_blank" rel="noreferrer" style={{ padding: "5px 10px", fontSize: 12, background: "#0088cc", color: "#fff", borderRadius: 5, textDecoration: "none" }}>Telegram
<a href={mailHref} style={{ padding: "5px 10px", fontSize: 12, background: "#334155", color: "#fff", borderRadius: 5, textDecoration: "none" }}>Email

)}

)}
{showMembers && (
<div style={{ padding: 12, background: "#f1f5f9", borderBottom: "1px solid #cbd5e1", fontSize: 13 }}>
<div style={{ fontWeight: "bold", marginBottom: 6 }}>Authorized Group Members ({allowedList.length} + Urjitam Observer):
<div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
{allowedList.map((em) => (
<span key={em} style={{ padding: "3px 8px", background: "#fff", border: "1px solid #cbd5e1", borderRadius: 12, fontSize: 12 }}>{em}
))}

{deal.status === "active" && (
<form onSubmit={grantMemberAccess} style={{ display: "flex", gap: 6 }}>
<input
type="email"
placeholder="Grant access to new email ID..."
value={newMemberEmail}
onChange={(e) => setNewMemberEmail(e.target.value)}
style={{ flex: 1, padding: "7px 10px", border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 12 }}
/>
<button type="submit" style={{ padding: "7px 12px", background: "#0f172a", color: "#fff", border: "none", borderRadius: 6, fontSize: 12, fontWeight: "bold", cursor: "pointer" }}>
+ Grant Access


)}

)}
{showMediaGallery && (
<div style={{ padding: 12, background: "#f8fafc", borderBottom: "1px solid #cbd5e1", maxHeight: 190, overflowY: "auto" }}>
<div style={{ fontWeight: "bold", fontSize: 13, marginBottom: 8 }}>Shared Media & Documents ({mediaMessages.length})
{mediaMessages.length === 0 ? (
<div style={{ fontSize: 12, color: "#64748b" }}>No media shared yet.
) : (
<div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
{mediaMessages.map((m) => (
<a key={m.id} href={signedUrls[m.id] || "#"} target="_blank" rel="noreferrer"
style={{ padding: "6px 10px", background: "#fff", border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 12, textDecoration: "none", color: "#0f172a" }}>
📎 {m.file_name} ({m.sender_name})

))}

)}

)}
<div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
{messages.map((m) => {
const isMine = m.sender_email === userEmail;
const fileUrl = signedUrls[m.id];
return (
<div key={m.id} style={{ marginBottom: 12, textAlign: isMine ? "right" : "left" }}>
<div style={{ fontSize: 11, color: "#64748b", marginBottom: 2 }}>
{m.sender_name} • {m.sender_role} •{" "}
<button onClick={() => setReplyTo(m)} style={{ background: "none", border: "none", color: "#0284c7", cursor: "pointer", fontSize: 11, padding: 0 }}>
Reply


<div style={{ display: "inline-block", padding: "8px 12px", borderRadius: 8, background: isMine ? "#0070f3" : "#f1f5f9", color: isMine ? "#fff" : "#0f172a", maxWidth: "78%", textAlign: "left" }}>
{m.reply_preview && (
<div style={{ fontSize: 11, padding: "4px 8px", marginBottom: 6, borderLeft: "3px solid #94a3b8", background: "rgba(0,0,0,0.08)", borderRadius: 4 }}>
{m.reply_sender}: {m.reply_preview}

)}
{m.file_url && fileUrl && m.file_type?.startsWith("image/") && (
<img src={fileUrl} alt={m.file_name} style={{ maxWidth: "100%", maxHeight: 220, borderRadius: 6, display: "block", marginBottom: 4 }} />
)}
{m.file_url && fileUrl && m.file_type?.startsWith("video/") && (
)}
{m.file_url && fileUrl && !m.file_type?.startsWith("image/") && !m.file_type?.startsWith("video/") && (
<a href={fileUrl} target="_blank" rel="noreferrer" style={{ color: isMine ? "#fff" : "#0284c7", fontWeight: "bold", textDecoration: "underline", display: "block" }}>
📄 {m.file_name}

)}
{!m.file_url && {m.content}}


);
})}

{replyTo && (
<div style={{ padding: "6px 12px", background: "#f1f5f9", borderTop: "1px solid #cbd5e1", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12 }}>
Replying to {replyTo.sender_name}: "{(replyTo.content || replyTo.file_name || "").slice(0, 60)}"
<button onClick={() => setReplyTo(null)} style={{ background: "none", border: "none", fontWeight: "bold", cursor: "pointer" }}>✕

)}
{deal.status === "active" ? (
<form onSubmit={sendMessage} style={{ display: "flex", borderTop: "1px solid #ddd", padding: 10, gap: 6, alignItems: "center" }}>
<input ref={fileInputRef} type="file" accept="image/,video/,.pdf,.doc,.docx" onChange={handleFileUpload} style={{ display: "none" }} />
<button type="button" disabled={uploading} onClick={() => fileInputRef.current?.click()}
style={{ padding: "10px 12px", background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: 6, cursor: "pointer", fontWeight: "bold" }}>
{uploading ? "⏳" : "📎"}

<input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message..."
style={{ flex: 1, padding: 10, border: "1px solid #cbd5e1", borderRadius: 6 }} />
<button type="submit" style={{ padding: "10px 18px", background: "#0070f3", color: "#fff", border: "none", borderRadius: 6, fontWeight: "bold", cursor: "pointer" }}>
Send


) : (
<div style={{ padding: 14, textAlign: "center", background: "#fff3cd", color: "#856404", fontWeight: "bold", fontSize: 13 }}>
This chat is {deal.status}. Click "💾 Backup" above to download the permanent transcript.

)}

);
