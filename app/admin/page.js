"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key"
);

const ADMIN_EMAILS = [
  "shrikrishna.g@urjitam.com",
  "info@urjitam.com",
  "admin@urjitam.com"
];

const ADMIN_NAMES = {
  "shrikrishna.g@urjitam.com": "Shrikrishna G.",
  "info@urjitam.com": "Urjitam Support Desk",
  "admin@urjitam.com": "Urjitam Admin"
};

function formatDateTime(ts) {
  if (!ts) return "N/A";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return String(ts);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });
}

function parseMessagePayload(rawContent) {
  const text = String(rawContent || "");
  if (text.startsWith("[REPLY_JSON]")) {
    const nlIdx = text.indexOf("\n");
    if (nlIdx !== -1) {
      try {
        const replyObj = JSON.parse(text.slice(12, nlIdx));
        return { replyTo: replyObj, body: text.slice(nlIdx + 1) };
      } catch {}
    }
  }
  return { replyTo: null, body: text };
}

function computeTermsStatus(dealObj, msgList) {
  if (!dealObj) return { partyAAccepted: false, partyBAccepted: false, bothAccepted: false, label: "Pending" };
  let partyAAccepted = Boolean(dealObj.party_a_tc_accepted);
  let partyBAccepted = Boolean(dealObj.party_b_tc_accepted);

  for (const m of msgList || []) {
    const raw = String(m.content || "");
    if (raw.startsWith("[TC_ACCEPT]")) {
      try {
        const payload = JSON.parse(raw.slice(11));
        if (payload.role === "Party A") partyAAccepted = true;
        if (payload.role === "Party B") partyBAccepted = true;
      } catch {}
    }
  }

  const bothAccepted = partyAAccepted && partyBAccepted;
  let label = "Pending Both Parties";
  if (bothAccepted) label = "Accepted by Both Parties";
  else if (partyAAccepted) label = "Party A Accepted • Awaiting Party B";
  else if (partyBAccepted) label = "Party B Accepted • Awaiting Party A";

  return { partyAAccepted, partyBAccepted, bothAccepted, label };
}

