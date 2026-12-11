// === SECTION: URJITAM DEAL SHIELD ADMIN COMMAND CENTER ===
"use client";

export const dynamic = "force-dynamic";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://" + "ffqihfqovtvkhplihurh" + ".supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmcWloZnFvdnR2a2hwbGlodXJoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MjQ0NzcsImV4cCI6MjExMjIwMDQ3N30.O6As4Z60FWyH3MJPVxMY12jLs47CmoVqsYbuARsMK_o";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const OWNER_ADMINS = ["info@urjitamgroup.com", "tohexaoctane@gmail.com"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  const day = d.getDate() < 10 ? "0" + d.getDate() : String(d.getDate());
  let hrs = d.getHours();
  const mins = d.getMinutes() < 10 ? "0" + d.getMinutes() : String(d.getMinutes());
  const ampm = hrs >= 12 ? "PM" : "AM";
  hrs = hrs % 12 || 12;
  return `${day} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${hrs}:${mins} ${ampm}`;
}

function formatCleanMessage(rawContent) {
  const text = String(rawContent || "");
  if (text.startsWith("[PIN_MSG]")) {
    try {
      const p = JSON.parse(text.replace("[PIN_MSG]", ""));
      return `📌 Pinned message from ${p.sender || "User"}: "${p.snippet || ""}"`;
    } catch {
      return text;
    }
  }
  if (text.startsWith("[REPLY_JSON]")) {
    const idx = text.indexOf("\n");
    const header = idx !== -1 ? text.slice(0, idx) : text;
    const body = idx !== -1 ? text.slice(idx + 1) : "";
    try {
      const r = JSON.parse(header.replace("[REPLY_JSON]", ""));
      return `↩ Replying to ${r.sender || "User"} ("${r.snippet || ""}"):\n${body}`;
    } catch {
      return text;
    }
  }
  if (text.startsWith("[TICKET_SOLVED]")) {
    return "✅ Ticket marked as resolved by Admin.";
  }
  return text;
}

