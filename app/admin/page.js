"use client";
import { useEffect, useState } from "react";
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

function getInactivityInfo(lastIso) {
  if (!lastIso) return { label: "No activity yet", hours: 9999, isStale: true };
  const diffMs = Date.now() - new Date(lastIso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);

  if (mins < 60) return { label: `Active ${mins}m ago`, hours: 0, isStale: false };
  if (hours < 24) return { label: `Inactive ${hours}h ago`, hours, isStale: false };
  return { label: `Inactive ${days}d ${hours % 24}h`, hours, isStale: hours >= 48 };
}

function normalizeSearchQuery(raw) {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return "";
  const roomMatch = trimmed.match(/[?&]room=([^&\s]+)/);
  if (roomMatch && roomMatch[1]) {
    return decodeURIComponent(roomMatch[1]).trim();
  }
  return trimmed;
}

function formatCleanPreview(rawContent) {
  const txt = String(rawContent || "");
  if (txt.startsWith("[REPLY_JSON]")) {
    const nlIdx = txt.indexOf("\n");
    return nlIdx !== -1 ? `↩ ${txt.slice(nlIdx + 1)}` : txt;
  }
  return txt;
}

export default function AdminCommandCenter() {
  const [userEmail, setUserEmail] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loginInput, setLoginInput] = useState("");
  const [linkSent, setLinkSent] = useState(false);
  const [sending, setSending] = useState(false);

  const [theme, setTheme] = useState("dark");
  const [deals, setDeals] = useState([]);
  const [messagesByDeal, setMessagesByDeal] = useState({});
  const [filterTab, setFilterTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [busyRoomId, setBusyRoomId] = useState("");
  const [deleteModalRoom, setDeleteModalRoom] = useState(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [backupConfirmModal, setBackupConfirmModal] = useState(null);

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
    const code = params.get("code");
    if (code) {
      supabase.auth.exchangeCodeForSession(code).finally(() => {
        window.history.replaceState({}, "", `${window.location.origin}/admin`);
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
      setIsAdmin(false);
      return;
    }
    if (DEFAULT_OBSERVERS.includes(userEmail)) {
      setIsAdmin(true);
      return;
    }
    supabase.from("observer_team").select("email").eq("email", userEmail).maybeSingle()
      .then(({ data }) => setIsAdmin(Boolean(data)));
  }, [userEmail]);

  const loadAllRooms = async () => {
    const { data: dealsData } = await supabase
      .from("deals")
      .select("*")
      .order("created_at", { ascending: false });

    const { data: msgsData } = await supabase
      .from("messages")
      .select("id, deal_id, sender_name, sender_role, sender_email, content, file_name, file_url, created_at")
      .order("created_at", { ascending: false })
      .limit(2000);

    const grouped = {};
    (msgsData || []).forEach((m) => {
      if (!grouped[m.deal_id]) grouped[m.deal_id] = [];
      grouped[m.deal_id].push(m);
    });

    setDeals(dealsData || []);
    setMessagesByDeal(grouped);
  };

  useEffect(() => {
    if (!isAdmin) return;
    loadAllRooms();

    const channel = supabase.channel("admin-global-monitor")
      .on("postgres_changes", { event: "*", schema: "public", table: "deals" }, () => loadAllRooms())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => loadAllRooms())
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [isAdmin]);

  const sendAdminLogin = async (e) => {
    e.preventDefault();
    const target = loginInput.trim().toLowerCase();
    if (!target) return;
    setSending(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: target,
      options: { emailRedirectTo: `${window.location.origin}/admin` }
    });
    setSending(false);
    if (error) alert(error.message);
    else setLinkSent(true);
  };

  const copyLink = (roomId) => {
    const url = `${window.location.origin}/?room=${roomId}`;
    navigator.clipboard.writeText(url);
    setCopiedId(roomId);
    setTimeout(() => setCopiedId(""), 2000);
  };

  const markTicketResolved = async (room) => {
    if (!window.confirm(`Mark support ticket for Room "${room.id}" as RESOLVED and notify the customer?`)) return;
    setBusyRoomId(room.id);
    const { error } = await supabase.from("messages").insert({
      deal_id: room.id,
      sender_role: "Admin",
      sender_name: "Urjitam Admin",
      sender_email: userEmail,
      content: `✅ [TICKET RESOLVED] Your support ticket has been resolved by Urjitam Deal Shield Team (${userEmail}) on ${formatDateTime(new Date().toISOString())}.`
    });
    if (error) {
      alert("Error marking ticket resolved: " + error.message);
    } else {
      await loadAllRooms();
    }
    setBusyRoomId("");
  };
  const buildTranscriptHtml = (room, label = "BACKUP") => {
    const msgs = [...(messagesByDeal[room.id] || [])].reverse();
    const rowsHtml = msgs.map((m) => `
      <div style="border-bottom:1px solid #e2e8f0;padding:10px 0;">
        <div style="font-size:12px;color:#475569;"><strong>${m.sender_name || "User"}</strong> (${m.sender_role}) • ${formatDateTime(m.created_at)}</div>
        <div style="font-size:14px;color:#0f172a;margin-top:4px;white-space:pre-wrap;">${formatCleanPreview(m.content)}</div>
        ${m.file_name ? `<div style="font-size:12px;color:#2563eb;margin-top:4px;">📎 Attachment: ${m.file_name} (${m.file_url || ""})</div>` : ""}
      </div>
    `).join("");

    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Deal Shield Record - ${room.id}</title></head>
      <body style="font-family:Arial,sans-serif;max-width:800px;margin:30px auto;padding:20px;color:#0f172a;">
        <h2 style="color:#1d4ed8;margin-bottom:4px;">🛡️ Urjitam Deal Shield — Official Audit Transcript (${label})</h2>
        <p style="font-size:13px;color:#475569;"><strong>Room ID:</strong> ${room.id} | <strong>Created:</strong> ${formatDateTime(room.created_at)}</p>
        <p style="font-size:13px;color:#475569;"><strong>Backup Generated:</strong> ${formatDateTime(new Date().toISOString())}</p>
        <p style="font-size:13px;color:#475569;"><strong>Party A:</strong> ${room.customer_name || ""} (${room.customer_email || ""}) | <strong>Party B:</strong> ${room.party_b_name || ""} (${room.party_b_email || ""})</p>
        <hr style="margin:18px 0;border:none;border-top:2px solid #1d4ed8;" />
        ${rowsHtml || "<p>No messages recorded in this room.</p>"}
      </body></html>`;
  };

  const downloadOfflineTranscript = (room, label = "Backup") => {
    const htmlDoc = buildTranscriptHtml(room, label);
    const blob = new Blob([htmlDoc], { type: "text/html" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `DealShield_${room.id}_${label}.html`;
    a.click();
    return blob;
  };

  const changeRoomStatus = async (room, nextStatus) => {
    const labels = {
      active: "ACTIVATE / RESTORE",
      closed: "CLOSE & LOCK (with Automatic Cloud & Local Backup)",
      archived: "ARCHIVE (Move to Archived Vault)"
    };
    if (!window.confirm(`Are you sure you want to ${labels[nextStatus]} Room "${room.id}"?`)) return;

    setBusyRoomId(room.id);

    if (nextStatus === "closed") {
      const blob = downloadOfflineTranscript(room, "CLOSED");
      const closeBackupPath = `backups/DealShield_${room.id}_CLOSED_${Date.now()}.html`;
      await supabase.storage.from("deal-files").upload(closeBackupPath, blob, { contentType: "text/html", upsert: true });
    }

    const { error } = await supabase.from("deals").update({ status: nextStatus }).eq("id", room.id);
    if (error) {
      alert("Error updating room: " + error.message);
      setBusyRoomId("");
      return;
    }

    await supabase.from("messages").insert({
      deal_id: room.id,
      sender_role: "System",
      sender_name: "Deal Shield Admin",
      sender_email: userEmail,
      content: `🛡️ Room status set to ${nextStatus.toUpperCase()} by Urjitam Admin (${userEmail}).`
    });

    await loadAllRooms();
    setBusyRoomId("");
  };

  const executeDeleteWithAutoBackup = async () => {
    const room = deleteModalRoom;
    if (!room || deleteConfirmText.trim().toUpperCase() !== "DELETE") return;

    setBusyRoomId(room.id);
    try {
      const htmlDoc = buildTranscriptHtml(room, "DELETED");
      const blob = new Blob([htmlDoc], { type: "text/html" });

      const backupPath = `backups/DealShield_${room.id}_DELETED_${Date.now()}.html`;
      const { error: uploadErr } = await supabase.storage
        .from("deal-files")
        .upload(backupPath, blob, { contentType: "text/html", upsert: true });

      if (uploadErr) {
        alert("Cloud backup failed, deletion cancelled for safety: " + uploadErr.message);
        setBusyRoomId("");
        return;
      }

      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `DealShield_${room.id}_DELETED_Backup.html`;
      a.click();

      await supabase.from("messages").delete().eq("deal_id", room.id);
      const { error: delErr } = await supabase.from("deals").delete().eq("id", room.id);
      if (delErr) {
        alert("Backup saved, but room delete failed: " + delErr.message);
      } else {
        setDeleteModalRoom(null);
        setDeleteConfirmText("");
        alert(`✓ Automatic backup saved to Supabase Storage (${backupPath}) & downloaded locally. Room deleted.`);
        await loadAllRooms();
      }
    } catch (err) {
      alert("Backup/Delete error: " + err.message);
    }
    setBusyRoomId("");
  };
  return (
    <>
      <style>{ADMIN_STYLES}</style>
      <div className="adm-wrap">
        <div className="adm-topbar">
          <div>
            <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#bae6fd" }}>
              🛡️ Urjitam Deal Shield • Master Command Center
            </span>
            <h1 style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>All Deal Rooms &amp; Priority Support Queue</h1>
            <p style={{ fontSize: 12, color: "#dbeafe", marginTop: 4 }}>
              Admin: <strong>{userEmail}</strong> • Active: <strong>{activeDealsCount}</strong> • Open Tickets: <strong>{priorityCount}</strong> • Resolved: <strong>{resolvedTicketsCount}</strong> • Inactive 48h+: <strong>{inactiveDealsCount}</strong> • Archived: <strong>{archivedDeals.length}</strong>
            </p>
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

            <button
              type="button"
              onClick={() =>
                setBackupConfirmModal({
                  title: "Download Admin CSV Report?",
                  fileType: `Excel CSV Backup (${visibleDeals.length} Rooms)`,
                  description: `This will export all visible room details, party records, and ticket logs for the "${filterTab.toUpperCase()}" view to your device.`,
                  onConfirm: () => exportVisibleDealsCsv()
                })
              }
              className="adm-btn adm-btn-green"
              title="Download current view as Excel CSV"
            >
              📊 Export CSV ({visibleDeals.length})
            </button>
            <button onClick={loadAllRooms} className="adm-btn">↻ Refresh</button>
            <button onClick={() => supabase.auth.signOut()} className="adm-btn">Sign Out</button>
          </div>
        </div>

        <div className="adm-controls">
          <div className="adm-tabs">
            <button onClick={() => setFilterTab("all")} className={`adm-tab ${filterTab === "all" ? "active" : ""}`}>
              All Rooms ({nonArchivedDeals.length})
            </button>
            <button onClick={() => setFilterTab("active")} className={`adm-tab ${filterTab === "active" ? "active" : ""}`}>
              Active Deals ({activeDealsCount})
            </button>
            <button onClick={() => setFilterTab("priority")} className={`adm-tab ${filterTab === "priority" ? "active" : ""}`} style={priorityCount > 0 ? { borderColor: "#ef4444", color: filterTab === "priority" ? "#fff" : "#ef4444" } : {}}>
              🚨 Open Tickets ({priorityCount})
            </button>
            <button onClick={() => setFilterTab("resolved")} className={`adm-tab ${filterTab === "resolved" ? "active" : ""}`}>
              ✅ Resolved Tickets ({resolvedTicketsCount})
            </button>
            <button onClick={() => setFilterTab("inactive")} className={`adm-tab ${filterTab === "inactive" ? "active" : ""}`}>
              ⏱ Inactive 48h+ ({inactiveDealsCount})
            </button>
            <button onClick={() => setFilterTab("archived")} className={`adm-tab ${filterTab === "archived" ? "active" : ""}`}>
              🗄️ Archived Vault ({archivedDeals.length})
            </button>
          </div>

          <div className="adm-search-box">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Room Link, ID, Name, Email, Phone, Txn ID..."
              className="adm-search"
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery("")} className="adm-clear-btn" title="Clear search">
                ✕
              </button>
            )}
          </div>
        </div>
        <div className="adm-list">
          {visibleDeals.length === 0 && (
            <div style={{ textAlign: "center", padding: 40, color: isLight ? "#64748b" : "#94a3b8", background: isLight ? "#ffffff" : "#0b1833", border: `1px solid ${isLight ? "#cbd5e1" : "#1e3a6e"}`, borderRadius: 16 }}>
              No rooms match your search or filter.
            </div>
          )}

          {visibleDeals.map((room) => {
            const roomUrl = `/?room=${room.id}`;
            const isBusy = busyRoomId === room.id;
            const isTicketView = filterTab === "priority" || filterTab === "resolved";
            const cleanBody = room.latestMsg ? formatCleanPreview(room.latestMsg.content) : "";
            const rawPreview = room.latestMsg
              ? `${room.latestMsg.sender_name}: ${cleanBody || (room.latestMsg.file_name ? `📎 ${room.latestMsg.file_name}` : "Attachment")}`
              : "No messages sent yet.";
            const cleanPreviewText = rawPreview.includes("[SUPPORT TICKET]")
              ? `${room.latestMsg?.sender_name || "Participant"}: 🎫 Raised a support ticket`
              : rawPreview.includes("[TICKET RESOLVED]")
              ? "✅ Ticket marked as resolved"
              : rawPreview;

            return (
              <div
                key={room.id}
                className={`adm-row ${room.needsAdminAttention ? "priority" : ""} ${isTicketView ? "ticket-expanded" : ""}`}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
                    <span style={{ fontSize: 15, fontWeight: 800, color: isLight ? "#0f172a" : "#ffffff", fontFamily: "monospace" }}>
                      {room.id}
                    </span>
                    <span
                      className="adm-pill"
                      style={{
                        background: room.status === "active"
                          ? (isLight ? "#dcfce7" : "rgba(16,185,129,0.2)")
                          : room.status === "archived"
                          ? (isLight ? "#e0f2fe" : "rgba(56,189,248,0.2)")
                          : (isLight ? "#fef3c7" : "rgba(245,158,11,0.2)"),
                        color: room.status === "active"
                          ? (isLight ? "#15803d" : "#6ee7b7")
                          : room.status === "archived"
                          ? (isLight ? "#0369a1" : "#7dd3fc")
                          : (isLight ? "#b45309" : "#fcd34d")
                      }}
                    >
                      {String(room.status || "pending").toUpperCase()}
                    </span>

                    {room.needsAdminAttention && (
                      <button
                        type="button"
                        onClick={() => setFilterTab("priority")}
                        className="adm-pill"
                        style={{ background: "#dc2626", color: "#ffffff", border: "none", cursor: "pointer" }}
                        title="Click to open ticket details in Open Tickets tab"
                      >
                        {room.attentionReason} • View
                      </button>
                    )}

                    {room.ticketStatus === "resolved" && (
                      <span
                        className="adm-pill"
                        style={{
                          background: isLight ? "#dcfce7" : "rgba(16,185,129,0.25)",
                          color: isLight ? "#15803d" : "#6ee7b7",
                          border: "1px solid #10b981"
                        }}
                      >
                        ✅ TICKET RESOLVED
                      </span>
                    )}
                  </div>

                  <div style={{ fontSize: 11, color: isLight ? "#2563eb" : "#93c5fd", marginBottom: 4 }}>
                    <strong>Messages:</strong> {room.totalMessages} • <strong>Created:</strong> {formatDateTime(room.created_at)}
                  </div>

                  <div style={{ fontSize: 11, color: isLight ? "#475569" : "#94a3b8" }}>
                    <strong>Parties:</strong> {room.customer_name || "Party A"} &amp; {room.party_b_name || "Party B"}
                  </div>
                </div>
                <div style={{ background: isLight ? "#f8fafc" : "#071126", border: `1px solid ${isLight ? "#e2e8f0" : "#1e3a6e"}`, borderRadius: 12, padding: "10px 14px", minWidth: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginBottom: 4 }}>
                    <span style={{ color: room.inactivity.isStale ? "#ef4444" : (isLight ? "#0284c7" : "#38bdf8"), fontWeight: 700 }}>
                      ⏱ {room.inactivity.label}
                    </span>
                    <span style={{ color: isLight ? "#64748b" : "#64748b" }}>
                      {room.latestMsg ? formatDateTime(room.latestMsg.created_at) : ""}
                    </span>
                  </div>

                  {!isTicketView && (
                    <p style={{ fontSize: 13, color: room.needsAdminAttention ? (isLight ? "#0f172a" : "#ffffff") : (isLight ? "#334155" : "#cbd5e1"), fontWeight: room.needsAdminAttention ? 700 : 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {cleanPreviewText}
                    </p>
                  )}

                  {isTicketView && room.ticketDetails && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4 }}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 12, color: isLight ? "#1e293b" : "#e2e8f0" }}>
                        <span><strong>🏢 Company:</strong> {room.ticketDetails.company}</span>
                        <span><strong>🆔 Room ID:</strong> <code>{room.id}</code></span>
                        <span><strong>📧 Email:</strong> {room.ticketDetails.email}</span>
                        {room.ticketDetails.phone && <span><strong>📱 Phone:</strong> {room.ticketDetails.phone}</span>}
                      </div>

                      <div
                        style={{
                          fontSize: 13,
                          color: isLight ? "#0f172a" : "#ffffff",
                          background: room.ticketStatus === "resolved"
                            ? (isLight ? "#dcfce7" : "rgba(16,185,129,0.14)")
                            : (isLight ? "#fee2e2" : "rgba(220,38,38,0.18)"),
                          border: `1px solid ${room.ticketStatus === "resolved" ? "rgba(16,185,129,0.45)" : "rgba(239,68,68,0.45)"}`,
                          padding: "10px 12px",
                          borderRadius: 8,
                          whiteSpace: "pre-wrap",
                          lineHeight: 1.45
                        }}
                      >
                        <strong>Query:</strong> {room.ticketDetails.query}
                      </div>

                      {room.resolvedInfo && (
                        <div style={{ fontSize: 11, color: isLight ? "#15803d" : "#6ee7b7", fontWeight: 600 }}>✅ {room.resolvedInfo}</div>
                      )}

                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {room.ticketDetails.phone && (
                          <a href={`tel:${room.ticketDetails.phone}`} className="adm-btn adm-btn-green">
                            📞 Call {room.ticketDetails.phone}
                          </a>
                        )}
                        {room.ticketDetails.email && (
                          <a href={`mailto:${room.ticketDetails.email}?subject=Urjitam Deal Shield Support (Room ${room.id})`} className="adm-btn">
                            ✉️ Email
                          </a>
                        )}
                        <a href={roomUrl} target="_blank" rel="noreferrer" className="adm-btn adm-btn-primary">
                          Visit Room →
                        </a>
                        {room.needsAdminAttention && (
                          <button
                            disabled={isBusy}
                            type="button"
                            onClick={() => markTicketResolved(room)}
                            className="adm-btn adm-btn-green"
                            style={{ background: "#059669", color: "#ffffff" }}
                          >
                            ✓ Mark Ticket Resolved
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {isTicketView && !room.ticketDetails && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4 }}>
                      <p style={{ fontSize: 13, color: isLight ? "#0f172a" : "#ffffff", whiteSpace: "pre-wrap" }}>{rawPreview}</p>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        <a href={roomUrl} target="_blank" rel="noreferrer" className="adm-btn adm-btn-primary">
                          Visit Room →
                        </a>
                        {room.needsAdminAttention && (
                          <button
                            disabled={isBusy}
                            type="button"
                            onClick={() => markTicketResolved(room)}
                            className="adm-btn adm-btn-green"
                            style={{ background: "#059669", color: "#ffffff" }}
                          >
                            ✓ Mark Alert Resolved
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: isTicketView ? "flex-start" : "flex-end" }}>
                  <button
                    type="button"
                    onClick={() =>
                      setBackupConfirmModal({
                        title: `Download Room ${room.id} Backup?`,
                        fileType: "Official HTML Audit Transcript",
                        description: `This will download a complete offline HTML backup of all chat messages, timestamps, and file links for Room "${room.id}".`,
                        onConfirm: () => downloadOfflineTranscript(room, "Backup")
                      })
                    }
                    className="adm-btn"
                    title="Download HTML transcript"
                  >
                    📥 Backup
                  </button>

                  {room.status !== "active" && (
                    <button disabled={isBusy} type="button" onClick={() => changeRoomStatus(room, "active")} className="adm-btn adm-btn-green">
                      {room.status === "archived" ? "♻️ Restore" : "✓ Activate"}
                    </button>
                  )}

                  {room.status === "active" && (
                    <button disabled={isBusy} type="button" onClick={() => changeRoomStatus(room, "closed")} className="adm-btn adm-btn-amber" title="Close room & auto-save backup">
                      🔒 Close
                    </button>
                  )}

                  {room.status !== "archived" && (
                    <button disabled={isBusy} type="button" onClick={() => changeRoomStatus(room, "archived")} className="adm-btn" title="Move room to Archived Vault">
                      🗄️ Archive
                    </button>
                  )}

                  <button
                    disabled={isBusy}
                    type="button"
                    onClick={() => { setDeleteModalRoom(room); setDeleteConfirmText(""); }}
                    className="adm-btn adm-btn-red"
                    title="Auto-backup to cloud & delete room"
                  >
                    🗑️ Delete
                  </button>

                  <button type="button" onClick={() => copyLink(room.id)} className="adm-btn">
                    {copiedId === room.id ? "✓ Copied" : "🔗 Link"}
                  </button>

                  <a href={roomUrl} target="_blank" rel="noreferrer" className="adm-btn adm-btn-primary">
                    Open →
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {deleteModalRoom && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.85)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}>
            <div style={{ width: "100%", maxWidth: 440, background: isLight ? "#ffffff" : "#0b1833", border: "1.5px solid #ef4444", borderRadius: 18, padding: 24, boxShadow: "0 20px 50px rgba(0,0,0,0.65)" }}>
              <h3 style={{ fontSize: 18, color: "#ef4444", marginBottom: 8 }}>⚠️ Confirm Permanent Room Deletion</h3>
              <p style={{ fontSize: 13, color: isLight ? "#334155" : "#cbd5e1", lineHeight: 1.5, marginBottom: 12 }}>
                You are about to permanently delete Room <strong>{deleteModalRoom.id}</strong>.
                An automatic HTML backup will be saved to <strong>Supabase Storage (deal-files/backups/)</strong> and downloaded to your device first.
              </p>
              <label style={{ display: "block", fontSize: 12, color: isLight ? "#1e3a8a" : "#93c5fd", marginBottom: 6 }}>
                Type <strong>DELETE</strong> below to confirm:
              </label>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="Type DELETE"
                className="adm-search"
                style={{ marginBottom: 16 }}
              />
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button
                  type="button"
                  onClick={() => { setDeleteModalRoom(null); setDeleteConfirmText(""); }}
                  className="adm-btn"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleteConfirmText.trim().toUpperCase() !== "DELETE" || busyRoomId === deleteModalRoom.id}
                  onClick={executeDeleteWithAutoBackup}
                  className="adm-btn adm-btn-red"
                  style={{ background: deleteConfirmText.trim().toUpperCase() === "DELETE" ? "#dc2626" : undefined, color: "#fff" }}
                >
                  {busyRoomId === deleteModalRoom.id ? "Backing up & Deleting..." : "Backup & Delete Room"}
                </button>
              </div>
            </div>
          </div>
        )}

        {backupConfirmModal && (
          <div
            onClick={() => setBackupConfirmModal(null)}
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
              style={{
                width: "100%",
                maxWidth: 420,
                background: isLight ? "#ffffff" : "#0b1833",
                border: `1.5px solid ${isLight ? "#cbd5e1" : "#2d5599"}`,
                borderRadius: 18,
                padding: 24,
                boxShadow: "0 20px 50px rgba(0, 0, 0, 0.65)",
                color: isLight ? "#0f172a" : "#f8fafc"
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
                  <h3 style={{ fontSize: 16, fontWeight: 800, margin: 0 }}>{backupConfirmModal.title}</h3>
                  <span style={{ fontSize: 11, fontWeight: 600, color: "#3b82f6" }}>{backupConfirmModal.fileType}</span>
                </div>
              </div>

              <p style={{ fontSize: 13, color: isLight ? "#475569" : "#cbd5e1", lineHeight: 1.55, marginBottom: 20 }}>
                {backupConfirmModal.description}
              </p>

              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setBackupConfirmModal(null)} className="adm-btn">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const runDownload = backupConfirmModal.onConfirm;
                    setBackupConfirmModal(null);
                    if (typeof runDownload === "function") runDownload();
                  }}
                  className="adm-btn adm-btn-primary"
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