export default function AdminConsolePage() {
  const [theme, setTheme] = useState("dark");
  const [adminEmail, setAdminEmail] = useState("");
  const [loginInput, setLoginInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [authLoading, setAuthLoading] = useState(true);

  const [deals, setDeals] = useState([]);
  const [loadingDeals, setLoadingDeals] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [activeTab, setActiveTab] = useState("rooms");
  const [selectedDeal, setSelectedDeal] = useState(null);
  const [roomMessages, setRoomMessages] = useState([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [silentLogs, setSilentLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [partyAName, setPartyAName] = useState("");
  const [partyAEmail, setPartyAEmail] = useState("");
  const [partyBName, setPartyBName] = useState("");
  const [partyBEmail, setPartyBEmail] = useState("");
  const [creatingRoom, setCreatingRoom] = useState(false);

  const [addMemberName, setAddMemberName] = useState("");
  const [addMemberEmail, setAddMemberEmail] = useState("");
  const [savingMember, setSavingMember] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("ds_theme");
    if (savedTheme === "light" || savedTheme === "dark") setTheme(savedTheme);

    const savedEmail = (localStorage.getItem("ds_verified_email") || "").trim().toLowerCase();
    if (savedEmail && ADMIN_EMAILS.includes(savedEmail)) {
      setAdminEmail(savedEmail);
    }
    setAuthLoading(false);
  }, []);

  useEffect(() => {
    if (!adminEmail) return;
    fetchAllDeals();
    fetchSilentAdminLogs();
  }, [adminEmail]);
  const toggleThemeMode = (nextTheme) => {
    setTheme(nextTheme);
    localStorage.setItem("ds_theme", nextTheme);
  };

  const handleAdminSignIn = (e) => {
    e.preventDefault();
    const clean = loginInput.trim().toLowerCase();
    if (!ADMIN_EMAILS.includes(clean)) {
      setLoginError("Access denied. This email is not registered as an Urjitam Deal Shield Admin.");
      return;
    }
    setLoginError("");
    localStorage.setItem("ds_verified_email", clean);
    setAdminEmail(clean);
  };

  const handleSignOut = () => {
    localStorage.removeItem("ds_verified_email");
    setAdminEmail("");
    setSelectedDeal(null);
  };

  const logSilentAdminAction = async (targetDealId, targetTitle, actionType, detailsText) => {
    if (!targetDealId) return;
    const payload = {
      adminEmail,
      adminName: ADMIN_NAMES[adminEmail] || "Urjitam Admin",
      dealId: targetDealId,
      dealTitle: targetTitle || targetDealId,
      action: actionType,
      details: detailsText,
      timestamp: new Date().toISOString()
    };
    await supabase.from("messages").insert({
      deal_id: targetDealId,
      sender_role: "AdminSilentLog",
      sender_name: payload.adminName,
      sender_email: adminEmail,
      content: `[ADMIN_SILENT_LOG]${JSON.stringify(payload)}`
    });
    fetchSilentAdminLogs();
  };

  const fetchAllDeals = async () => {
    setLoadingDeals(true);
    const { data } = await supabase.from("deals").select("*").order("created_at", { ascending: false });
    if (data) setDeals(data);
    setLoadingDeals(false);
  };

  const fetchSilentAdminLogs = async () => {
    setLoadingLogs(true);
    const { data } = await supabase
      .from("messages")
      .select("*")
      .eq("sender_role", "AdminSilentLog")
      .order("created_at", { ascending: false })
      .limit(120);

    if (data) {
      const parsed = data.map((row) => {
        const raw = String(row.content || "");
        if (raw.startsWith("[ADMIN_SILENT_LOG]")) {
          try {
            return { id: row.id, created_at: row.created_at, ...JSON.parse(raw.slice(18)) };
          } catch {}
        }
        return {
          id: row.id,
          created_at: row.created_at,
          adminName: row.sender_name || "Admin",
          adminEmail: row.sender_email || "",
          dealId: row.deal_id,
          dealTitle: row.deal_id,
          action: "ADMIN_ACTION",
          details: raw
        };
      });
      setSilentLogs(parsed);
    }
    setLoadingLogs(false);
  };

  const openRoomInspector = async (dealObj) => {
    setSelectedDeal(dealObj);
    setLoadingMsgs(true);
    const { data } = await supabase
      .from("messages")
      .select("*")
      .eq("deal_id", dealObj.id)
      .order("created_at", { ascending: true });
    setRoomMessages(data || []);
    setLoadingMsgs(false);
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !partyAEmail.trim() || !partyBEmail.trim()) return;
    setCreatingRoom(true);

    const newRoomId = `DS-${Math.floor(100000 + Math.random() * 900000)}`;
    const payload = {
      id: newRoomId,
      title: newTitle.trim(),
      customer_name: partyAName.trim() || "Party A",
      customer_email: partyAEmail.trim().toLowerCase(),
      party_b_name: partyBName.trim() || "Party B",
      party_b_email: partyBEmail.trim().toLowerCase(),
      status: "active",
      participants: []
    };

    const { error } = await supabase.from("deals").insert(payload);
    if (error) {
      alert("Error creating room: " + error.message);
    } else {
      await supabase.from("messages").insert({
        deal_id: newRoomId,
        sender_role: "System",
        sender_name: "Deal Shield",
        sender_email: adminEmail,
        content: `🛡️ Protected Deal Room "${payload.title}" created by Urjitam Admin (${ADMIN_NAMES[adminEmail] || "Admin"}). Both parties must accept Terms & Conditions before messaging.`
      });
      await logSilentAdminAction(newRoomId, payload.title, "CREATE_ROOM", `Created Deal Room "${payload.title}" for ${payload.customer_email} & ${payload.party_b_email}.`);
      setCreateModalOpen(false);
      setNewTitle("");
      setPartyAName("");
      setPartyAEmail("");
      setPartyBName("");
      setPartyBEmail("");
      fetchAllDeals();
    }
    setCreatingRoom(false);
  };

  const handleUpdateDealStatus = async (dealObj, nextStatus) => {
    if (!window.confirm(`Change status of "${dealObj.title}" to ${nextStatus.toUpperCase()}?`)) return;
    const { error } = await supabase.from("deals").update({ status: nextStatus }).eq("id", dealObj.id);
    if (!error) {
      await logSilentAdminAction(dealObj.id, dealObj.title, "STATUS_CHANGE", `Updated room status to ${nextStatus.toUpperCase()}.`);
      const updated = { ...dealObj, status: nextStatus };
      if (selectedDeal?.id === dealObj.id) setSelectedDeal(updated);
      fetchAllDeals();
    }
  };

  const handleDeleteDeal = async (dealObj) => {
    if (!window.confirm(`PERMANENTLY DELETE "${dealObj.title}" and all its messages? This cannot be undone.`)) return;
    await logSilentAdminAction(dealObj.id, dealObj.title, "DELETE_ROOM", `Deleted Deal Room "${dealObj.title}" (${dealObj.id}).`);
    await supabase.from("messages").delete().eq("deal_id", dealObj.id);
    await supabase.from("deals").delete().eq("id", dealObj.id);
    if (selectedDeal?.id === dealObj.id) setSelectedDeal(null);
    fetchAllDeals();
  };

  const handleAdminAddMember = async (e) => {
    e.preventDefault();
    if (!selectedDeal || !addMemberName.trim() || !addMemberEmail.trim()) return;
    setSavingMember(true);

    const cleanEmail = addMemberEmail.trim().toLowerCase();
    const cleanName = addMemberName.trim();
    const existing = Array.isArray(selectedDeal.participants) ? selectedDeal.participants : [];

    if (
      selectedDeal.customer_email?.toLowerCase() === cleanEmail ||
      selectedDeal.party_b_email?.toLowerCase() === cleanEmail ||
      existing.some((p) => p.email?.toLowerCase() === cleanEmail)
    ) {
      alert("This email is already authorized in this Deal Room.");
      setSavingMember(false);
      return;
    }

    const updatedList = [...existing, { name: cleanName, email: cleanEmail, role: "Member", addedBy: "Admin" }];
    const { error } = await supabase.from("deals").update({ participants: updatedList }).eq("id", selectedDeal.id);
    if (!error) {
      await logSilentAdminAction(selectedDeal.id, selectedDeal.title, "ADD_MEMBER", `Authorized ${cleanName} (${cleanEmail}) in "${selectedDeal.title}".`);
      const updatedDeal = { ...selectedDeal, participants: updatedList };
      setSelectedDeal(updatedDeal);
      setAddMemberName("");
      setAddMemberEmail("");
      fetchAllDeals();
    }
    setSavingMember(false);
  };

  const handleAdminRemoveMember = async (memberEmail, memberName) => {
    if (!selectedDeal) return;
    if (!window.confirm(`Remove ${memberName} (${memberEmail}) from "${selectedDeal.title}"?`)) return;
    const existing = Array.isArray(selectedDeal.participants) ? selectedDeal.participants : [];
    const updatedList = existing.filter((p) => p.email?.toLowerCase() !== memberEmail.toLowerCase());
    const { error } = await supabase.from("deals").update({ participants: updatedList }).eq("id", selectedDeal.id);
    if (!error) {
      await logSilentAdminAction(selectedDeal.id, selectedDeal.title, "REMOVE_MEMBER", `Removed ${memberName} (${memberEmail}) from "${selectedDeal.title}".`);
      setSelectedDeal({ ...selectedDeal, participants: updatedList });
      fetchAllDeals();
    }
  };

  const downloadAdminReadOnlyBackup = (dealObj, msgList) => {
    const stamp = formatDateTime(new Date().toISOString());
    const terms = computeTermsStatus(dealObj, msgList);
    const visibleMsgs = (msgList || []).filter((m) => {
      const c = String(m.content || "");
      return m.sender_role !== "AdminSilentLog" && !c.startsWith("[PIN_MSG]") && !c.startsWith("[UNPIN_MSG]") && !c.startsWith("[TC_ACCEPT]");
    });

    const lines = [
      "====================================================================",
      "URJITAM DEAL SHIELD — ADMIN LOCKED READ-ONLY AUDIT TRANSCRIPT",
      `Generated By: ${ADMIN_NAMES[adminEmail] || adminEmail} on ${stamp}`,
      "====================================================================",
      `Project Name: ${dealObj.title || dealObj.id}`,
      `Room ID: ${dealObj.id}`,
      `Created On: ${formatDateTime(dealObj.created_at)}`,
      `Party A: ${dealObj.customer_name} <${dealObj.customer_email}>`,
      `Party B: ${dealObj.party_b_name} <${dealObj.party_b_email}>`,
      `Terms & Conditions Status: ${terms.label}`,
      "--------------------------------------------------------------------",
      ""
    ];

    visibleMsgs.forEach((m) => {
      const { replyTo, body } = parseMessagePayload(m.content);
      lines.push(`[${formatDateTime(m.created_at)}] ${m.sender_name || "User"} (${m.sender_role}) <${m.sender_email || "N/A"}>:`);
      if (replyTo) lines.push(`   -> Replying to ${replyTo.sender}: ${replyTo.snippet}`);
      lines.push(`   ${body}`);
      if (m.file_name) lines.push(`   [Attachment: ${m.file_name} -> ${m.file_url || ""}]`);
      lines.push("");
    });

    lines.push("====================================================================");
    lines.push(`END OF ADMIN READ-ONLY AUDIT TRANSCRIPT • ${stamp}`);

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const safeTitle = (dealObj.title || dealObj.id).replace(/[^a-zA-Z0-9_-]/g, "_");
    a.download = `AdminAudit_${safeTitle}_READ_ONLY.txt`;
    a.click();

    logSilentAdminAction(dealObj.id, dealObj.title, "DOWNLOAD_AUDIT_BACKUP", `Exported Admin Read-Only transcript for "${dealObj.title}" on ${stamp}.`);
  };
  const isLight = theme === "light";

  const filteredDeals = deals.filter((d) => {
    const matchesStatus = statusFilter === "all" || (d.status || "active") === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return matchesStatus;
    return (
      matchesStatus &&
      (String(d.title || "").toLowerCase().includes(q) ||
        String(d.id || "").toLowerCase().includes(q) ||
        String(d.customer_name || "").toLowerCase().includes(q) ||
        String(d.customer_email || "").toLowerCase().includes(q) ||
        String(d.party_b_name || "").toLowerCase().includes(q) ||
        String(d.party_b_email || "").toLowerCase().includes(q))
    );
  });

  const ADMIN_STYLES = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: ${isLight ? "#f4f6f9" : "#0b1120"};
      color: ${isLight ? "#1e293b" : "#e2e8f0"};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .adm-header {
      background: ${isLight ? "linear-gradient(135deg, #1e3a8a 0%, #2563eb 80%, #0284c7 100%)" : "linear-gradient(135deg, #0f172a 0%, #1e3a8a 80%, #0369a1 100%)"};
      color: #ffffff;
      padding: 16px 24px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      box-shadow: 0 6px 20px rgba(2, 6, 23, 0.3);
    }
    .adm-card {
      background: ${isLight ? "#ffffff" : "#131c31"};
      border: 1px solid ${isLight ? "#cbd5e1" : "#263659"};
      border-radius: 16px;
      padding: 20px;
      box-shadow: ${isLight ? "0 8px 24px rgba(15, 23, 42, 0.05)" : "0 12px 32px rgba(2, 6, 23, 0.45)"};
    }
    .adm-input {
      width: 100%;
      background: ${isLight ? "#f8fafc" : "#0b1120"};
      border: 1.5px solid ${isLight ? "#cbd5e1" : "#334770"};
      color: ${isLight ? "#0f172a" : "#f1f5f9"};
      padding: 10px 13px;
      border-radius: 10px;
      font-size: 13.5px;
      outline: none;
    }
    .adm-input:focus { border-color: #3b82f6; }
    .adm-btn {
      background: ${isLight ? "#f1f5f9" : "#1b2847"};
      border: 1px solid ${isLight ? "#cbd5e1" : "#334770"};
      color: ${isLight ? "#1e293b" : "#e2e8f0"};
      padding: 8px 13px;
      border-radius: 9px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      text-decoration: none;
      white-space: nowrap;
    }
    .adm-btn:hover { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .adm-btn-primary { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .adm-btn-header {
      background: rgba(255, 255, 255, 0.15);
      border: 1px solid rgba(255, 255, 255, 0.28);
      color: #ffffff;
      padding: 8px 13px;
      border-radius: 9px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      text-decoration: none;
    }
    .adm-btn-header:hover { background: rgba(255, 255, 255, 0.25); }
  `;

  if (authLoading) {
    return <div style={{ padding: 40, textAlign: "center" }}>Loading Urjitam Admin Command Center...</div>;
  }

  if (!adminEmail) {
    return (
      <>
        <style>{ADMIN_STYLES}</style>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div className="adm-card" style={{ width: "100%", maxWidth: 420 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <h2 style={{ fontSize: 19, fontWeight: 800 }}>🛡️ Urjitam Admin Console</h2>
              <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="adm-btn">
                {isLight ? "🌙 Dark" : "☀️ Light"}
              </button>
            </div>
            <p style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8", marginBottom: 16 }}>
              Sign in with your authorized Urjitam Admin email ID to manage Deal Rooms and view silent audit logs.
            </p>
            {loginError && (
              <div style={{ background: "rgba(239,68,68,0.14)", border: "1px solid #ef4444", color: "#ef4444", padding: 10, borderRadius: 9, fontSize: 12.5, marginBottom: 12 }}>
                {loginError}
              </div>
            )}
            <form onSubmit={handleAdminSignIn} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <input
                type="email"
                required
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                placeholder="admin@urjitam.com"
                className="adm-input"
              />
              <button type="submit" className="adm-btn adm-btn-primary" style={{ justifyContent: "center", padding: 11, fontSize: 13.5 }}>
                Enter Admin Command Center →
              </button>
            </form>
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      <style>{ADMIN_STYLES}</style>
      <div style={{ minHeight: "100vh" }}>
        <div className="adm-header">
          <div>
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", color: "#bae6fd" }}>
              🛡️ URJITAM DEAL SHIELD • ADMIN COMMAND CENTER
            </span>
            <h1 style={{ fontSize: 20, fontWeight: 800 }}>
              Observer: {ADMIN_NAMES[adminEmail] || adminEmail}
            </h1>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <button type="button" onClick={() => setCreateModalOpen(true)} className="adm-btn-header">
              + Create Deal Room
            </button>
            <a href="/" className="adm-btn-header">User Workspace →</a>
            <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="adm-btn-header">
              {isLight ? "🌙 Dark" : "☀️ Light"}
            </button>
            <button type="button" onClick={handleSignOut} className="adm-btn-header">Sign Out</button>
          </div>
        </div>

        <div style={{ maxWidth: 1160, margin: "24px auto", padding: "0 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 18 }}>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                onClick={() => setActiveTab("rooms")}
                className={`adm-btn ${activeTab === "rooms" ? "adm-btn-primary" : ""}`}
              >
                🛡️ All Deal Rooms ({deals.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("logs");
                  fetchSilentAdminLogs();
                }}
                className={`adm-btn ${activeTab === "logs" ? "adm-btn-primary" : ""}`}
              >
                🕵️ Admin Silent Activity Logs ({silentLogs.length})
              </button>
            </div>

            {activeTab === "rooms" && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search project, room ID, party or email..."
                  className="adm-input"
                  style={{ width: 260 }}
                />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="adm-input"
                  style={{ width: 140 }}
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="frozen">Frozen</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            )}
          </div>

          {activeTab === "logs" ? (
            <div className="adm-card">
              <h2 style={{ fontSize: 17, fontWeight: 800, marginBottom: 6 }}>🕵️ Silent Admin Activity Logs (Admin-Only)</h2>
              <p style={{ fontSize: 12.5, color: isLight ? "#64748b" : "#94a3b8", marginBottom: 16 }}>
                Actions recorded here are hidden from Deal Room user chats and maintained exclusively for Urjitam internal audit governance.
              </p>
              {loadingLogs ? (
                <div>Loading audit logs...</div>
              ) : silentLogs.length === 0 ? (
                <div style={{ color: isLight ? "#64748b" : "#94a3b8", fontSize: 13 }}>No silent admin logs recorded yet.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {silentLogs.map((log) => (
                    <div
                      key={log.id}
                      style={{ background: isLight ? "#f8fafc" : "#0b1120", border: `1px solid ${isLight ? "#cbd5e1" : "#263659"}`, borderRadius: 11, padding: "11px 14px" }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6, marginBottom: 4 }}>
                        <span style={{ fontSize: 12.5, fontWeight: 800, color: "#3b82f6" }}>
                          [{log.action}] {log.dealTitle} ({log.dealId})
                        </span>
                        <span style={{ fontSize: 11.5, color: isLight ? "#64748b" : "#94a3b8" }}>
                          {formatDateTime(log.timestamp || log.created_at)}
                        </span>
                      </div>
                      <div style={{ fontSize: 13 }}>{log.details}</div>
                      <div style={{ fontSize: 11, color: isLight ? "#64748b" : "#94a3b8", marginTop: 4 }}>
                        Executed by: <strong>{log.adminName}</strong> ({log.adminEmail})
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: selectedDeal ? "1fr 1.15fr" : "1fr", gap: 18, alignItems: "start" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {loadingDeals ? (
                  <div className="adm-card">Loading Deal Rooms...</div>
                ) : filteredDeals.length === 0 ? (
                  <div className="adm-card">No matching Deal Rooms found.</div>
                ) : (
                  filteredDeals.map((d) => {
                    const extraMembers = Array.isArray(d.participants) ? d.participants.length : 0;
                    const tcLabel = d.party_a_tc_accepted && d.party_b_tc_accepted
                      ? "T&C: Both Accepted"
                      : d.party_a_tc_accepted
                      ? "T&C: Party A Only"
                      : d.party_b_tc_accepted
                      ? "T&C: Party B Only"
                      : "T&C: Pending";

                    return (
                      <div
                        key={d.id}
                        className="adm-card"
                        style={{
                          border: selectedDeal?.id === d.id ? "2px solid #3b82f6" : undefined,
                          padding: "16px 18px"
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                              <h3 style={{ fontSize: 16.5, fontWeight: 800 }}>{d.title || d.id}</h3>
                              <span style={{ fontSize: 10.5, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: (d.status || "active") === "active" ? "rgba(16,185,129,0.18)" : "rgba(239,68,68,0.18)", color: (d.status || "active") === "active" ? "#10b981" : "#ef4444" }}>
                                {String(d.status || "active").toUpperCase()}
                              </span>
                              <span style={{ fontSize: 10.5, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: isLight ? "#fef3c7" : "#262016", color: isLight ? "#b45309" : "#fbbf24" }}>
                                {tcLabel}
                              </span>
                            </div>
                            <div style={{ fontSize: 12, color: isLight ? "#475569" : "#94a3b8", marginTop: 6, lineHeight: 1.55 }}>
                              <div><strong>Room ID:</strong> {d.id} &nbsp;•&nbsp; <strong>Created:</strong> {formatDateTime(d.created_at)}</div>
                              <div><strong>Party A:</strong> {d.customer_name} ({d.customer_email})</div>
                              <div><strong>Party B:</strong> {d.party_b_name} ({d.party_b_email}) {extraMembers > 0 ? `• +${extraMembers} Member(s)` : ""}</div>
                            </div>
                          </div>

                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button type="button" onClick={() => openRoomInspector(d)} className="adm-btn adm-btn-primary">
                              Inspect &amp; Manage
                            </button>
                            <a href={`/?room=${d.id}`} className="adm-btn">
                              Join Live Room ↗
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              {selectedDeal && (
                <div className="adm-card" style={{ position: "sticky", top: 18 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <div>
                      <h2 style={{ fontSize: 17, fontWeight: 800 }}>{selectedDeal.title}</h2>
                      <div style={{ fontSize: 11.5, color: isLight ? "#64748b" : "#94a3b8" }}>
                        {selectedDeal.id} • Created {formatDateTime(selectedDeal.created_at)}
                      </div>
                    </div>
                    <button type="button" onClick={() => setSelectedDeal(null)} className="adm-btn" style={{ padding: "4px 9px" }}>✕</button>
                  </div>

                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 12, color: computeTermsStatus(selectedDeal, roomMessages).bothAccepted ? "#10b981" : "#f59e0b" }}>
                    📜 {computeTermsStatus(selectedDeal, roomMessages).label}
                  </div>

                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
                    <button
                      type="button"
                      onClick={() => downloadAdminReadOnlyBackup(selectedDeal, roomMessages)}
                      className="adm-btn adm-btn-primary"
                    >
                      🔒 Download Read-Only Audit
                    </button>
                    {(selectedDeal.status || "active") === "active" ? (
                      <button type="button" onClick={() => handleUpdateDealStatus(selectedDeal, "closed")} className="adm-btn">
                        Lock / Close Room
                      </button>
                    ) : (
                      <button type="button" onClick={() => handleUpdateDealStatus(selectedDeal, "active")} className="adm-btn">
                        Reopen Room
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteDeal(selectedDeal)}
                      className="adm-btn"
                      style={{ color: "#ef4444", borderColor: "rgba(239,68,68,0.45)" }}
                    >
                      Delete Room
                    </button>
                  </div>

                  <div style={{ borderTop: `1px solid ${isLight ? "#e2e8f0" : "#263659"}`, paddingTop: 12, marginBottom: 14 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 800, marginBottom: 8 }}>👥 Authorized Participants (Silent Admin Control)</div>
                    <div style={{ fontSize: 12, marginBottom: 4 }}>• <strong>Party A:</strong> {selectedDeal.customer_name} ({selectedDeal.customer_email})</div>
                    <div style={{ fontSize: 12, marginBottom: 8 }}>• <strong>Party B:</strong> {selectedDeal.party_b_name} ({selectedDeal.party_b_email})</div>

                    {(Array.isArray(selectedDeal.participants) ? selectedDeal.participants : []).map((p, i) => (
                      <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, padding: "5px 8px", background: isLight ? "#f8fafc" : "#0b1120", borderRadius: 7, marginBottom: 5 }}>
                        <span>• {p.name} ({p.email}) — <em>Added by {p.addedBy || "Admin"}</em></span>
                        <button
                          type="button"
                          onClick={() => handleAdminRemoveMember(p.email, p.name)}
                          style={{ background: "none", border: "none", color: "#ef4444", fontWeight: 700, cursor: "pointer", fontSize: 11 }}
                        >
                          Remove
                        </button>
                      </div>
                    ))}

                    <form onSubmit={handleAdminAddMember} style={{ display: "flex", gap: 6, marginTop: 8 }}>
                      <input type="text" required value={addMemberName} onChange={(e) => setAddMemberName(e.target.value)} placeholder="Member Name" className="adm-input" style={{ padding: "7px 10px", fontSize: 12 }} />
                      <input type="email" required value={addMemberEmail} onChange={(e) => setAddMemberEmail(e.target.value)} placeholder="Member Email" className="adm-input" style={{ padding: "7px 10px", fontSize: 12 }} />
                      <button disabled={savingMember} type="submit" className="adm-btn adm-btn-primary" style={{ padding: "7px 12px" }}>+ Add</button>
                    </form>
                  </div>

                  <div style={{ borderTop: `1px solid ${isLight ? "#e2e8f0" : "#263659"}`, paddingTop: 12 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 800, marginBottom: 8 }}>💬 Live Audit Transcript</div>
                    <div style={{ maxHeight: 280, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8, paddingRight: 4 }}>
                      {loadingMsgs ? (
                        <div style={{ fontSize: 12 }}>Loading messages...</div>
                      ) : (
                        roomMessages
                          .filter((m) => {
                            const raw = String(m.content || "");
                            return m.sender_role !== "AdminSilentLog" && !raw.startsWith("[PIN_MSG]") && !raw.startsWith("[UNPIN_MSG]") && !raw.startsWith("[TC_ACCEPT]");
                          })
                          .map((m) => {
                            const { replyTo, body } = parseMessagePayload(m.content);
                            return (
                              <div key={m.id} style={{ background: isLight ? "#f8fafc" : "#0b1120", border: `1px solid ${isLight ? "#e2e8f0" : "#263659"}`, borderRadius: 9, padding: "8px 10px", fontSize: 12 }}>
                                <div style={{ fontSize: 10.5, color: isLight ? "#64748b" : "#94a3b8", marginBottom: 3 }}>
                                  <strong>{m.sender_name || "User"}</strong> ({m.sender_role}) &lt;{m.sender_email || "N/A"}&gt; • {formatDateTime(m.created_at)}
                                </div>
                                {replyTo && (
                                  <div style={{ fontSize: 11, color: "#3b82f6", marginBottom: 3 }}>
                                    ↩ Replying to {replyTo.sender}: {replyTo.snippet}
                                  </div>
                                )}
                                <div style={{ whiteSpace: "pre-wrap" }}>{body}</div>
                                {m.file_name && m.file_url && (
                                  <a href={m.file_url} target="_blank" rel="noreferrer" style={{ color: "#3b82f6", fontSize: 11.5, display: "inline-block", marginTop: 4 }}>
                                    📎 {m.file_name}
                                  </a>
                                )}
                              </div>
                            );
                          })
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {createModalOpen && (
          <div
            onClick={() => setCreateModalOpen(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}
          >
            <div onClick={(e) => e.stopPropagation()} className="adm-card" style={{ width: "100%", maxWidth: 460 }}>
              <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 12 }}>🛡️ Create New Deal Room (Admin)</h3>
              <form onSubmit={handleCreateRoom} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <input type="text" required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Project Name *" className="adm-input" />
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <input type="text" required value={partyAName} onChange={(e) => setPartyAName(e.target.value)} placeholder="Party A Name *" className="adm-input" />
                  <input type="email" required value={partyAEmail} onChange={(e) => setPartyAEmail(e.target.value)} placeholder="Party A Email *" className="adm-input" />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <input type="text" required value={partyBName} onChange={(e) => setPartyBName(e.target.value)} placeholder="Party B Name *" className="adm-input" />
                  <input type="email" required value={partyBEmail} onChange={(e) => setPartyBEmail(e.target.value)} placeholder="Party B Email *" className="adm-input" />
                </div>
                <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 8 }}>
                  <button type="button" onClick={() => setCreateModalOpen(false)} className="adm-btn">Cancel</button>
                  <button disabled={creatingRoom} type="submit" className="adm-btn adm-btn-primary">
                    {creatingRoom ? "Creating..." : "Launch Deal Room"}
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
