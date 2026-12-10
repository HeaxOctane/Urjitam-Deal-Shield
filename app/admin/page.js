"use client";
import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://" + "ffqihfqovtvkhplihurh" + ".supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmcWloZnFvdnR2a2hwbGlodXJoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MjQ0NzcsImV4cCI6MjExMjIwMDQ3N30.O6As4Z60FWyH3MJPVxMY12jLs47CmoVqsYbuARsMK_o";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const MASTER_ADMINS = ["info@urjitamgroup.com", "tohexaoctane@gmail.com"];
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

function getInactivityInfo(iso) {
  if (!iso) return { label: "No activity", isStale: false, hours: 0 };
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  if (mins < 2) return { label: "Just now", isStale: false, hours: 0 };
  if (mins < 60) return { label: `${mins}m ago`, isStale: false, hours: 0 };
  if (hours < 24) return { label: `${hours}h ago`, isStale: false, hours };
  return { label: `${days}d ${hours % 24}h ago`, isStale: days >= 3, hours };
}

function parseTicketDetails(rawContent) {
  const txt = String(rawContent || "");
  if (!txt.includes("[SUPPORT TICKET]")) return null;
  const lines = txt.split("\n");
  const info = { company: "Not Specified", email: "", phone: "", query: "" };
  let inQuery = false;
  const queryLines = [];

  for (const line of lines) {
    if (line.startsWith("Company:")) {
      info.company = line.replace("Company:", "").trim() || "Not Specified";
    } else if (line.startsWith("Email:")) {
      info.email = line.replace("Email:", "").trim();
    } else if (line.startsWith("Phone:")) {
      info.phone = line.replace("Phone:", "").trim();
    } else if (line.startsWith("Query:")) {
      inQuery = true;
      queryLines.push(line.replace("Query:", "").trim());
    } else if (inQuery) {
      queryLines.push(line);
    }
  }
  info.query = queryLines.join("\n").trim();
  return info;
}