export default function AdminDashboard() {
  const [theme, setTheme] = useState("dark");
  const [adminEmail, setAdminEmail] = useState("");
  const [loginInput, setLoginInput] = useState("");
  const [loginError, setLoginError] = useState("");

  const [deals, setDeals] = useState([]);
  const [selectedDeal, setSelectedDeal] = useState(null);
  const [roomMessages, setRoomMessages] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewMode, setViewMode] = useState("banners");
  const [copiedId, setCopiedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [adminNote, setAdminNote] = useState("");
  const [adminFiles, setAdminFiles] = useState([]);
  const [uploadingAdminFile, setUploadingAdminFile] = useState(false);
  const adminFileInputRef = useRef(null);
  const [backupModalDeal, setBackupModalDeal] = useState(null);
  const [storedBackupsOpen, setStoredBackupsOpen] = useState(false);
  const [storedBackups, setStoredBackups] = useState([]);
  const [backupSearchId, setBackupSearchId] = useState("");
  const [mobileListOpen, setMobileListOpen] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("ds_theme_mode");
    if (savedTheme === "light" || savedTheme === "dark") setTheme(savedTheme);

    const saved = (localStorage.getItem("ds_verified_email") || "").trim().toLowerCase();
    if (saved) verifyAndLoadAdmin(saved);
    else setLoading(false);
  }, []);

  const toggleTheme = (next) => {
    setTheme(next);
    localStorage.setItem("ds_theme_mode", next);
  };

  const handleCopyRoomId = (id) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(String(id));
    }
    setCopiedId(String(id));
    setTimeout(() => setCopiedId(""), 1800);
  };

  const verifyAndLoadAdmin = async (cleanEmail) => {
    setLoading(true);
    let authorized = OWNER_ADMINS.includes(cleanEmail);
    if (!authorized) {
      const { data: obs } = await supabase.from("observer_team").select("email").eq("email", cleanEmail);
      if (obs && obs.length > 0) authorized = true;
    }

    if (!authorized) {
      setLoginError("Access denied. Only authorized Urjitam Deal Shield Admins can enter.");
      setLoading(false);
      return;
    }

    setLoginError("");
    setAdminEmail(cleanEmail);
    localStorage.setItem("ds_verified_email", cleanEmail);
    await fetchAllDeals();
    setLoading(false);
  };

  const fetchAllDeals = async () => {
    const { data } = await supabase.from("deals").select("*").order("created_at", { ascending: false });
    const list = data || [];
    setDeals(list);
    if (list.length > 0 && !selectedDeal) {
      loadDealMessages(list[0], false);
    }
  };

  const loadDealMessages = async (dealObj, switchToChat = true) => {
    setSelectedDeal(dealObj);
    setMobileListOpen(false);
    if (switchToChat) setViewMode("chat");
    const { data } = await supabase
      .from("messages")
      .select("*")
      .eq("deal_id", dealObj.id)
      .order("created_at", { ascending: true });
    setRoomMessages(data || []);
  };
  // === SECTION: ADMIN ACTIONS, STATUS CONTROL & AUDIT EXPORT ===
  const buildRoomBackupText = (dealObj, msgList) => {
    const lines = [
      "====================================================================",
      `URJITAM DEAL SHIELD — STORED ROOM BACKUP (${dealObj.id})`,
      `Stored On: ${formatDateTime(new Date().toISOString())} | By: ${adminEmail}`,
      "====================================================================",
      `Room ID: ${dealObj.id}`,
      `Project: ${dealObj.project_name || dealObj.id}`,
      `Status: ${String(dealObj.status || "closed").toUpperCase()}`,
      `Party A: ${dealObj.customer_name} <${dealObj.customer_email}> | ${dealObj.customer_phone || "N/A"}`,
      `Party B: ${dealObj.party_b_name} <${dealObj.party_b_email}> | ${dealObj.party_b_phone || "N/A"}`,
      "--------------------------------------------------------------------",
      ""
    ];

    (msgList || []).forEach((m) => {
      const c = String(m.content || "");
      if (c.startsWith("[AUTO_CLOSE_BACKUP]")) return;
      lines.push(`[${formatDateTime(m.created_at)}] ${m.sender_name} (${m.sender_role}) <${m.sender_email || "N/A"}>:`);
      lines.push(`   ${c}`);
      if (m.file_name) lines.push(`   [File: ${m.file_name} -> ${m.file_url || ""}]`);
      lines.push("");
    });

    return lines.join("\n");
  };

  const openStoredBackupsModal = async (initialRoomId = "") => {
    setBackupSearchId(initialRoomId);
    setStoredBackupsOpen(true);
    const { data } = await supabase
      .from("messages")
      .select("*")
      .eq("sender_role", "AdminBackup")
      .order("created_at", { ascending: false });

    const parsed = (data || [])
      .map((row) => {
        const raw = String(row.content || "");
        if (!raw.startsWith("[AUTO_CLOSE_BACKUP]")) return null;
        try {
          return { rowId: row.id, createdAt: row.created_at, ...JSON.parse(raw.replace("[AUTO_CLOSE_BACKUP]", "")) };
        } catch {
          return null;
        }
      })
      .filter(Boolean);

    setStoredBackups(parsed);
  };

  const handleStatusChange = async (dealId, newStatus) => {
    const targetDeal = deals.find((d) => d.id === dealId) || selectedDeal;
    await supabase.from("deals").update({ status: newStatus }).eq("id", dealId);

    const inserts = [
      {
        deal_id: dealId,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield Admin",
        sender_email: adminEmail,
        content: `🛡️ Admin updated Deal Room status to: ${newStatus.toUpperCase()}.`
      }
    ];

    if (newStatus === "closed" && targetDeal) {
      const { data: latestMsgs } = await supabase
        .from("messages")
        .select("*")
        .eq("deal_id", dealId)
        .order("created_at", { ascending: true });

      const cleanMsgs = (latestMsgs || roomMessages).filter(
        (m) => !String(m.content || "").startsWith("[AUTO_CLOSE_BACKUP]")
      );
      const closedSnapshotDeal = { ...targetDeal, status: "closed" };
      const formattedText = buildRoomBackupText(closedSnapshotDeal, cleanMsgs);

      const backupPayload = {
        room_id: dealId,
        project_name: targetDeal.project_name || dealId,
        closed_by: adminEmail,
        closed_at: new Date().toISOString(),
        message_count: cleanMsgs.length,
        transcript_text: formattedText
      };

      inserts.push({
        deal_id: dealId,
        sender_role: "AdminBackup",
        sender_name: `Room Backup [${dealId}]`,
        sender_email: adminEmail,
        content: `[AUTO_CLOSE_BACKUP]${JSON.stringify(backupPayload)}`
      });
    }

    await supabase.from("messages").insert(inserts);

    const updatedDeals = deals.map((d) => (d.id === dealId ? { ...d, status: newStatus } : d));
    setDeals(updatedDeals);
    if (selectedDeal?.id === dealId) {
      const nextDeal = { ...selectedDeal, status: newStatus };
      setSelectedDeal(nextDeal);
      loadDealMessages(nextDeal, viewMode === "chat");
    }
  };

  const handleMarkTicketSolved = async (dealId) => {
    await supabase.from("messages").insert([
      {
        deal_id: dealId,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield Admin",
        sender_email: adminEmail,
        content: `[TICKET_SOLVED]${JSON.stringify({ by: adminEmail, at: new Date().toISOString() })}`
      },
      {
        deal_id: dealId,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield Admin",
        sender_email: adminEmail,
        content: "✅ Your support query has been reviewed and resolved by Urjitam Deal Shield Team."
      }
    ]);
    if (selectedDeal?.id === dealId) {
      loadDealMessages(selectedDeal, viewMode === "chat");
    }
  };

  const handleSendAdminMessage = async (e) => {
    e.preventDefault();
    if (!selectedDeal || !adminNote.trim()) return;
    await supabase.from("messages").insert({
      deal_id: selectedDeal.id,
      sender_role: "Urjitam Admin",
      sender_name: "Urjitam Deal Shield Team",
      sender_email: adminEmail,
      content: adminNote.trim()
    });
    setAdminNote("");
    loadDealMessages(selectedDeal);
  };

  const handleAdminFilePick = (e) => {
    const picked = Array.from(e.target.files || []);
    if (adminFileInputRef.current) adminFileInputRef.current.value = "";
    if (picked.length === 0 || !selectedDeal) return;
    const combined = [...adminFiles, ...picked];
    if (combined.length > 5) {
      alert("You can share up to 5 attachments at a time.");
      setAdminFiles(combined.slice(0, 5));
      return;
    }
    setAdminFiles(combined);
  };

  const handleSendAdminFiles = async () => {
    if (adminFiles.length === 0 || !selectedDeal || uploadingAdminFile) return;
    setUploadingAdminFile(true);

    for (let i = 0; i < adminFiles.length; i++) {
      const file = adminFiles[i];
      const safeName = `${Date.now()}_${i}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const filePath = `${selectedDeal.id}/${safeName}`;

      const { error: uploadErr } = await supabase.storage.from("deal-files").upload(filePath, file);
      if (uploadErr) {
        alert(`Upload failed for "${file.name}": ${uploadErr.message}`);
        continue;
      }

      const { data: pubData } = supabase.storage.from("deal-files").getPublicUrl(filePath);
      const publicUrl = pubData?.publicUrl || "";

      await supabase.from("messages").insert({
        deal_id: selectedDeal.id,
        sender_role: "Urjitam Admin",
        sender_name: "Urjitam Deal Shield Team",
        sender_email: adminEmail,
        content: `📎 Admin shared media/document: ${file.name}`,
        file_name: file.name,
        file_url: publicUrl
      });
    }

    setAdminFiles([]);
    setUploadingAdminFile(false);
    loadDealMessages(selectedDeal);
  };

  const handleDownloadAdminAudit = async (dealObj, msgList) => {
    let sourceMsgs = msgList;
    if (!sourceMsgs || selectedDeal?.id !== dealObj.id) {
      const { data } = await supabase
        .from("messages")
        .select("*")
        .eq("deal_id", dealObj.id)
        .order("created_at", { ascending: true });
      sourceMsgs = data || [];
    }
    const cleanMsgs = (sourceMsgs || []).filter(
      (m) => !String(m.content || "").startsWith("[AUTO_CLOSE_BACKUP]")
    );
    const text = buildRoomBackupText(dealObj, cleanMsgs);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Admin_Audit_${dealObj.id}.txt`;
    a.click();
  };

  // === SECTION: RESPONSIVE ADMIN & DATABASE BANNER STYLES ===
  const isLight = theme === "light";

  const ADMIN_STYLES = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; max-width: 100vw; overflow-x: hidden; background: ${isLight ? "#f1f5f9" : "#060d1f"}; color: ${isLight ? "#0f172a" : "#e2e8f0"}; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; }
    .ad-shell { min-height: 100dvh; display: flex; flex-direction: column; width: 100%; }
    .ad-header { background: linear-gradient(135deg, #091938 0%, #1e3a8a 65%, #0369a1 100%); color: #ffffff; padding: 12px 18px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; position: sticky; top: 0; z-index: 40; box-shadow: 0 8px 24px rgba(2, 6, 23, 0.35); }
    .ad-pill { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #e0f2fe; background: rgba(255, 255, 255, 0.16); border: 1px solid rgba(255, 255, 255, 0.3); padding: 4px 10px; border-radius: 999px; }
    .ad-db-wrap { max-width: 1320px; width: 100%; margin: 14px auto; padding: 0 12px; display: flex; flex-direction: column; gap: 12px; flex: 1; }
    .ad-layout { max-width: 1320px; width: 100%; margin: 14px auto; padding: 0 12px; display: grid; grid-template-columns: 320px minmax(0, 1fr); gap: 14px; flex: 1; }
    .ad-card { background: ${isLight ? "#ffffff" : "#0f1b38"}; border: 1px solid ${isLight ? "#cbd5e1" : "#23386b"}; border-radius: 16px; padding: 16px; min-width: 0; box-shadow: 0 10px 28px rgba(2, 6, 23, 0.18); }
    .ad-banner { background: ${isLight ? "#ffffff" : "#0f1b38"}; border: 1px solid ${isLight ? "#cbd5e1" : "#23386b"}; border-left: 5px solid #2563eb; border-radius: 14px; padding: 15px 18px; display: grid; grid-template-columns: minmax(220px, 1.1fr) minmax(260px, 1.5fr) auto; gap: 16px; align-items: center; box-shadow: 0 6px 20px rgba(2, 6, 23, 0.12); transition: transform 0.15s ease, border-color 0.15s ease; }
    .ad-banner:hover { border-color: #3b82f6; transform: translateY(-1px); }
    .ad-banner-active { border-left-color: #10b981; }
    .ad-banner-closed { border-left-color: #ef4444; }
    .ad-banner-pending { border-left-color: #f59e0b; }
    .ad-id-chip { display: inline-flex; align-items: center; gap: 6px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; font-weight: 700; padding: 4px 9px; border-radius: 7px; background: ${isLight ? "#eff6ff" : "#081024"}; border: 1px solid ${isLight ? "#bfdbfe" : "#2c447a"}; color: ${isLight ? "#1d4ed8" : "#93c5fd"}; cursor: pointer; }
    .ad-party-box { background: ${isLight ? "#f8fafc" : "#081024"}; border: 1px solid ${isLight ? "#e2e8f0" : "#1e3260"}; border-radius: 10px; padding: 8px 11px; font-size: 12px; line-height: 1.45; }
    .ad-sidebar { display: flex; flex-direction: column; gap: 10px; max-height: calc(100dvh - 100px); overflow-y: auto; }
    .ad-main { display: flex; flex-direction: column; gap: 12px; min-height: calc(100dvh - 100px); max-height: calc(100dvh - 100px); }
    .ad-feed { flex: 1; min-height: 220px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; padding: 6px 4px; }
    .ad-input { width: 100%; min-width: 0; background: ${isLight ? "#f8fafc" : "#081024"}; border: 1.5px solid ${isLight ? "#cbd5e1" : "#2c447a"}; color: ${isLight ? "#0f172a" : "#f8fafc"}; padding: 9px 12px; border-radius: 10px; font-size: 13.5px; outline: none; }
    .ad-input:focus { border-color: #2563eb; }
    .ad-btn { background: ${isLight ? "#f1f5f9" : "#16264d"}; border: 1px solid ${isLight ? "#cbd5e1" : "#2c447a"}; color: ${isLight ? "#0f172a" : "#e2e8f0"}; padding: 7px 11px; border-radius: 9px; font-size: 12px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 5px; text-decoration: none; white-space: nowrap; }
    .ad-btn:hover { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .ad-btn-primary { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .ad-btn-header { background: rgba(255, 255, 255, 0.16); border: 1px solid rgba(255, 255, 255, 0.3); color: #ffffff; padding: 6px 11px; border-radius: 9px; font-size: 12px; font-weight: 700; cursor: pointer; text-decoration: none; white-space: nowrap; }
    .ad-btn-header-active { background: #ffffff; color: #0f172a; border-color: #ffffff; }
    .ad-mobile-only { display: none; }
    @media (max-width: 960px) {
      .ad-banner { grid-template-columns: minmax(0, 1fr); gap: 10px; }
      .ad-layout { grid-template-columns: minmax(0, 1fr); margin: 8px auto; padding: 0 8px; }
      .ad-mobile-only { display: inline-flex; }
      .ad-sidebar { display: none; max-height: none; }
      .ad-sidebar.ad-sidebar-open { display: flex; position: fixed; inset: 0; z-index: 9500; border-radius: 0; max-height: 100dvh; padding: 18px; }
      .ad-main { min-height: calc(100dvh - 92px); max-height: calc(100dvh - 92px); padding: 12px; }
      .ad-header { padding: 10px 12px; }
    }
  `;

  // === SECTION: ADMIN LOGIN GATE ===
  if (!adminEmail) {
    return (
      <>
        <style>{ADMIN_STYLES}</style>
        <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div className="ad-card" style={{ width: "100%", maxWidth: 420, padding: 24 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <span style={{ fontSize: 11, fontWeight: 800, color: "#3b82f6" }}>🛡️ URJITAM ADMIN GATEWAY</span>
              <button type="button" onClick={() => toggleTheme(isLight ? "dark" : "light")} className="ad-btn">
                {isLight ? "🌙 Dark" : "☀️ Light"}
              </button>
            </div>
            <h1 style={{ fontSize: 21, fontWeight: 800, marginBottom: 6 }}>Admin Command Center</h1>
            <p style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8", marginBottom: 16, lineHeight: 1.5 }}>
              Sign in with an authorized Urjitam Deal Shield Admin email address.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                verifyAndLoadAdmin(loginInput.trim().toLowerCase());
              }}
              style={{ display: "flex", flexDirection: "column", gap: 10 }}
            >
              <input
                type="email"
                required
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                placeholder="Enter authorized admin email..."
                className="ad-input"
              />
              {loginError && <div style={{ fontSize: 12, color: "#ef4444", fontWeight: 600 }}>{loginError}</div>}
              <button type="submit" className="ad-btn ad-btn-primary" style={{ padding: "11px 16px", fontSize: 14 }}>
                Access Admin Dashboard →
              </button>
            </form>
            <div style={{ marginTop: 16, fontSize: 12 }}>
              <a href="/" style={{ color: "#3b82f6", fontWeight: 700, textDecoration: "none" }}>← Back to Deal Workspace</a>
            </div>
          </div>
        </div>
      </>
    );
  }
  const filteredDeals = deals.filter((d) => {
    const st = String(d.status || "active").toLowerCase();
    if (statusFilter !== "all" && st !== statusFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      String(d.project_name || "").toLowerCase().includes(q) ||
      String(d.id || "").toLowerCase().includes(q) ||
      String(d.customer_name || "").toLowerCase().includes(q) ||
      String(d.customer_email || "").toLowerCase().includes(q) ||
      String(d.customer_phone || "").toLowerCase().includes(q) ||
      String(d.party_b_name || "").toLowerCase().includes(q) ||
      String(d.party_b_email || "").toLowerCase().includes(q) ||
      String(d.party_b_phone || "").toLowerCase().includes(q)
    );
  });

  const visibleMessages = roomMessages.filter(
    (m) => !String(m.content || "").startsWith("[AUTO_CLOSE_BACKUP]")
  );

  return (
    <>
      <style>{ADMIN_STYLES}</style>
      <div className="ad-shell">
        <div className="ad-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {viewMode === "chat" && (
              <button type="button" onClick={() => setMobileListOpen(true)} className="ad-btn-header ad-mobile-only">
                ☰ Deals ({filteredDeals.length})
              </button>
            )}
            <div>
              <span className="ad-pill">🛡️ URJITAM DEAL SHIELD ADMIN</span>
              <h1 style={{ fontSize: 17, fontWeight: 800, marginTop: 4 }}>Deal Room Database &amp; Audit</h1>
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <button
              type="button"
              onClick={() => setViewMode("banners")}
              className={`ad-btn-header ${viewMode === "banners" ? "ad-btn-header-active" : ""}`}
            >
              🗂️ Database Banners ({deals.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode("chat")}
              className={`ad-btn-header ${viewMode === "chat" ? "ad-btn-header-active" : ""}`}
            >
              💬 Chat Inspector
            </button>
                     <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <a href="/admin" className="ad-btn-header">🛡️ Admin Console</a>
            <button type="button" onClick={() => openStoredBackupsModal(selectedDeal?.id || "")} className="ad-btn-header">🗂️ Stored Backups</button>
            <button type="button" onClick={fetchAllDeals} className="ad-btn-header">↻ Refresh</button>
            <a href="/" className="ad-btn-header">💬 Workspace</a>
            <a href="/new" className="ad-btn-header">+ New Deal</a>

            <button type="button" onClick={() => toggleTheme(isLight ? "dark" : "light")} className="ad-btn-header">
              {isLight ? "🌙" : "☀️"}
            </button>
          </div>
        </div>

        {viewMode === "banners" ? (
          <div className="ad-db-wrap">
            <div className="ad-card" style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ flex: "1 1 280px", minWidth: 0 }}>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search database by Room ID, Project, Party Name, Email, or Phone..."
                  className="ad-input"
                />
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                {["all", "active", "pending_payment", "closed"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`ad-btn ${statusFilter === st ? "ad-btn-primary" : ""}`}
                  >
                    {st === "pending_payment" ? "PENDING" : st.toUpperCase()}
                  </button>
                ))}
                <span style={{ fontSize: 12, fontWeight: 700, opacity: 0.8, marginLeft: 4 }}>
                  Showing {filteredDeals.length} of {deals.length} Rooms
                </span>
              </div>
            </div>

            {loading ? (
              <div className="ad-card" style={{ fontSize: 13.5 }}>Loading Deal Room database...</div>
            ) : filteredDeals.length === 0 ? (
              <div className="ad-card" style={{ fontSize: 13.5 }}>No Deal Rooms match your current filter.</div>
            ) : (
              filteredDeals.map((d) => {
                const st = String(d.status || "active").toLowerCase();
                const bannerTone = st === "active" ? "ad-banner-active" : st === "closed" ? "ad-banner-closed" : "ad-banner-pending";
                return (
                  <div key={d.id} className={`ad-banner ${bannerTone}`}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 16, fontWeight: 800 }}>{d.project_name || "Untitled Deal"}</span>
                        <span style={{
                          fontSize: 10.5,
                          fontWeight: 800,
                          padding: "2px 8px",
                          borderRadius: 999,
                          background: st === "active" ? "rgba(16,185,129,0.18)" : st === "closed" ? "rgba(239,68,68,0.18)" : "rgba(245,158,11,0.18)",
                          color: st === "active" ? "#10b981" : st === "closed" ? "#ef4444" : "#f59e0b"
                        }}>
                          {st.toUpperCase()}
                        </span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          onClick={() => handleCopyRoomId(d.id)}
                          className="ad-id-chip"
                          title="Click to copy Room ID"
                        >
                          🆔 {d.id} • {copiedId === String(d.id) ? "✓ Copied" : "Copy"}
                        </button>
                      </div>
                      <div style={{ fontSize: 11.5, opacity: 0.78 }}>
                        <strong>Created:</strong> {formatDateTime(d.created_at)}
                      </div>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 8, minWidth: 0 }}>
                      <div className="ad-party-box">
                        <div style={{ fontSize: 10.5, fontWeight: 800, color: "#3b82f6", textTransform: "uppercase" }}>Party A</div>
                        <div style={{ fontWeight: 700 }}>{d.customer_name || "—"}</div>
                        <div style={{ opacity: 0.85, wordBreak: "break-all" }}>{d.customer_email || "—"}</div>
                        <div style={{ opacity: 0.8 }}>{d.customer_phone || "No phone"}</div>
                      </div>
                      <div className="ad-party-box">
                        <div style={{ fontSize: 10.5, fontWeight: 800, color: "#10b981", textTransform: "uppercase" }}>Party B</div>
                        <div style={{ fontWeight: 700 }}>{d.party_b_name || "—"}</div>
                        <div style={{ opacity: 0.85, wordBreak: "break-all" }}>{d.party_b_email || "—"}</div>
                        <div style={{ opacity: 0.8 }}>{d.party_b_phone || "No phone"}</div>
                      </div>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "stretch" }}>
                      <button type="button" onClick={() => loadDealMessages(d, true)} className="ad-btn ad-btn-primary">
                        💬 Open Chat →
                      </button>
                      <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                        <button type="button" onClick={() => handleStatusChange(d.id, "active")} className="ad-btn" style={{ borderColor: "#10b981", color: "#10b981" }}>
                          ✓ Active
                        </button>
                        <button type="button" onClick={() => handleStatusChange(d.id, "closed")} className="ad-btn" style={{ borderColor: "#ef4444", color: "#ef4444" }}>
                          🔒 Close
                        </button>
                        <button type="button" onClick={() => setBackupModalDeal(d)} className="ad-btn">
                          📥 Backup
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="ad-layout">
            <div className={`ad-card ad-sidebar ${mobileListOpen ? "ad-sidebar-open" : ""}`}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 12, fontWeight: 800 }}>All Deal Rooms ({filteredDeals.length})</span>
                <button type="button" onClick={() => setMobileListOpen(false)} className="ad-btn ad-mobile-only">✕ Close</button>
              </div>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search project, ID, email..."
                className="ad-input"
              />

              <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                {["all", "active", "pending_payment", "closed"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`ad-btn ${statusFilter === st ? "ad-btn-primary" : ""}`}
                    style={{ fontSize: 11, padding: "5px 8px" }}
                  >
                    {st === "pending_payment" ? "Pending" : st.toUpperCase()}
                  </button>
                ))}
              </div>

              {loading ? (
                <div style={{ fontSize: 12.5 }}>Loading deals...</div>
              ) : (
                filteredDeals.map((d) => {
                  const st = String(d.status || "active").toLowerCase();
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => loadDealMessages(d, true)}
                      style={{
                        textAlign: "left",
                        padding: "10px 12px",
                        borderRadius: 11,
                        border: selectedDeal?.id === d.id ? "2px solid #2563eb" : `1px solid ${isLight ? "#cbd5e1" : "#23386b"}`,
                        background: selectedDeal?.id === d.id ? (isLight ? "#eff6ff" : "#13254c") : (isLight ? "#f8fafc" : "#081024"),
                        color: "inherit",
                        cursor: "pointer"
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 6, alignItems: "center" }}>
                        <strong style={{ fontSize: 13 }}>{d.project_name || d.id}</strong>
                        <span style={{
                          fontSize: 10,
                          fontWeight: 800,
                          padding: "2px 6px",
                          borderRadius: 6,
                          background: st === "active" ? "rgba(16,185,129,0.18)" : st === "closed" ? "rgba(239,68,68,0.18)" : "rgba(245,158,11,0.18)",
                          color: st === "active" ? "#10b981" : st === "closed" ? "#ef4444" : "#f59e0b"
                        }}>
                          {st.toUpperCase()}
                        </span>
                      </div>
                      <div style={{ fontSize: 10.5, fontFamily: "monospace", opacity: 0.75, marginTop: 3 }}>
                        ID: {d.id}
                      </div>
                      <div style={{ fontSize: 11, color: isLight ? "#64748b" : "#94a3b8", marginTop: 2 }}>
                        {d.customer_name} ↔ {d.party_b_name}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {!selectedDeal ? (
              <div className="ad-card" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ fontSize: 14, color: isLight ? "#64748b" : "#94a3b8" }}>Select a Deal Room to inspect logs and manage status.</div>
              </div>
            ) : (
              <div className="ad-card ad-main">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10, paddingBottom: 10, borderBottom: `1px solid ${isLight ? "#e2e8f0" : "#23386b"}` }}>
                  <div style={{ fontSize: 12, lineHeight: 1.55, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span style={{ fontSize: 16, fontWeight: 800 }}>{selectedDeal.project_name || selectedDeal.id}</span>
                      <button type="button" onClick={() => setViewMode("banners")} className="ad-btn" style={{ fontSize: 11, padding: "4px 8px" }}>
                        ← All Database Banners
                      </button>
                    </div>
                    <div style={{ marginTop: 3 }}>
                      <strong>ID:</strong> {selectedDeal.id}{" "}
                      <button type="button" onClick={() => handleCopyRoomId(selectedDeal.id)} className="ad-id-chip" style={{ padding: "2px 7px", fontSize: 10.5 }}>
                        {copiedId === String(selectedDeal.id) ? "✓ Copied" : "Copy ID"}
                      </button>{" "}
                      • <strong>Created:</strong> {formatDateTime(selectedDeal.created_at)}
                    </div>
                    <div><strong>Party A:</strong> {selectedDeal.customer_name} ({selectedDeal.customer_email} | {selectedDeal.customer_phone || "—"})</div>
                    <div><strong>Party B:</strong> {selectedDeal.party_b_name} ({selectedDeal.party_b_email} | {selectedDeal.party_b_phone || "—"})</div>
                  </div>

                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button type="button" onClick={() => handleStatusChange(selectedDeal.id, "active")} className="ad-btn" style={{ borderColor: "#10b981", color: "#10b981" }}>
                      ✓ Set Active
                    </button>
                    <button type="button" onClick={() => handleStatusChange(selectedDeal.id, "closed")} className="ad-btn" style={{ borderColor: "#ef4444", color: "#ef4444" }}>
                      🔒 Close Room
                    </button>
                    <button type="button" onClick={() => handleMarkTicketSolved(selectedDeal.id)} className="ad-btn">
                      ✅ Resolve Ticket
                    </button>
                    <button type="button" onClick={() => setBackupModalDeal(selectedDeal)} className="ad-btn ad-btn-primary">
                      📥 Backup
                    </button>
                  </div>
                </div>

                <div className="ad-feed">
                  {visibleMessages.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        padding: "9px 12px",
                        borderRadius: 10,
                        background: isLight ? "#f8fafc" : "#081024",
                        border: `1px solid ${isLight ? "#e2e8f0" : "#23386b"}`,
                        fontSize: 12.5,
                        wordBreak: "break-word"
                      }}
                    >
                      <div style={{ fontSize: 11, opacity: 0.78, marginBottom: 3 }}>
                        <strong>{m.sender_name}</strong> ({m.sender_role}) • {m.sender_email || "System"} • {formatDateTime(m.created_at)}
                      </div>
                      <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.45 }}>{formatCleanMessage(m.content)}</div>
                      {m.file_url && (
                        <div style={{ marginTop: 4 }}>
                          <a href={m.file_url} target="_blank" rel="noreferrer" style={{ color: "#3b82f6", fontWeight: 700, fontSize: 11.5 }}>
                            📎 {m.file_name || "Attachment"} ↗
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                                  {adminFiles.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "8px 10px", borderRadius: 10, background: isLight ? "#eff6ff" : "#13254c", border: "1px solid #3b82f6", fontSize: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                    <strong>📎 Selected Attachments ({adminFiles.length}/5):</strong>
                    <div style={{ display: "flex", gap: 6 }}>
                      {adminFiles.length < 5 && (
                        <button type="button" onClick={() => adminFileInputRef.current?.click()} className="ad-btn" style={{ padding: "4px 8px", fontSize: 11 }}>
                          + Add More
                        </button>
                      )}
                      <button type="button" disabled={uploadingAdminFile} onClick={handleSendAdminFiles} className="ad-btn ad-btn-primary" style={{ padding: "4px 10px", fontSize: 11 }}>
                        {uploadingAdminFile ? "Uploading..." : `Send ${adminFiles.length} File${adminFiles.length > 1 ? "s" : ""} →`}
                      </button>
                      <button type="button" disabled={uploadingAdminFile} onClick={() => setAdminFiles([])} className="ad-btn" style={{ padding: "4px 8px", fontSize: 11 }}>
                        ✕
                      </button>
                    </div>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {adminFiles.map((f, idx) => (
                      <span key={`${f.name}_${idx}`} style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 8px", borderRadius: 6, background: isLight ? "#ffffff" : "#081024", border: `1px solid ${isLight ? "#cbd5e1" : "#2c447a"}`, fontSize: 11 }}>
                        {f.name}
                        <button type="button" onClick={() => setAdminFiles((prev) => prev.filter((_, i) => i !== idx))} style={{ background: "none", border: "none", color: "#ef4444", fontWeight: 800, cursor: "pointer" }}>
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleSendAdminMessage} style={{ display: "flex", gap: 8, paddingTop: 8, borderTop: `1px solid ${isLight ? "#e2e8f0" : "#23386b"}` }}>
                <input ref={adminFileInputRef} type="file" multiple={true} onChange={handleAdminFilePick} style={{ display: "none" }} />
                <button
                  type="button"
                  disabled={uploadingAdminFile || adminFiles.length >= 5}
                  onClick={() => adminFileInputRef.current?.click()}
                  className="ad-btn"
                  title={`Attach files (${adminFiles.length}/5)`}
                  aria-label="Attach files"
                  style={{ fontSize: 16, padding: "7px 12px" }}
                >
                  {uploadingAdminFile ? "⏳" : "📎"}
                </button>
                <input
                  type="text"
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Post an official Urjitam Admin message into this Deal Room..."
                  className="ad-input"
                />
                <button type="submit" className="ad-btn ad-btn-primary">Send Admin Note →</button>
              </form>
              </div>
            )}
          </div>
        )}
        {backupModalDeal && (
          <div onClick={() => setBackupModalDeal(null)} style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.78)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10000, padding: 16 }}>
            <div onClick={(e) => e.stopPropagation()} className="ad-card" style={{ width: "100%", maxWidth: 420, padding: 24 }}>
              <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>🛡️ Backup</h3>
              <p style={{ fontSize: 13.5, lineHeight: 1.55, marginBottom: 18 }}>
                Are you sure you want to download the chat backup for <strong>{backupModalDeal.project_name || backupModalDeal.id}</strong> ({backupModalDeal.id})?
              </p>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" onClick={() => setBackupModalDeal(null)} className="ad-btn">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = backupModalDeal;
                    setBackupModalDeal(null);
                    handleDownloadAdminAudit(target, roomMessages);
                  }}
                  className="ad-btn ad-btn-primary"
                >
                  Confirm &amp; Download
                </button>
              </div>
            </div>
          </div>
        )}

        {storedBackupsOpen && (
          <div onClick={() => setStoredBackupsOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.78)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10000, padding: 16 }}>
            <div onClick={(e) => e.stopPropagation()} className="ad-card" style={{ width: "100%", maxWidth: 560, maxHeight: "85dvh", display: "flex", flexDirection: "column", gap: 12, padding: 22 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ fontSize: 18, fontWeight: 800 }}>🗂️ Stored Room Backups (By Room ID)</h3>
                <button type="button" onClick={() => setStoredBackupsOpen(false)} className="ad-btn">✕ Close</button>
              </div>

              <input
                type="text"
                value={backupSearchId}
                onChange={(e) => setBackupSearchId(e.target.value)}
                placeholder="Search by Room ID (e.g., DS-1001) or Project Name..."
                className="ad-input"
              />

              <div style={{ overflowY: "auto", display: "flex", flexDirection: "column", gap: 8, paddingRight: 2 }}>
                {storedBackups
                  .filter((b) => {
                    if (!backupSearchId.trim()) return true;
                    const q = backupSearchId.trim().toLowerCase();
                    return (
                      String(b.room_id || "").toLowerCase().includes(q) ||
                      String(b.project_name || "").toLowerCase().includes(q)
                    );
                  })
                  .map((b) => (
                    <div
                      key={b.rowId}
                      style={{
                        padding: "11px 13px",
                        borderRadius: 11,
                        border: `1px solid ${isLight ? "#cbd5e1" : "#23386b"}`,
                        background: isLight ? "#f8fafc" : "#081024",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 10,
                        flexWrap: "wrap"
                      }}
                    >
                      <div style={{ fontSize: 12.5, lineHeight: 1.45 }}>
                        <div style={{ fontWeight: 800 }}>{b.room_id} — {b.project_name}</div>
                        <div style={{ fontSize: 11, opacity: 0.8 }}>
                          Closed: {formatDateTime(b.closed_at)} • {b.message_count || 0} messages
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const blob = new Blob([b.transcript_text || ""], { type: "text/plain;charset=utf-8" });
                          const a = document.createElement("a");
                          a.href = URL.createObjectURL(blob);
                          a.download = `${b.room_id}_Backup.txt`;
                          a.click();
                        }}
                        className="ad-btn ad-btn-primary"
                      >
                        📥 Download {b.room_id}
                      </button>
                    </div>
                  ))}
                {storedBackups.length === 0 && (
                  <div style={{ fontSize: 13, opacity: 0.75, padding: "12px 0" }}>
                    No closed room backups stored yet. Closing any room via &ldquo;🔒 Close Room&rdquo; will save its backup here automatically.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
