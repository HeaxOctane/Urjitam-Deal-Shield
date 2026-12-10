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

function parseMessagePayload(rawContent) {
  const txt = String(rawContent || "");
  if (txt.startsWith("[REPLY_JSON]")) {
    const nlIdx = txt.indexOf("\n");
    if (nlIdx !== -1) {
      try {
        const meta = JSON.parse(txt.slice(12, nlIdx));
        return { replyTo: meta, body: txt.slice(nlIdx + 1) };
      } catch (_e) {
        return { replyTo: null, body: txt };
      }
    }
  }
  return { replyTo: null, body: txt };
}

export default function DealShieldRoom() {
  const [roomId, setRoomId] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [loginInput, setLoginInput] = useState("");
  const [linkSent, setLinkSent] = useState(false);
  const [sendingLink, setSendingLink] = useState(false);

  const [theme, setTheme] = useState("dark");
  const [deal, setDeal] = useState(null);
  const [dealLoading, setDealLoading] = useState(false);
  const [messages, setMessages] = useState([]);
  const [isObserver, setIsObserver] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [partyAName, setPartyAName] = useState("");
  const [partyBName, setPartyBName] = useState("");
  const [partyBEmail, setPartyBEmail] = useState("");
  const [creatingRoom, setCreatingRoom] = useState(false);

  const [msgText, setMsgText] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [replyingTo, setReplyingTo] = useState(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);

  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [ticketCompany, setTicketCompany] = useState("");
  const [ticketPhone, setTicketPhone] = useState("");
    const [ticketQuery, setTicketQuery] = useState("");
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [resolvedBannerText, setResolvedBannerText] = useState("");
  const [backupConfirmModal, setBackupConfirmModal] = useState(false);

  const chatBottomRef = useRef(null);
  const fileInputRef = useRef(null);
  const msgInputRef = useRef(null);
  const msgRefs = useRef({});
  useEffect(() => {
    const saved = localStorage.getItem("ds_theme_mode");
    if (saved === "light" || saved === "dark") {
      setTheme(saved);
    } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) {
      setTheme("light");
    } else {
      setTheme("dark");
    }

    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const handleSystemTheme = (e) => {
      if (!localStorage.getItem("ds_theme_mode")) {
        setTheme(e.matches ? "light" : "dark");
      }
    };
    mq.addEventListener?.("change", handleSystemTheme);
    return () => mq.removeEventListener?.("change", handleSystemTheme);
  }, []);

  const toggleThemeMode = (nextMode) => {
    setTheme(nextMode);
    localStorage.setItem("ds_theme_mode", nextMode);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rId = params.get("room")?.trim() || "";
    const code = params.get("code");
    setRoomId(rId);
    if (rId) document.title = `Room ${rId} • Urjitam Deal Shield`;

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
              setResolvedBannerText("✅ Your support ticket has been resolved by Urjitam Deal Shield Team.");
              alert("✅ Your support ticket has been resolved by Urjitam Deal Shield Team.");
            }
          }
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [roomId, userEmail]);
  const activePinnedMessage = (() => {
    let latestPin = null;
    for (const m of messages) {
      const txt = String(m.content || "");
      if (txt.startsWith("[UNPIN_MSG]")) {
        latestPin = null;
      } else if (txt.startsWith("[PIN_MSG]")) {
        try {
          latestPin = JSON.parse(txt.slice(9));
        } catch (_e) {}
      }
    }
    return latestPin;
  })();

  const handlePinMessage = async (msgObj, cleanBody) => {
    if (!roomId) return;
    const pinPayload = {
      id: msgObj.id,
      sender: msgObj.sender_name || msgObj.sender_email || "Participant",
      snippet: (cleanBody || (msgObj.file_name ? `📎 ${msgObj.file_name}` : "Message")).slice(0, 120)
    };
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: "System",
      sender_name: getSenderDisplayName(),
      sender_email: userEmail,
      content: `[PIN_MSG]${JSON.stringify(pinPayload)}`
    });
  };

  const handleUnpinMessage = async () => {
    if (!roomId) return;
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: "System",
      sender_name: getSenderDisplayName(),
      sender_email: userEmail,
      content: "[UNPIN_MSG]"
    });
  };

  const jumpToMessage = (targetId) => {
    const el = msgRefs.current[targetId];
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedMsgId(targetId);
    setTimeout(() => setHighlightedMsgId(null), 1800);
  };

  const startReplyTo = (msgObj, cleanBody) => {
    setReplyingTo({
      id: msgObj.id,
      sender: msgObj.sender_name || msgObj.sender_email || "Participant",
      snippet: (cleanBody || (msgObj.file_name ? `📎 ${msgObj.file_name}` : "Attachment")).slice(0, 110)
    });
    msgInputRef.current?.focus();
  };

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
      content: `🛡️ Room ${data.id} initialized. All messages and uploaded files are timestamped for audit protection.`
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
      const { error: upErr } = await supabase.storage.from("deal-files").upload(path, selectedFile);
      if (upErr) {
        alert("File upload failed: " + upErr.message);
        setSendingMsg(false);
        return;
      }
      const { data: pubData } = supabase.storage.from("deal-files").getPublicUrl(path);
      uploadedUrl = pubData?.publicUrl || "";
      uploadedName = selectedFile.name;
    }

    const finalContent = replyingTo
      ? `[REPLY_JSON]${JSON.stringify(replyingTo)}\n${msgText.trim()}`
      : msgText.trim();

    const { error } = await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: getSenderRoleLabel(),
      sender_name: getSenderDisplayName(),
      sender_email: userEmail,
      content: finalContent,
      file_name: uploadedName || null,
      file_url: uploadedUrl || null
    });

    if (error) {
      alert("Failed to send message: " + error.message);
    } else {
      setMsgText("");
      setSelectedFile(null);
      setReplyingTo(null);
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
    alert("✅ Support ticket has been raised will get resolved shortly by Urjitam Deal Shield Team");
  };

   const copyRoomLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/?room=${roomId}`);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const downloadChatRoomBackup = () => {
    const visibleMsgs = messages.filter((m) => {
      const raw = String(m.content || "");
      return !raw.startsWith("[PIN_MSG]") && !raw.startsWith("[UNPIN_MSG]");
    });

    const rowsHtml = visibleMsgs.map((m) => {
      const { replyTo, body } = parseMessagePayload(m.content);
      const replyHtml = replyTo
        ? `<div style="background:#f1f5f9;border-left:3px solid #2563eb;padding:4px 8px;margin-top:4px;font-size:12px;color:#334155;">↩ <strong>${replyTo.sender}:</strong> ${replyTo.snippet}</div>`
        : "";
      return `
        <div style="border-bottom:1px solid #e2e8f0;padding:10px 0;">
          <div style="font-size:12px;color:#475569;"><strong>${m.sender_name || m.sender_email || "User"}</strong> (${m.sender_role}) • ${formatDateTime(m.created_at)}</div>
          ${replyHtml}
          <div style="font-size:14px;color:#0f172a;margin-top:4px;white-space:pre-wrap;">${body}</div>
          ${m.file_name ? `<div style="font-size:12px;color:#2563eb;margin-top:4px;">📎 Attachment: ${m.file_name} (${m.file_url || ""})</div>` : ""}
        </div>
      `;
    }).join("");

    const htmlDoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Deal Shield Chat Backup - ${roomId}</title></head>
      <body style="font-family:Arial,sans-serif;max-width:800px;margin:30px auto;padding:20px;color:#0f172a;">
        <h2 style="color:#1d4ed8;margin-bottom:4px;">🛡️ Urjitam Deal Shield — Official Chat Room Backup</h2>
        <p style="font-size:13px;color:#475569;"><strong>Room ID:</strong> ${roomId} | <strong>Status:</strong> ${String(deal?.status || "pending").toUpperCase()}</p>
        <p style="font-size:13px;color:#475569;"><strong>Backup Generated:</strong> ${formatDateTime(new Date().toISOString())} by ${userEmail}</p>
        <p style="font-size:13px;color:#475569;"><strong>Party A:</strong> ${deal?.customer_name || ""} (${deal?.customer_email || ""}) | <strong>Party B:</strong> ${deal?.party_b_name || ""} (${deal?.party_b_email || ""})</p>
        <hr style="margin:18px 0;border:none;border-top:2px solid #1d4ed8;" />
        ${rowsHtml || "<p>No messages recorded in this room.</p>"}
      </body></html>`;

    const blob = new Blob([htmlDoc], { type: "text/html" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `DealShield_${roomId}_ChatBackup.html`;
    a.click();
  };

  const isLight = theme === "light";

  const THEME_STYLES = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      height: 100%;
      width: 100%;
      background: ${isLight ? "#f1f5f9" : "#060e21"};
      color: ${isLight ? "#0f172a" : "#f1f5f9"};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .ds-full-room {
      height: 100dvh;
      width: 100%;
      display: flex;
      flex-direction: column;
      background: ${isLight ? "#ffffff" : "#081229"};
    }
    .ds-header {
      background: ${isLight
        ? "linear-gradient(135deg, #1e3a8a 0%, #2563eb 75%, #0284c7 100%)"
        : "linear-gradient(135deg, #0b2254 0%, #1d4ed8 75%, #0284c7 100%)"};
      color: #ffffff;
      padding: 14px 24px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      border-bottom: 1px solid ${isLight ? "#cbd5e1" : "#2d5599"};
      flex-shrink: 0;
    }
    .ds-subbar {
      background: ${isLight ? "#f8fafc" : "#0b1833"};
      padding: 8px 24px;
      border-bottom: 1px solid ${isLight ? "#e2e8f0" : "#1e3a6e"};
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      font-size: 12px;
      color: ${isLight ? "#475569" : "#94a3b8"};
      flex-shrink: 0;
    }
    .ds-pin-bar {
      background: ${isLight ? "#eff6ff" : "rgba(37, 99, 235, 0.16)"};
      border-bottom: 1px solid ${isLight ? "#bfdbfe" : "#2d5599"};
      padding: 9px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 12px;
      color: ${isLight ? "#1e3a8a" : "#dbeafe"};
      cursor: pointer;
      flex-shrink: 0;
    }
    .ds-chat-stream {
      flex: 1;
      width: 100%;
      padding: 20px 28px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      overflow-y: auto;
      background: ${isLight ? "#f1f5f9" : "radial-gradient(circle at top, #0c1b3b 0%, #071126 100%)"};
    }
    .ds-composer {
      background: ${isLight ? "#ffffff" : "#0b1833"};
      border-top: 1px solid ${isLight ? "#cbd5e1" : "#1e3a6e"};
      padding: 12px 24px;
      flex-shrink: 0;
    }
    .ds-card {
      background: ${isLight ? "#ffffff" : "#0b1833"};
      border: 1px solid ${isLight ? "#cbd5e1" : "#1e3a6e"};
      border-radius: 18px;
      padding: 26px;
      box-shadow: ${isLight ? "0 12px 30px rgba(15, 23, 42, 0.08)" : "0 20px 50px rgba(2, 8, 23, 0.75)"};
    }
    .ds-input {
      width: 100%;
      background: ${isLight ? "#f8fafc" : "#071126"};
      border: 1.5px solid ${isLight ? "#cbd5e1" : "#2d5599"};
      color: ${isLight ? "#0f172a" : "#f8fafc"};
      padding: 11px 14px;
      border-radius: 11px;
      font-size: 14px;
      outline: none;
    }
    .ds-input:focus {
      border-color: #2563eb;
      box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.16);
    }
    .ds-btn {
      background: ${isLight ? "#f1f5f9" : "#163163"};
      border: 1px solid ${isLight ? "#cbd5e1" : "#2d5599"};
      color: ${isLight ? "#1e293b" : "#e0f2fe"};
      padding: 8px 13px;
      border-radius: 10px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      text-decoration: none;
    }
    .ds-btn:hover { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .ds-hdr-btn {
      background: rgba(255, 255, 255, 0.14);
      border: 1px solid rgba(255, 255, 255, 0.28);
      color: #ffffff;
      padding: 7px 12px;
      border-radius: 9px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .ds-hdr-btn:hover { background: rgba(255, 255, 255, 0.26); }
    .ds-btn-primary { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .ds-btn-ticket { background: #dc2626; border-color: #f87171; color: #ffffff; }
    .ds-btn-ticket:hover { background: #b91c1c; }
    .ds-msg {
      max-width: 68%;
      padding: 11px 15px;
      border-radius: 14px;
      font-size: 14px;
      line-height: 1.5;
      word-break: break-word;
      transition: box-shadow 0.25s, transform 0.2s;
    }
    @media (max-width: 720px) {
      .ds-msg { max-width: 88%; }
      .ds-header, .ds-subbar, .ds-pin-bar, .ds-chat-stream, .ds-composer { padding-left: 14px; padding-right: 14px; }
    }
    .ds-msg.mine {
      align-self: flex-end;
      background: ${isLight ? "#2563eb" : "#1d4ed8"};
      border: 1px solid ${isLight ? "#1d4ed8" : "#3b82f6"};
      color: #ffffff;
      border-bottom-right-radius: 4px;
    }
    .ds-msg.other {
      align-self: flex-start;
      background: ${isLight ? "#ffffff" : "#0f2147"};
      border: 1px solid ${isLight ? "#cbd5e1" : "#264885"};
      color: ${isLight ? "#0f172a" : "#f1f5f9"};
      border-bottom-left-radius: 4px;
      box-shadow: ${isLight ? "0 2px 6px rgba(15,23,42,0.05)" : "none"};
    }
    .ds-msg.system {
      align-self: center;
      max-width: 86%;
      background: ${isLight ? "#e0f2fe" : "rgba(56, 189, 248, 0.12)"};
      border: 1px solid ${isLight ? "#7dd3fc" : "rgba(56, 189, 248, 0.35)"};
      color: ${isLight ? "#0369a1" : "#bae6fd"};
      font-size: 12px;
      text-align: center;
    }
    .ds-msg.resolved {
      align-self: center;
      max-width: 86%;
      background: ${isLight ? "#dcfce7" : "rgba(16, 185, 129, 0.2)"};
      border: 1.5px solid #10b981;
      color: ${isLight ? "#15803d" : "#6ee7b7"};
      font-size: 13px;
      font-weight: 700;
      text-align: center;
    }
    .ds-msg.flash {
      box-shadow: 0 0 0 3px #f59e0b, 0 0 24px rgba(245, 158, 11, 0.45);
    }
    .ds-quote-box {
      background: rgba(0, 0, 0, 0.16);
      border-left: 3px solid #38bdf8;
      padding: 6px 10px;
      border-radius: 6px;
      margin-bottom: 6px;
      font-size: 12px;
      cursor: pointer;
    }
    .ds-msg.other .ds-quote-box {
      background: ${isLight ? "#f1f5f9" : "rgba(6, 14, 33, 0.45)"};
      border-left-color: #2563eb;
    }
    .ds-msg-actions {
      display: flex;
      gap: 8px;
      margin-top: 6px;
      opacity: 0.78;
      font-size: 11px;
    }
    .ds-msg-action-btn {
      background: none;
      border: none;
      color: inherit;
      cursor: pointer;
      font-size: 11px;
      font-weight: 600;
      padding: 0;
    }
    .ds-msg-action-btn:hover { text-decoration: underline; opacity: 1; }
  `;
  if (authLoading) {
    return (
      <div style={{ minHeight: "100vh", background: isLight ? "#f1f5f9" : "#060e21", color: isLight ? "#1d4ed8" : "#93c5fd", display: "flex", alignItems: "center", justifyContent: "center" }}>
        Initializing Urjitam Deal Shield...
      </div>
    );
  }

  if (!userEmail) {
    return (
      <>
        <style>{THEME_STYLES}</style>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div className="ds-card" style={{ width: "100%", maxWidth: 420 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#2563eb", textTransform: "uppercase" }}>🛡️ Urjitam Deal Shield</span>
              <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="ds-btn">
                {isLight ? "🌙 Dark" : "☀️ Light"}
              </button>
            </div>
            <h2 style={{ fontSize: 20, marginBottom: 8 }}>Secure Deal Room Verification</h2>
            <p style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8", marginBottom: 16 }}>
              Enter your email address to receive an instant verification link to enter{roomId ? ` Room ${roomId}` : " or create a Deal Room"}.
            </p>
            {linkSent ? (
              <div style={{ background: "rgba(16,185,129,0.16)", border: "1px solid #10b981", borderRadius: 12, padding: 14, color: isLight ? "#15803d" : "#6ee7b7", fontSize: 13 }}>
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
        <style>{THEME_STYLES}</style>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div className="ds-card" style={{ width: "100%", maxWidth: 520 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, gap: 8 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#2563eb", textTransform: "uppercase" }}>🛡️ Urjitam Deal Shield</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="ds-btn">
                  {isLight ? "🌙 Dark" : "☀️ Light"}
                </button>
                <button onClick={() => supabase.auth.signOut()} className="ds-btn">Sign Out</button>
              </div>
            </div>
            <h2 style={{ fontSize: 21, marginBottom: 6 }}>Create New Protected Deal Room</h2>
            <p style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8", marginBottom: 18 }}>
              Signed in as <strong>{userEmail}</strong>. Start a timestamped room and invite the counterparty.
            </p>
            <form onSubmit={handleCreateRoom} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, color: isLight ? "#334155" : "#93c5fd", display: "block", marginBottom: 4 }}>Deal / Transaction Reference *</label>
                <input type="text" required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g., Supply Agreement — Batch #402" className="ds-input" />
              </div>
              <div>
                <label style={{ fontSize: 12, color: isLight ? "#334155" : "#93c5fd", display: "block", marginBottom: 4 }}>Your Name / Company (Party A)</label>
                <input type="text" value={partyAName} onChange={(e) => setPartyAName(e.target.value)} placeholder="Your name or company..." className="ds-input" />
              </div>
              <div>
                <label style={{ fontSize: 12, color: isLight ? "#334155" : "#93c5fd", display: "block", marginBottom: 4 }}>Counterparty Name (Party B)</label>
                <input type="text" value={partyBName} onChange={(e) => setPartyBName(e.target.value)} placeholder="Counterparty name..." className="ds-input" />
              </div>
              <div>
                <label style={{ fontSize: 12, color: isLight ? "#334155" : "#93c5fd", display: "block", marginBottom: 4 }}>Counterparty Email (Party B)</label>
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
      <style>{THEME_STYLES}</style>
      <div className="ds-full-room">
        <div className="ds-header">
          <div>
            <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#bae6fd" }}>
              🛡️ Urjitam Deal Shield • Protected Room
            </span>
            <h1 style={{ fontSize: 20, fontWeight: 800, marginTop: 2, fontFamily: "monospace" }}>
              {roomId}
            </h1>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <div style={{ display: "inline-flex", background: "rgba(0,0,0,0.22)", borderRadius: 10, padding: 3, border: "1px solid rgba(255,255,255,0.2)" }}>
              <button
                type="button"
                onClick={() => toggleThemeMode("light")}
                style={{
                  background: isLight ? "#ffffff" : "transparent",
                  color: isLight ? "#1e3a8a" : "#e0f2fe",
                  border: "none",
                  borderRadius: 7,
                  padding: "5px 10px",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                ☀️ Light
              </button>
              <button
                type="button"
                onClick={() => toggleThemeMode("dark")}
                style={{
                  background: !isLight ? "#0f172a" : "transparent",
                  color: !isLight ? "#38bdf8" : "#ffffff",
                  border: "none",
                  borderRadius: 7,
                  padding: "5px 10px",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                🌙 Dark
              </button>
            </div>
            <button type="button" onClick={() => setTicketModalOpen(true)} className="ds-btn ds-btn-ticket">
              🎫 Support Ticket
            </button>
            {deal && (
              <button type="button" onClick={() => setBackupConfirmModal(true)} className="ds-hdr-btn" title="Download offline HTML chat backup">
                📥 Backup Chat
              </button>
            )}
            <button type="button" onClick={copyRoomLink} className="ds-hdr-btn">
              {copiedLink ? "✓ Copied" : "🔗 Invite Link"}
            </button>
            <button type="button" onClick={() => supabase.auth.signOut()} className="ds-hdr-btn">
              Sign Out
            </button>

          </div>
        </div>

        <div className="ds-subbar">
          <div>
            <span><strong>Room ID:</strong> <code>{roomId}</code></span>
            <span style={{ margin: "0 10px" }}>•</span>
            <span><strong>Status:</strong> {String(deal?.status || "pending").toUpperCase()}</span>
            <span style={{ margin: "0 10px" }}>•</span>
            <span><strong>Parties:</strong> {deal?.customer_name || "Party A"} &amp; {deal?.party_b_name || "Party B"}</span>
          </div>
          <div>
            You: <strong style={{ color: isLight ? "#0f172a" : "#e0f2fe" }}>{userEmail}</strong>
          </div>
        </div>

        {activePinnedMessage && (
          <div className="ds-pin-bar" onClick={() => jumpToMessage(activePinnedMessage.id)} title="Click to jump to pinned message">
            <div style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              <strong>📌 Pinned ({activePinnedMessage.sender}):</strong> {activePinnedMessage.snippet}
            </div>
            {!isLocked && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); handleUnpinMessage(); }}
                className="ds-btn"
                style={{ padding: "3px 9px", fontSize: 11, flexShrink: 0 }}
              >
                Unpin
              </button>
            )}
          </div>
        )}

        {resolvedBannerText && (
          <div style={{ background: isLight ? "#dcfce7" : "rgba(16, 185, 129, 0.22)", borderBottom: "1.5px solid #10b981", color: isLight ? "#15803d" : "#6ee7b7", padding: "11px 24px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, fontWeight: 700, flexShrink: 0 }}>
            <span>{resolvedBannerText}</span>
            <button type="button" onClick={() => setResolvedBannerText("")} style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", fontSize: 15 }}>✕</button>
          </div>
        )}

        {!dealLoading && !deal ? (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 32, textAlign: "center" }}>
            <h3 style={{ color: "#ef4444", marginBottom: 8, fontSize: 18 }}>Deal Room Not Found</h3>
            <p style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8", marginBottom: 16 }}>Room ID <code>{roomId}</code> may be invalid or may have been deleted by an administrator.</p>
            <a href="/" className="ds-btn ds-btn-primary">Create a New Deal Room</a>
          </div>
        ) : (
          <>
            <div className="ds-chat-stream">
              {messages.length === 0 && (
                <div style={{ textAlign: "center", color: "#64748b", fontSize: 13, margin: "auto 0" }}>
                  No messages yet in Room <strong>{roomId}</strong>. Start the conversation below.
                </div>
              )}

              {messages.map((m) => {
                const raw = String(m.content || "");
                if (raw.startsWith("[PIN_MSG]") || raw.startsWith("[UNPIN_MSG]")) return null;

                const { replyTo, body } = parseMessagePayload(raw);
                const isResolvedMsg = body.includes("[TICKET RESOLVED]");
                const isSys = m.sender_role === "System";
                const isMine = m.sender_email?.toLowerCase() === userEmail && !isSys && !isResolvedMsg;

                let displayBody = body;
                if (body.includes("[SUPPORT TICKET]")) {
                  displayBody = "🎫 Support ticket raised with Urjitam Admin.";
                } else if (isResolvedMsg) {
                  displayBody = body.replace("[TICKET RESOLVED]", "").trim();
                }

                return (
                  <div
                    key={m.id}
                    ref={(el) => { msgRefs.current[m.id] = el; }}
                    className={`ds-msg ${isResolvedMsg ? "resolved" : isSys ? "system" : isMine ? "mine" : "other"} ${highlightedMsgId === m.id ? "flash" : ""}`}
                  >
                    {!isSys && !isResolvedMsg && (
                      <div style={{ fontSize: 11, opacity: 0.85, marginBottom: 4 }}>
                        <strong>{m.sender_name || m.sender_email}</strong> ({m.sender_role}) • {formatDateTime(m.created_at)}
                      </div>
                    )}

                    {replyTo && (
                      <div className="ds-quote-box" onClick={() => jumpToMessage(replyTo.id)} title="Click to jump to replied message">
                        <div style={{ fontWeight: 700, fontSize: 11 }}>↩ {replyTo.sender}</div>
                        <div style={{ opacity: 0.9, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {replyTo.snippet}
                        </div>
                      </div>
                    )}

                    {displayBody && <div style={{ whiteSpace: "pre-wrap" }}>{displayBody}</div>}

                    {m.file_name && m.file_url && (
                      <div style={{ marginTop: 6 }}>
                        <a
                          href={m.file_url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: isMine ? "#bae6fd" : "#2563eb", fontSize: 12, fontWeight: 600, textDecoration: "underline" }}
                        >
                          📎 {m.file_name}
                        </a>
                      </div>
                    )}

                    {!isSys && !isResolvedMsg && !isLocked && (
                      <div className="ds-msg-actions">
                        <button type="button" onClick={() => startReplyTo(m, displayBody)} className="ds-msg-action-btn">
                          ↩ Reply
                        </button>
                        <span>•</span>
                        <button type="button" onClick={() => handlePinMessage(m, displayBody)} className="ds-msg-action-btn">
                          📌 Pin
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={chatBottomRef} />
            </div>
            <div className="ds-composer">
              {isLocked ? (
                <div style={{ background: "rgba(245,158,11,0.16)", border: "1px solid #f59e0b", color: isLight ? "#b45309" : "#fcd34d", padding: 12, borderRadius: 11, textAlign: "center", fontSize: 13, fontWeight: 600 }}>
                  🔒 Room {roomId} is {String(deal.status).toUpperCase()} and read-only.
                </div>
              ) : (
                <form onSubmit={handleSendMessage} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {replyingTo && (
                    <div style={{ background: isLight ? "#eff6ff" : "#0f2147", borderLeft: "3px solid #2563eb", padding: "7px 12px", borderRadius: 8, fontSize: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, color: "#2563eb" }}>↩ Replying to {replyingTo.sender}</div>
                        <div style={{ color: isLight ? "#475569" : "#cbd5e1", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {replyingTo.snippet}
                        </div>
                      </div>
                      <button type="button" onClick={() => setReplyingTo(null)} style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer", fontSize: 15, marginLeft: 10 }}>✕</button>
                    </div>
                  )}

                  {selectedFile && (
                    <div style={{ background: isLight ? "#f1f5f9" : "#0f2147", border: "1px solid #2563eb", padding: "6px 12px", borderRadius: 8, fontSize: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span>📎 Ready to upload: <strong>{selectedFile.name}</strong></span>
                      <button type="button" onClick={() => { setSelectedFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }} style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer" }}>✕</button>
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 10 }}>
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
                      ref={msgInputRef}
                      type="text"
                      value={msgText}
                      onChange={(e) => setMsgText(e.target.value)}
                      placeholder="Type a timestamped message..."
                      className="ds-input"
                    />
                    <button disabled={sendingMsg} type="submit" className="ds-btn ds-btn-primary" style={{ padding: "0 20px", fontSize: 13 }}>
                      {sendingMsg ? "Sending..." : "Send"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </>
        )}

        {ticketModalOpen && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.85)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}>
            <div className="ds-card" style={{ width: "100%", maxWidth: 440, border: "1.5px solid #2563eb" }}>
              <h3 style={{ fontSize: 18, marginBottom: 6 }}>🎫 Raise Support Ticket</h3>
              <p style={{ fontSize: 12, color: isLight ? "#475569" : "#93c5fd", marginBottom: 14 }}>
                Room ID: <code>{roomId}</code> • Email: <strong>{userEmail}</strong>
              </p>
              <form onSubmit={handleRaiseTicketSubmit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div>
                  <label style={{ fontSize: 12, display: "block", marginBottom: 4 }}>Company Name</label>
                  <input type="text" value={ticketCompany} onChange={(e) => setTicketCompany(e.target.value)} placeholder="Your company name..." className="ds-input" />
                </div>
                <div>
                  <label style={{ fontSize: 12, display: "block", marginBottom: 4 }}>Phone Number *</label>
                  <input type="tel" required value={ticketPhone} onChange={(e) => setTicketPhone(e.target.value)} placeholder="+91 98765 43210" className="ds-input" />
                </div>
                <div>
                  <label style={{ fontSize: 12, display: "block", marginBottom: 4 }}>Describe Your Query *</label>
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

        {backupConfirmModal && (
          <div
            onClick={() => setBackupConfirmModal(false)}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(2, 6, 23, 0.78)",
              backdropFilter: "blur(4px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 9999,
              padding: 16
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="ds-card"
              style={{
                width: "100%",
                maxWidth: 420,
                border: `1.5px solid ${isLight ? "#cbd5e1" : "#2d5599"}`
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <span
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    background: isLight ? "#dbeafe" : "rgba(37, 99, 235, 0.22)",
                    color: "#3b82f6",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 18,
                    flexShrink: 0
                  }}
                >
                  🛡️
                </span>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 800, margin: 0 }}>Download Chat Room Backup?</h3>
                  <span style={{ fontSize: 11, fontWeight: 600, color: "#3b82f6" }}>
                    Official HTML Audit Transcript • Room {roomId}
                  </span>
                </div>
              </div>

              <p style={{ fontSize: 13, color: isLight ? "#475569" : "#cbd5e1", lineHeight: 1.55, marginBottom: 20 }}>
                This will save a timestamped offline copy of all messages, replies, and shared file links in Room <strong>{roomId}</strong> to your device.
              </p>

              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setBackupConfirmModal(false)} className="ds-btn">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBackupConfirmModal(false);
                    downloadChatRoomBackup();
                  }}
                  className="ds-btn ds-btn-primary"
                >
                  ✓ Confirm &amp; Download
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