function formatCleanPreview(raw) {
  const txt = String(raw || "");
  if (txt.startsWith("[PIN_MSG]")) return "📌 Pinned a message in chat";
  if (txt.startsWith("[UNPIN_MSG]")) return "Unpinned a message";
  if (txt.startsWith("[REPLY_JSON]")) {
    const nlIdx = txt.indexOf("\n");
    return nlIdx !== -1 ? `↩ ${txt.slice(nlIdx + 1)}` : txt;
  }
  return txt;
}
export default function AdminCommandCenter() {
  const [userEmail, setUserEmail] = useState("");
  const [adminName, setAdminName] = useState("Urjitam Admin");
  const [authLoading, setAuthLoading] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);

  const [loginInput, setLoginInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [verifyingLogin, setVerifyingLogin] = useState(false);

  const [theme, setTheme] = useState("dark");
  const [deals, setDeals] = useState([]);
  const [loadingDeals, setLoadingDeals] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterTab, setFilterTab] = useState("all");
  const [copiedId, setCopiedId] = useState("");
  const [busyRoomId, setBusyRoomId] = useState("");

  // Dropdown & Modal states
  const [openHeaderMenu, setOpenHeaderMenu] = useState(false);
  const [openRowMenuId, setOpenRowMenuId] = useState("");
  const [deleteModalRoom, setDeleteModalRoom] = useState(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [backupConfirmModal, setBackupConfirmModal] = useState(null);

  // Admin Team Management state (#9)
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminTeamList, setAdminTeamList] = useState([]);
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [savingAdmin, setSavingAdmin] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("ds_theme_mode");
    if (saved === "light" || saved === "dark") {
      setTheme(saved);
    } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) {
      setTheme("light");
    } else {
      setTheme("dark");
    }
  }, []);

  const toggleThemeMode = (nextMode) => {
    setTheme(nextMode);
    localStorage.setItem("ds_theme_mode", nextMode);
  };

  useEffect(() => {
    const savedEmail = localStorage.getItem("ds_verified_email")?.toLowerCase().trim() || "";
    if (savedEmail) {
      checkAdminAccess(savedEmail).then((res) => {
        setUserEmail(savedEmail);
        setIsAuthorized(res.ok);
        setAdminName(res.name || "Urjitam Admin");
        setAuthLoading(false);
      });
    } else {
      setAuthLoading(false);
    }
  }, []);

  const checkAdminAccess = async (email) => {
    const clean = email.toLowerCase().trim();
    const { data } = await supabase.from("observer_team").select("email, name").eq("email", clean).maybeSingle();
    if (MASTER_ADMINS.includes(clean)) {
      return { ok: true, name: data?.name || "Urjitam Admin" };
    }
    if (data) {
      return { ok: true, name: data.name || "Urjitam Admin" };
    }
    return { ok: false, name: "" };
  };

  const handleAdminEmailLogin = async (e) => {
    e.preventDefault();
    const target = loginInput.trim().toLowerCase();
    if (!target) return;
    setVerifyingLogin(true);
    setLoginError("");

    const res = await checkAdminAccess(target);
    if (!res.ok) {
      setLoginError("Access Denied: This email ID is not listed in Urjitam Admin Team.");
      setVerifyingLogin(false);
      return;
    }

    localStorage.setItem("ds_verified_email", target);
    setUserEmail(target);
    setAdminName(res.name);
    setIsAuthorized(true);
    setVerifyingLogin(false);
  };

  const handleSignOut = () => {
    localStorage.removeItem("ds_verified_email");
    setUserEmail("");
    setIsAuthorized(false);
    setOpenHeaderMenu(false);
  };
  const loadAdminTeam = async () => {
    const { data } = await supabase.from("observer_team").select("*").order("created_at", { ascending: true });
    setAdminTeamList(data || []);
  };

  const handleAddAdmin = async (e) => {
    e.preventDefault();
    const cleanEmail = newAdminEmail.trim().toLowerCase();
    const cleanName = newAdminName.trim() || "Urjitam Admin";
    if (!cleanEmail) return;

    setSavingAdmin(true);
    const { error } = await supabase.from("observer_team").upsert({
      email: cleanEmail,
      name: cleanName,
      added_by: userEmail
    });

    if (error) {
      alert("Could not add admin: " + error.message);
    } else {
      setNewAdminName("");
      setNewAdminEmail("");
      await loadAdminTeam();
    }
    setSavingAdmin(false);
  };

  const handleRemoveAdmin = async (targetEmail) => {
    const clean = targetEmail.toLowerCase().trim();
    if (MASTER_ADMINS.includes(clean)) {
      alert("Master Admin accounts cannot be removed.");
      return;
    }
    if (!window.confirm(`Remove Admin privileges for ${clean}?`)) return;
    setSavingAdmin(true);
    await supabase.from("observer_team").delete().eq("email", clean);
    await loadAdminTeam();
    setSavingAdmin(false);
  };

  const fetchAllDealsAndTelemetry = async () => {
    setLoadingDeals(true);
    const [{ data: dealsData }, { data: msgsData }] = await Promise.all([
      supabase.from("deals").select("*").order("created_at", { ascending: false }),
      supabase.from("messages").select("id, deal_id, sender_name, sender_role, content, file_name, file_url, created_at").order("created_at", { ascending: true })
    ]);

    const msgMap = {};
    (msgsData || []).forEach((m) => {
      if (!msgMap[m.deal_id]) msgMap[m.deal_id] = [];
      msgMap[m.deal_id].push(m);
    });

    const enriched = (dealsData || []).map((d) => {
      const roomMsgs = msgMap[d.id] || [];
      const latestMsg = roomMsgs.length > 0 ? roomMsgs[roomMsgs.length - 1] : null;
      const lastActivityIso = latestMsg ? latestMsg.created_at : d.created_at;
      const inactivity = getInactivityInfo(lastActivityIso);

      let ticketStatus = "none";
      let latestTicketMsg = null;
      let resolvedInfo = "";
      let attentionReason = "";

      for (const m of roomMsgs) {
        const txt = String(m.content || "");
        const upper = txt.toUpperCase();
        if (upper.includes("[SUPPORT TICKET]")) {
          ticketStatus = "open";
          latestTicketMsg = m;
          attentionReason = "🎫 Support Ticket Raised";
        } else if (upper.includes("URJITAM") || upper.includes("ADMIN") || upper.includes("DISPUTE") || upper.includes("HELP")) {
          if (m.sender_role !== "System" && m.sender_role !== "Admin" && ticketStatus !== "open") {
            ticketStatus = "open";
            latestTicketMsg = m;
            attentionReason = "⚠️ Mentioned Urjitam / Help";
          }
        }
        if (upper.includes("[TICKET RESOLVED]")) {
          ticketStatus = "resolved";
          resolvedInfo = txt.replace("[TICKET RESOLVED]", "").trim();
          attentionReason = "";
        }
      }

      const needsAdminAttention = ticketStatus === "open";
      const ticketDetails = latestTicketMsg ? parseTicketDetails(latestTicketMsg.content) : null;

      return {
        ...d,
        totalMessages: roomMsgs.length,
        roomMessages: roomMsgs,
        latestMsg,
        lastActivityIso,
        inactivity,
        needsAdminAttention,
        attentionReason,
        ticketStatus,
        ticketDetails,
        resolvedInfo
      };
    });

    setDeals(enriched);
    setLoadingDeals(false);
  };

  useEffect(() => {
    if (!isAuthorized) return;
    fetchAllDealsAndTelemetry();
    loadAdminTeam();

    const channel = supabase.channel("admin-command-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "deals" }, () => fetchAllDealsAndTelemetry())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => fetchAllDealsAndTelemetry())
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [isAuthorized]);
  const buildBackupHtml = (room, label = "Audit Transcript") => {
    const msgs = (room.roomMessages || []).filter((m) => {
      const c = String(m.content || "");
      return !c.startsWith("[PIN_MSG]") && !c.startsWith("[UNPIN_MSG]");
    });

    const rowsHtml = msgs.map((m) => {
      const cleanBody = formatCleanPreview(m.content);
      return `
        <div style="border-bottom:1px solid #e2e8f0;padding:10px 0;">
          <div style="font-size:12px;color:#475569;"><strong>${m.sender_name || "Participant"}</strong> (${m.sender_role}) • ${formatDateTime(m.created_at)}</div>
          <div style="font-size:14px;color:#0f172a;margin-top:4px;white-space:pre-wrap;">${cleanBody}</div>
          ${m.file_name ? `<div style="font-size:12px;color:#2563eb;margin-top:4px;">📎 File: ${m.file_name} (${m.file_url || ""})</div>` : ""}
        </div>
      `;
    }).join("");

    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Deal Shield ${label} - ${room.id}</title></head>
      <body style="font-family:Arial,sans-serif;max-width:800px;margin:30px auto;padding:20px;color:#0f172a;">
        <h2 style="color:#1d4ed8;margin-bottom:4px;">🛡️ Urjitam Deal Shield — ${label}</h2>
        <p style="font-size:13px;color:#475569;"><strong>Project:</strong> ${room.title || room.id} | <strong>Room ID:</strong> ${room.id} | <strong>Status:</strong> ${String(room.status || "pending").toUpperCase()} | <strong>Generated:</strong> ${formatDateTime(new Date().toISOString())}</p>
        <p style="font-size:13px;color:#475569;"><strong>Party A:</strong> ${room.customer_name || "Party A"} | <strong>Party B:</strong> ${room.party_b_name || "Party B"}</p>
        <hr style="margin:18px 0;border:none;border-top:2px solid #1d4ed8;" />
        ${rowsHtml || "<p>No messages recorded in this room.</p>"}
      </body></html>`;
  };

  const downloadOfflineTranscript = (room, label = "Audit Transcript") => {
    const htmlDoc = buildBackupHtml(room, label);
    const blob = new Blob([htmlDoc], { type: "text/html" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `DealShield_${room.id}_${label.replace(/\s+/g, "_")}.html`;
    a.click();
  };

  const uploadCloudBackup = async (room, reasonTag) => {
    const htmlDoc = buildBackupHtml(room, `${reasonTag} Backup`);
    const blob = new Blob([htmlDoc], { type: "text/html" });
    const path = `backups/${room.id}_${reasonTag}_${Date.now()}.html`;
    await supabase.storage.from("deal-files").upload(path, blob, { contentType: "text/html", upsert: true });
  };

  const markTicketResolved = async (room) => {
    setBusyRoomId(room.id);
    // Display ONLY Admin's Name (no email ID exposed in chat room)
    const displayAdmin = adminName || "Urjitam Admin";
    await supabase.from("messages").insert({
      deal_id: room.id,
      sender_role: "System",
      sender_name: displayAdmin,
      sender_email: userEmail,
      content: `[TICKET RESOLVED] Support ticket resolved by ${displayAdmin} on ${formatDateTime(new Date().toISOString())}.`
    });
    await fetchAllDealsAndTelemetry();
    setBusyRoomId("");
  };

  const changeRoomStatus = async (room, newStatus) => {
    setBusyRoomId(room.id);
    setOpenRowMenuId("");
    if (newStatus === "closed" || newStatus === "archived") {
      await uploadCloudBackup(room, newStatus.toUpperCase());
    }
    const { error } = await supabase.from("deals").update({ status: newStatus }).eq("id", room.id);
    if (!error) {
      await supabase.from("messages").insert({
        deal_id: room.id,
        sender_role: "System",
        sender_name: "Deal Shield",
        sender_email: userEmail,
        content: `🛡️ Room status updated to ${newStatus.toUpperCase()} by ${adminName || "Urjitam Admin"}.`
      });
      await fetchAllDealsAndTelemetry();
    } else {
      alert("Status update failed: " + error.message);
    }
    setBusyRoomId("");
  };

  const executeDeleteWithAutoBackup = async () => {
    if (!deleteModalRoom) return;
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") return;

    const target = deleteModalRoom;
    setBusyRoomId(target.id);

    await uploadCloudBackup(target, "DELETED");
    downloadOfflineTranscript(target, "Final_Deleted_Backup");

    await supabase.from("messages").delete().eq("deal_id", target.id);
    const { error } = await supabase.from("deals").delete().eq("id", target.id);

    setBusyRoomId("");
    setDeleteModalRoom(null);
    setDeleteConfirmText("");

    if (error) {
      alert("Could not delete room: " + error.message);
    } else {
      await fetchAllDealsAndTelemetry();
    }
  };

  const exportAllDealsCsv = () => {
    const headers = ["Room ID", "Project Name", "Status", "Party A", "Party B", "Total Messages", "Ticket Status", "Created At", "Last Activity"];
    const rows = deals.map((d) => [
      d.id,
      d.title || "",
      d.status || "pending",
      d.customer_name || "",
      d.party_b_name || "",
      d.totalMessages,
      d.ticketStatus,
      formatDateTime(d.created_at),
      formatDateTime(d.lastActivityIso)
    ]);
    const csvContent = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Urjitam_DealShield_AdminReport_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const copyLink = (id) => {
    navigator.clipboard.writeText(`${window.location.origin}/?room=${id}`);
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 2000);
  };
  const isLight = theme === "light";

  const ADMIN_STYLES = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: ${isLight ? "#f1f5f9" : "#060e21"}; color: ${isLight ? "#0f172a" : "#f1f5f9"}; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .adm-shell { min-height: 100vh; max-width: 1200px; margin: 0 auto; padding: 24px 18px 60px; }
    .adm-banner { background: ${isLight ? "linear-gradient(135deg, #1e3a8a 0%, #2563eb 75%, #0284c7 100%)" : "linear-gradient(135deg, #0b2254 0%, #1d4ed8 75%, #0284c7 100%)"}; border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 20px; padding: 22px 26px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 22px; box-shadow: ${isLight ? "0 14px 30px rgba(30, 58, 138, 0.18)" : "0 18px 45px rgba(2, 8, 23, 0.7)"}; position: relative; z-index: 40; }
    .adm-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 12px; margin-bottom: 20px; }
    .adm-stat-card { background: ${isLight ? "#ffffff" : "#0b1833"}; border: 1px solid ${isLight ? "#cbd5e1" : "#1e3a6e"}; border-radius: 14px; padding: 15px 16px; box-shadow: ${isLight ? "0 4px 12px rgba(15, 23, 42, 0.04)" : "none"}; }
    .adm-controls { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; margin-bottom: 16px; }
    .adm-tabs { display: flex; flex-wrap: wrap; gap: 7px; }
    .adm-tab { background: ${isLight ? "#ffffff" : "#0b1833"}; border: 1px solid ${isLight ? "#cbd5e1" : "#1e3a6e"}; color: ${isLight ? "#475569" : "#93c5fd"}; padding: 8px 13px; border-radius: 10px; font-size: 12.5px; font-weight: 600; cursor: pointer; }
    .adm-tab.active { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .adm-search { background: ${isLight ? "#ffffff" : "#0b1833"}; border: 1.5px solid ${isLight ? "#cbd5e1" : "#234275"}; color: ${isLight ? "#0f172a" : "#f8fafc"}; padding: 9px 14px; border-radius: 10px; font-size: 13px; min-width: 260px; outline: none; }
    .adm-search:focus { border-color: #2563eb; }
    .adm-card { background: ${isLight ? "#ffffff" : "#0b1833"}; border: 1px solid ${isLight ? "#cbd5e1" : "#1e3a6e"}; border-radius: 16px; padding: 18px 20px; margin-bottom: 14px; box-shadow: ${isLight ? "0 4px 14px rgba(15, 23, 42, 0.05)" : "none"}; position: relative; }
    .adm-card.alert { border-color: rgba(245, 158, 11, 0.7); box-shadow: 0 0 24px rgba(245, 158, 11, 0.14); }
    .adm-card.stale { border-color: rgba(239, 68, 68, 0.55); }
    .adm-btn { background: ${isLight ? "#f8fafc" : "#163163"}; border: 1px solid ${isLight ? "#cbd5e1" : "#2d5599"}; color: ${isLight ? "#1e293b" : "#e0f2fe"}; padding: 7px 12px; border-radius: 9px; font-size: 12px; font-weight: 600; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 5px; }
    .adm-btn:hover { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .adm-btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .adm-btn-header { background: rgba(255, 255, 255, 0.14); border: 1px solid rgba(255, 255, 255, 0.28); color: #ffffff; padding: 8px 13px; border-radius: 10px; font-size: 12px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; text-decoration: none; }
    .adm-btn-header:hover { background: rgba(255, 255, 255, 0.24); }
    .adm-dropdown { position: absolute; right: 0; top: calc(100% + 6px); min-width: 225px; background: ${isLight ? "#ffffff" : "#0b1833"}; border: 1.5px solid ${isLight ? "#cbd5e1" : "#2d5599"}; border-radius: 13px; padding: 7px; box-shadow: 0 18px 42px rgba(2, 8, 23, 0.55); z-index: 95; display: flex; flex-direction: column; gap: 3px; }
    .adm-dd-item { width: 100%; background: transparent; border: none; color: ${isLight ? "#0f172a" : "#e2e8f0"}; padding: 9px 11px; border-radius: 8px; font-size: 12.5px; font-weight: 600; text-align: left; cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 8px; text-decoration: none; }
    .adm-dd-item:hover { background: ${isLight ? "#eff6ff" : "#163163"}; color: ${isLight ? "#1d4ed8" : "#ffffff"}; }
    .adm-badge { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; padding: 3px 9px; border-radius: 999px; }
    .adm-input { width: 100%; background: ${isLight ? "#f8fafc" : "#081226"}; border: 1.5px solid ${isLight ? "#cbd5e1" : "#2d5599"}; color: ${isLight ? "#0f172a" : "#f8fafc"}; padding: 10px 13px; border-radius: 10px; font-size: 13.5px; outline: none; }
  `;

  if (authLoading) {
    return (
      <div style={{ minHeight: "100vh", background: isLight ? "#f1f5f9" : "#060e21", color: isLight ? "#1d4ed8" : "#93c5fd", display: "flex", alignItems: "center", justifyContent: "center" }}>
        Loading Urjitam Admin Command Center...
      </div>
    );
  }

  if (!userEmail || !isAuthorized) {
    return (
      <>
        <style>{ADMIN_STYLES}</style>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ background: isLight ? "#ffffff" : "#0b1833", border: `1px solid ${isLight ? "#cbd5e1" : "#1e3a6e"}`, borderRadius: 18, padding: 28, maxWidth: 420, width: "100%", boxShadow: "0 18px 45px rgba(2, 8, 23, 0.35)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <h2 style={{ fontSize: 20, fontWeight: 800 }}>🛡️ Admin Command Center</h2>
              <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="adm-btn">
                {isLight ? "🌙 Dark" : "☀️ Light"}
              </button>
            </div>
            <p style={{ fontSize: 13, color: isLight ? "#475569" : "#93c5fd", marginBottom: 16 }}>
              Enter your authorized Urjitam Admin email ID for instant console access.
            </p>
            {loginError && (
              <div style={{ background: "rgba(239, 68, 68, 0.14)", border: "1px solid #ef4444", color: isLight ? "#b91c1c" : "#fca5a5", padding: "10px 12px", borderRadius: 10, fontSize: 12.5, marginBottom: 14 }}>
                {loginError}
              </div>
            )}
            <form onSubmit={handleAdminEmailLogin} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <input
                type="email"
                required
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                placeholder="admin@urjitamgroup.com"
                className="adm-input"
              />
              <button disabled={verifyingLogin} type="submit" style={{ background: "#2563eb", color: "#fff", border: "none", padding: 12, borderRadius: 10, fontWeight: 700, cursor: "pointer", fontSize: 14 }}>
                {verifyingLogin ? "Verifying..." : "Enter Admin Console →"}
              </button>
            </form>
          </div>
        </div>
      </>
    );
  }

  const totalCount = deals.length;
  const activeCount = deals.filter((d) => d.status === "active").length;
  const attentionCount = deals.filter((d) => d.needsAdminAttention).length;
  const staleCount = deals.filter((d) => d.inactivity.isStale && d.status !== "closed" && d.status !== "archived").length;
  const closedCount = deals.filter((d) => d.status === "closed" || d.status === "archived").length;

  const filteredDeals = deals.filter((d) => {
    if (filterTab === "attention" && !d.needsAdminAttention) return false;
    if (filterTab === "active" && d.status !== "active") return false;
    if (filterTab === "stale" && (!d.inactivity.isStale || d.status === "closed" || d.status === "archived")) return false;
    if (filterTab === "closed" && d.status !== "closed" && d.status !== "archived") return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      d.id?.toLowerCase().includes(q) ||
      d.title?.toLowerCase().includes(q) ||
      d.customer_name?.toLowerCase().includes(q) ||
      d.party_b_name?.toLowerCase().includes(q)
    );
  });

  return (
    <>
      <style>{ADMIN_STYLES}</style>
      <div className="adm-shell" onClick={() => { setOpenHeaderMenu(false); setOpenRowMenuId(""); }}>
        <div className="adm-banner">
          <div>
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "#bae6fd" }}>
              🛡️ URJITAM DEAL SHIELD — SUPERVISOR CONSOLE
            </span>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: "#ffffff", marginTop: 3 }}>
              Admin Command Center
            </h1>
            <p style={{ fontSize: 12.5, color: "#e0f2fe", marginTop: 3 }}>
              Signed in as <strong>{adminName}</strong> • Real-time deal monitoring &amp; support triage
            </p>
          </div>

          {/* Clean Dropdown Menu for Admin Tools (#6) */}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }} onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={fetchAllDealsAndTelemetry} className="adm-btn-header">
              ↻ Refresh
            </button>
            <a href="/" className="adm-btn-header">
              + New Deal Room
            </a>

            <div style={{ position: "relative" }}>
              <button
                type="button"
                onClick={() => setOpenHeaderMenu(!openHeaderMenu)}
                className="adm-btn-header"
              >
                🛠️ Admin Tools ▾
              </button>
              {openHeaderMenu && (
                <div className="adm-dropdown">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenHeaderMenu(false);
                      loadAdminTeam();
                      setAdminModalOpen(true);
                    }}
                    className="adm-dd-item"
                  >
                    <span>👑 Manage Admins ({adminTeamList.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenHeaderMenu(false);
                      setBackupConfirmModal({ type: "csv" });
                    }}
                    className="adm-dd-item"
                  >
                    <span>📊 Export CSV Report</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toggleThemeMode(isLight ? "dark" : "light");
                      setOpenHeaderMenu(false);
                    }}
                    className="adm-dd-item"
                  >
                    <span>{isLight ? "🌙 Switch to Dark Theme" : "☀️ Switch to Light Theme"}</span>
                  </button>
                  <button type="button" onClick={handleSignOut} className="adm-dd-item" style={{ color: "#ef4444" }}>
                    <span>🚪 Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="adm-stats">
          <div className="adm-stat-card">
            <div style={{ fontSize: 11, color: isLight ? "#475569" : "#93c5fd", textTransform: "uppercase" }}>Total Deal Rooms</div>
            <div style={{ fontSize: 25, fontWeight: 800, color: isLight ? "#0f172a" : "#fff", marginTop: 4 }}>{totalCount}</div>
          </div>
          <div className="adm-stat-card">
            <div style={{ fontSize: 11, color: "#10b981", textTransform: "uppercase" }}>Active Deals</div>
            <div style={{ fontSize: 25, fontWeight: 800, color: "#10b981", marginTop: 4 }}>{activeCount}</div>
          </div>
          <div className="adm-stat-card">
            <div style={{ fontSize: 11, color: "#f59e0b", textTransform: "uppercase" }}>Open Tickets / Alerts</div>
            <div style={{ fontSize: 25, fontWeight: 800, color: "#f59e0b", marginTop: 4 }}>{attentionCount}</div>
          </div>
          <div className="adm-stat-card">
            <div style={{ fontSize: 11, color: "#ef4444", textTransform: "uppercase" }}>Inactive (3d+)</div>
            <div style={{ fontSize: 25, fontWeight: 800, color: "#ef4444", marginTop: 4 }}>{staleCount}</div>
          </div>
          <div className="adm-stat-card">
            <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase" }}>Closed / Archived</div>
            <div style={{ fontSize: 25, fontWeight: 800, color: isLight ? "#334155" : "#cbd5e1", marginTop: 4 }}>{closedCount}</div>
          </div>
        </div>

        <div className="adm-controls">
          <div className="adm-tabs">
            <button type="button" className={`adm-tab ${filterTab === "all" ? "active" : ""}`} onClick={() => setFilterTab("all")}>All ({totalCount})</button>
            <button type="button" className={`adm-tab ${filterTab === "attention" ? "active" : ""}`} onClick={() => setFilterTab("attention")}>🚨 Open Tickets ({attentionCount})</button>
            <button type="button" className={`adm-tab ${filterTab === "active" ? "active" : ""}`} onClick={() => setFilterTab("active")}>Active ({activeCount})</button>
            <button type="button" className={`adm-tab ${filterTab === "stale" ? "active" : ""}`} onClick={() => setFilterTab("stale")}>⏳ Inactive ({staleCount})</button>
            <button type="button" className={`adm-tab ${filterTab === "closed" ? "active" : ""}`} onClick={() => setFilterTab("closed")}>Closed / Archived ({closedCount})</button>
          </div>
          <input
            type="text"
            placeholder="Search Room ID, Project, or Party..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="adm-search"
          />
        </div>

        {loadingDeals ? (
          <div style={{ textAlign: "center", padding: 40, color: isLight ? "#1d4ed8" : "#93c5fd" }}>Loading live Deal Shield rooms...</div>
        ) : filteredDeals.length === 0 ? (
          <div style={{ textAlign: "center", padding: 40, color: "#64748b", background: isLight ? "#ffffff" : "#0b1833", borderRadius: 16, border: `1px solid ${isLight ? "#cbd5e1" : "#1e3a6e"}` }}>
            No deal rooms match your current filter.
          </div>
        ) : (
          filteredDeals.map((room) => {
            const st = (room.status || "pending").toLowerCase();
            const badgeBg = st === "active" ? "rgba(16,185,129,0.18)" : st === "closed" ? "rgba(239,68,68,0.18)" : st === "archived" ? "rgba(148,163,184,0.22)" : "rgba(245,158,11,0.18)";
            const badgeColor = st === "active" ? "#10b981" : st === "closed" ? "#ef4444" : st === "archived" ? "#64748b" : "#f59e0b";
            const isBusy = busyRoomId === room.id;

            return (
              <div key={room.id} className={`adm-card ${room.needsAdminAttention ? "alert" : room.inactivity.isStale ? "stale" : ""}`}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                  <div>
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                      <strong style={{ fontSize: 16, color: isLight ? "#0f172a" : "#ffffff" }}>Room {room.id}</strong>
                      <span className="adm-badge" style={{ background: badgeBg, color: badgeColor }}>{st}</span>
                      <span className="adm-badge" style={{ background: isLight ? "#e0e7ff" : "rgba(56,189,248,0.15)", color: isLight ? "#1d4ed8" : "#7dd3fc" }}>💬 {room.totalMessages} msgs</span>
                      {room.needsAdminAttention && (
                        <span className="adm-badge" style={{ background: "rgba(245,158,11,0.22)", color: "#f59e0b" }}>
                          {room.attentionReason}
                        </span>
                      )}
                      {room.ticketStatus === "resolved" && (
                        <span className="adm-badge" style={{ background: "rgba(16,185,129,0.2)", color: "#10b981" }}>
                          ✓ Ticket Resolved
                        </span>
                      )}
                    </div>

                    {/* Small Details Section including Project Name (#15) */}
                    <div style={{ fontSize: 12.5, color: isLight ? "#475569" : "#93c5fd", marginTop: 6, lineHeight: 1.5 }}>
                      <div>
                        <strong>Project:</strong> {room.title || "Untitled Project"}
                      </div>
                      <div>
                        <strong>Parties:</strong> {room.customer_name || "Party A"} &amp; {room.party_b_name || "Party B"} &nbsp;•&nbsp;
                        <strong>Created:</strong> {formatDateTime(room.created_at)}
                      </div>
                    </div>
                  </div>

                  {/* Clean Per-Room Actions Dropdown (#6) */}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 7, alignItems: "center" }} onClick={(e) => e.stopPropagation()}>
                    <a href={`/?room=${room.id}`} target="_blank" rel="noreferrer" className="adm-btn" style={{ background: "#2563eb", borderColor: "#3b82f6", color: "#fff" }}>
                      Open Room →
                    </a>

                    <div style={{ position: "relative" }}>
                      <button
                        disabled={isBusy}
                        type="button"
                        onClick={() => setOpenRowMenuId(openRowMenuId === room.id ? "" : room.id)}
                        className="adm-btn"
                      >
                        ⚙️ Manage ▾
                      </button>
                      {openRowMenuId === room.id && (
                        <div className="adm-dropdown">
                          <button
                            type="button"
                            onClick={() => {
                              copyLink(room.id);
                              setOpenRowMenuId("");
                            }}
                            className="adm-dd-item"
                          >
                            <span>{copiedId === room.id ? "✓ Link Copied" : "🔗 Copy Room Link"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenRowMenuId("");
                              setBackupConfirmModal({ type: "room", room });
                            }}
                            className="adm-dd-item"
                          >
                            <span>📥 Download Chat Backup</span>
                          </button>
                          {st !== "active" && (
                            <button type="button" onClick={() => changeRoomStatus(room, "active")} className="adm-dd-item">
                              <span>✅ Set Status: Active</span>
                            </button>
                          )}
                          {st !== "closed" && (
                            <button type="button" onClick={() => changeRoomStatus(room, "closed")} className="adm-dd-item">
                              <span>🔒 Set Status: Closed</span>
                            </button>
                          )}
                          {st !== "archived" && (
                            <button type="button" onClick={() => changeRoomStatus(room, "archived")} className="adm-dd-item">
                              <span>📦 Archive Room</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setOpenRowMenuId("");
                              setDeleteModalRoom(room);
                              setDeleteConfirmText("");
                            }}
                            className="adm-dd-item"
                            style={{ color: "#ef4444" }}
                          >
                            <span>🗑️ Delete Room</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Raised Ticket Card: Hidden Phone & Email Numbers — Call & Email Action Buttons Only (#7) */}
                {room.ticketDetails && room.ticketStatus === "open" && (
                  <div style={{ marginTop: 12, background: isLight ? "#fffbeb" : "rgba(245, 158, 11, 0.12)", border: "1px solid rgba(245, 158, 11, 0.55)", borderRadius: 12, padding: "12px 14px" }}>
                    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <strong style={{ color: isLight ? "#b45309" : "#fcd34d", fontSize: 13 }}>🎫 Raised Support Ticket — {room.ticketDetails.company}</strong>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {room.ticketDetails.phone && (
                          <a href={`tel:${room.ticketDetails.phone}`} className="adm-btn" style={{ background: "#10b981", borderColor: "#059669", color: "#fff", padding: "5px 11px", fontSize: 11.5 }}>
                            📞 Call
                          </a>
                        )}
                        {room.ticketDetails.email && (
                          <a href={`mailto:${room.ticketDetails.email}?subject=Urjitam Deal Shield Support - ${room.title || room.id}`} className="adm-btn" style={{ padding: "5px 11px", fontSize: 11.5 }}>
                            ✉️ Email
                          </a>
                        )}
                        <button disabled={isBusy} type="button" onClick={() => markTicketResolved(room)} className="adm-btn" style={{ background: "#2563eb", borderColor: "#3b82f6", color: "#fff", padding: "5px 11px", fontSize: 11.5 }}>
                          ✓ Mark Resolved
                        </button>
                      </div>
                    </div>
                    <div style={{ fontSize: 13, color: isLight ? "#1e293b" : "#f1f5f9", whiteSpace: "pre-wrap" }}>
                      <strong>Query:</strong> {room.ticketDetails.query}
                    </div>
                  </div>
                )}

                {room.ticketStatus === "resolved" && room.resolvedInfo && (
                  <div style={{ marginTop: 10, background: isLight ? "#dcfce7" : "rgba(16, 185, 129, 0.12)", border: "1px solid rgba(16, 185, 129, 0.45)", borderRadius: 10, padding: "8px 12px", fontSize: 12, color: isLight ? "#15803d" : "#6ee7b7" }}>
                    ✅ {room.resolvedInfo}
                  </div>
                )}

                <div style={{ marginTop: 12, paddingTop: 10, borderTop: `1px solid ${isLight ? "#e2e8f0" : "#163163"}`, display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, fontSize: 12 }}>
                  <div style={{ color: isLight ? "#334155" : "#cbd5e1", maxWidth: "72%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {room.latestMsg ? (
                      <>
                        <span style={{ color: isLight ? "#1d4ed8" : "#7dd3fc", fontWeight: 600 }}>{room.latestMsg.sender_name || "User"}:</span>{" "}
                        {formatCleanPreview(room.latestMsg.content)}
                      </>
                    ) : (
                      <span style={{ color: "#64748b" }}>No messages sent yet.</span>
                    )}
                  </div>
                  <div style={{ color: room.inactivity.isStale ? "#ef4444" : "#64748b", fontWeight: room.inactivity.isStale ? 700 : 500 }}>
                    🕒 Last activity: {formatDateTime(room.lastActivityIso)} ({room.inactivity.label})
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Manage Admins Modal */}
        {/* Manage Admins Modal (#9 — Add or Remove Admins) */}
        {adminModalOpen && (
          <div
            onClick={() => setAdminModalOpen(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.82)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ background: isLight ? "#ffffff" : "#0b1833", border: `1.5px solid ${isLight ? "#cbd5e1" : "#2d5599"}`, borderRadius: 18, padding: 24, maxWidth: 460, width: "100%", boxShadow: "0 20px 50px rgba(0, 0, 0, 0.45)" }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <h3 style={{ fontSize: 18, fontWeight: 800 }}>👑 Manage Urjitam Admins</h3>
                <button type="button" onClick={() => setAdminModalOpen(false)} className="adm-btn" style={{ padding: "4px 9px" }}>✕</button>
              </div>
              <p style={{ fontSize: 12.5, color: isLight ? "#475569" : "#93c5fd", marginBottom: 14 }}>
                Admins get direct console access and full room moderation privileges. Only their display name is shown inside chat rooms.
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 200, overflowY: "auto", marginBottom: 16 }}>
                {adminTeamList.map((adm) => {
                  const isMaster = MASTER_ADMINS.includes(adm.email?.toLowerCase());
                  return (
                    <div
                      key={adm.email}
                      style={{ background: isLight ? "#f8fafc" : "#081226", border: `1px solid ${isLight ? "#cbd5e1" : "#234275"}`, borderRadius: 10, padding: "9px 12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}
                    >
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                          {adm.name || "Urjitam Admin"} {isMaster && <span style={{ fontSize: 10, color: "#3b82f6" }}>(Master)</span>}
                        </div>
                        <div style={{ fontSize: 11.5, color: isLight ? "#64748b" : "#94a3b8" }}>{adm.email}</div>
                      </div>
                      {!isMaster && (
                        <button
                          disabled={savingAdmin}
                          type="button"
                          onClick={() => handleRemoveAdmin(adm.email)}
                          className="adm-btn"
                          style={{ color: "#ef4444", borderColor: "rgba(239, 68, 68, 0.45)", padding: "5px 9px", fontSize: 11 }}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleAddAdmin} style={{ borderTop: `1px solid ${isLight ? "#e2e8f0" : "#1e3a6e"}`, paddingTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>➕ Appoint New Admin</div>
                <input
                  type="text"
                  required
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Admin Display Name (shown in chat) *"
                  className="adm-input"
                />
                <input
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="Admin Email ID *"
                  className="adm-input"
                />
                <button disabled={savingAdmin} type="submit" style={{ background: "#2563eb", color: "#fff", border: "none", padding: 11, borderRadius: 10, fontWeight: 700, cursor: "pointer", fontSize: 13.5 }}>
                  {savingAdmin ? "Saving..." : "✓ Grant Admin Access"}
                </button>
              </form>
            </div>
          </div>
        )}
        {/* Export / Backup Confirmation Modal */}
        {backupConfirmModal && (
          <div
            onClick={() => setBackupConfirmModal(null)}
            style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.78)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ background: isLight ? "#ffffff" : "#0b1833", border: `1.5px solid ${isLight ? "#cbd5e1" : "#2d5599"}`, borderRadius: 18, padding: 24, maxWidth: 420, width: "100%", boxShadow: "0 20px 50px rgba(0, 0, 0, 0.45)" }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <span style={{ width: 36, height: 36, borderRadius: 10, background: isLight ? "#dbeafe" : "rgba(37, 99, 235, 0.22)", color: "#3b82f6", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>
                  {backupConfirmModal.type === "csv" ? "📊" : "📥"}
                </span>
                <div>
                  <h3 style={{ color: isLight ? "#0f172a" : "#ffffff", fontSize: 16, fontWeight: 800, margin: 0 }}>
                    {backupConfirmModal.type === "csv" ? "Export All Deals CSV Report?" : `Download Backup for Room ${backupConfirmModal.room?.id}?`}
                  </h3>
                  <span style={{ fontSize: 11, fontWeight: 600, color: "#3b82f6" }}>
                    {backupConfirmModal.type === "csv" ? `${deals.length} Deal Rooms Included` : "Official HTML Audit Transcript"}
                  </span>
                </div>
              </div>

              <p style={{ fontSize: 13, color: isLight ? "#475569" : "#cbd5e1", lineHeight: 1.55, marginBottom: 20 }}>
                {backupConfirmModal.type === "csv"
                  ? "This will generate and download a spreadsheet (.csv) containing project names, statuses, message counts, and activity timestamps for all rooms."
                  : `This will save an offline HTML audit transcript of all messages and attachments in ${backupConfirmModal.room?.title || backupConfirmModal.room?.id}.`}
              </p>

              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setBackupConfirmModal(null)} className="adm-btn">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = backupConfirmModal;
                    setBackupConfirmModal(null);
                    if (target.type === "csv") {
                      exportAllDealsCsv();
                    } else if (target.room) {
                      downloadOfflineTranscript(target.room, "Admin_Manual_Backup");
                    }
                  }}
                  style={{ background: "#2563eb", border: "1px solid #3b82f6", color: "#fff", borderRadius: 9, padding: "8px 15px", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}
                >
                  ✓ Confirm &amp; Download
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal with Mandatory Backup */}
        {deleteModalRoom && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.85)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}>
            <div style={{ background: isLight ? "#ffffff" : "#0b1833", border: "1.5px solid #ef4444", borderRadius: 18, padding: 24, maxWidth: 440, width: "100%" }}>
              <h3 style={{ color: "#ef4444", fontSize: 18, marginBottom: 8 }}>⚠️ Permanent Delete + Auto-Backup</h3>
              <p style={{ fontSize: 13, color: isLight ? "#334155" : "#cbd5e1", lineHeight: 1.5, marginBottom: 12 }}>
                Before deleting <strong>{deleteModalRoom.title || deleteModalRoom.id}</strong> (<code>{deleteModalRoom.id}</code>), Deal Shield will automatically save a backup to cloud storage and download an offline HTML transcript to your device.
              </p>
              <p style={{ fontSize: 12, color: isLight ? "#b45309" : "#fcd34d", marginBottom: 8 }}>
                Type <strong>DELETE</strong> below to confirm:
              </p>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="Type DELETE"
                className="adm-input"
                style={{ marginBottom: 14 }}
              />
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setDeleteModalRoom(null)} className="adm-btn">Cancel</button>
                <button
                  disabled={deleteConfirmText.trim().toUpperCase() !== "DELETE" || busyRoomId === deleteModalRoom.id}
                  type="button"
                  onClick={executeDeleteWithAutoBackup}
                  style={{ background: "#dc2626", color: "#fff", border: "none", borderRadius: 9, padding: "8px 14px", fontWeight: 700, cursor: "pointer", opacity: deleteConfirmText.trim().toUpperCase() === "DELETE" ? 1 : 0.45 }}
                >
                  {busyRoomId === deleteModalRoom.id ? "Backing up & Deleting..." : "Backup & Delete Room"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
