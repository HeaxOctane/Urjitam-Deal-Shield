"use client";

export const dynamic = "force-dynamic";

import { useEffect, useMemo, useState } from "react";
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
  if (!dealObj) {
    return {
      partyAAccepted: false,
      partyBAccepted: false,
      partyATime: null,
      partyBTime: null,
      bothAccepted: false,
      label: "Pending Both Parties"
    };
  }

  let partyAAccepted = Boolean(dealObj.party_a_tc_accepted);
  let partyBAccepted = Boolean(dealObj.party_b_tc_accepted);
  let partyATime = dealObj.party_a_tc_time || null;
  let partyBTime = dealObj.party_b_tc_time || null;

  for (const m of msgList || []) {
    const raw = String(m.content || "");
    if (raw.startsWith("[TC_ACCEPT]")) {
      try {
        const payload = JSON.parse(raw.slice(11));
        if (payload.role === "Party A") {
          partyAAccepted = true;
          partyATime = payload.acceptedAt || m.created_at;
        }
        if (payload.role === "Party B") {
          partyBAccepted = true;
          partyBTime = payload.acceptedAt || m.created_at;
        }
      } catch {}
    }
  }

  const bothAccepted = partyAAccepted && partyBAccepted;
  let label = "Pending Both Parties";
  if (bothAccepted) label = "Accepted by Both Parties";
  else if (partyAAccepted) label = "Party A Accepted • Awaiting Party B";
  else if (partyBAccepted) label = "Party B Accepted • Awaiting Party A";

  return { partyAAccepted, partyBAccepted, partyATime, partyBTime, bothAccepted, label };
}
export default function AdminCommandCenter() {
  const [theme, setTheme] = useState("dark");
  const [adminEmail, setAdminEmail] = useState("");
  const [loginInput, setLoginInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [authLoading, setAuthLoading] = useState(true);

  const [deals, setDeals] = useState([]);
  const [loadingDeals, setLoadingDeals] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [selectedDeal, setSelectedDeal] = useState(null);
  const [dealMessages, setDealMessages] = useState([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  const [adminReplyText, setAdminReplyText] = useState("");
  const [sendingAdminReply, setSendingAdminReply] = useState(false);

  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [savingMember, setSavingMember] = useState(false);

  const [confirmModal, setConfirmModal] = useState(null);
  const [backupModalOpen, setBackupModalOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (
        e.key === "F12" ||
        (e.ctrlKey && e.shiftKey && ["I", "J", "C", "i", "j", "c"].includes(e.key)) ||
        (e.ctrlKey && ["U", "S", "u", "s"].includes(e.key))
      ) {
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem("ds_theme");
    if (savedTheme === "light" || savedTheme === "dark") setTheme(savedTheme);

    const saved = (localStorage.getItem("ds_verified_email") || "").trim().toLowerCase();
    if (saved && ADMIN_EMAILS.includes(saved)) {
      setAdminEmail(saved);
    }
    setAuthLoading(false);
  }, []);

  useEffect(() => {
    if (adminEmail) {
      fetchAllDeals();
    }
  }, [adminEmail]);

  const toggleThemeMode = (nextTheme) => {
    setTheme(nextTheme);
    localStorage.setItem("ds_theme", nextTheme);
  };

  const handleAdminSignIn = (e) => {
    e.preventDefault();
    const clean = loginInput.trim().toLowerCase();
    if (!ADMIN_EMAILS.includes(clean)) {
      setLoginError("Access Restricted: Only authorized Urjitam Group Admin email IDs can access this console.");
      return;
    }
    localStorage.setItem("ds_verified_email", clean);
    setAdminEmail(clean);
    setLoginError("");
  };

  const handleSignOut = () => {
    localStorage.removeItem("ds_verified_email");
    setAdminEmail("");
    setSelectedDeal(null);
  };

  const fetchAllDeals = async () => {
    setLoadingDeals(true);
    const { data, error } = await supabase
      .from("deals")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setDeals(data);
      if (selectedDeal) {
        const refreshed = data.find((d) => d.id === selectedDeal.id);
        if (refreshed) setSelectedDeal(refreshed);
      }
    }
    setLoadingDeals(false);
  };

  const openDealInspector = async (dealObj) => {
    setSelectedDeal(dealObj);
    setActiveTab("overview");
    setLoadingMsgs(true);

    const { data } = await supabase
      .from("messages")
      .select("*")
      .eq("deal_id", dealObj.id)
      .order("created_at", { ascending: true });

    setDealMessages(data || []);
    setLoadingMsgs(false);
  };

  const logSilentAdminAction = async (dealId, actionSummary) => {
    await supabase.from("messages").insert({
      deal_id: dealId,
      sender_role: "AdminSilentLog",
      sender_name: ADMIN_NAMES[adminEmail] || "Urjitam Admin",
      sender_email: adminEmail,
      content: `[ADMIN AUDIT] ${actionSummary}`
    });
  };

  const handleUpdateRoomStatus = async (nextStatus) => {
    if (!selectedDeal) return;
    const { error } = await supabase
      .from("deals")
      .update({ status: nextStatus })
      .eq("id", selectedDeal.id);

    if (!error) {
      await logSilentAdminAction(selectedDeal.id, `Room status changed to ${nextStatus.toUpperCase()}`);
      setSelectedDeal((prev) => (prev ? { ...prev, status: nextStatus } : prev));
      fetchAllDeals();
      openDealInspector({ ...selectedDeal, status: nextStatus });
    }
    setConfirmModal(null);
  };

  const handleResetTermsAcceptance = async () => {
    if (!selectedDeal) return;
    const { error } = await supabase
      .from("deals")
      .update({ party_a_tc_accepted: false, party_b_tc_accepted: false })
      .eq("id", selectedDeal.id);

    if (!error) {
      await supabase.from("messages").insert({
        deal_id: selectedDeal.id,
        sender_role: "System",
        sender_name: "Deal Shield",
        sender_email: adminEmail,
        content: `🔄 Terms & Conditions acceptance was reset by Urjitam Admin. Both Party A and Party B must re-accept to continue.`
      });
      await logSilentAdminAction(selectedDeal.id, "Reset Terms & Conditions acceptance");
      const updated = { ...selectedDeal, party_a_tc_accepted: false, party_b_tc_accepted: false };
      setSelectedDeal(updated);
      fetchAllDeals();
      openDealInspector(updated);
    }
    setConfirmModal(null);
  };

  const handleDeleteRoom = async () => {
    if (!selectedDeal) return;
    const targetId = selectedDeal.id;
    await supabase.from("messages").delete().eq("deal_id", targetId);
    const { error } = await supabase.from("deals").delete().eq("id", targetId);

    if (!error) {
      setSelectedDeal(null);
      setDealMessages([]);
      fetchAllDeals();
    }
    setConfirmModal(null);
  };

  const handlePostOfficialAdminMessage = async (e) => {
    e.preventDefault();
    if (!selectedDeal || !adminReplyText.trim()) return;
    setSendingAdminReply(true);

    const adminDisplay = ADMIN_NAMES[adminEmail] || "Urjitam Admin";
    await supabase.from("messages").insert({
      deal_id: selectedDeal.id,
      sender_role: "Admin Mode",
      sender_name: `${adminDisplay} (Urjitam Group)`,
      sender_email: adminEmail,
      content: adminReplyText.trim()
    });

    setAdminReplyText("");
    setSendingAdminReply(false);
    openDealInspector(selectedDeal);
  };

  const handleAdminAddMember = async (e) => {
    e.preventDefault();
    if (!selectedDeal || !newMemberName.trim() || !newMemberEmail.trim()) return;
    setSavingMember(true);

    const cleanEmail = newMemberEmail.trim().toLowerCase();
    const cleanName = newMemberName.trim();
    const existing = Array.isArray(selectedDeal.participants) ? selectedDeal.participants : [];

    if (
      selectedDeal.customer_email?.toLowerCase() === cleanEmail ||
      selectedDeal.party_b_email?.toLowerCase() === cleanEmail ||
      existing.some((p) => p.email?.toLowerCase() === cleanEmail)
    ) {
      alert("This email is already registered in this Deal Room.");
      setSavingMember(false);
      return;
    }

    const updatedList = [
      ...existing,
      { name: cleanName, email: cleanEmail, role: "Member", addedBy: "Admin" }
    ];

    const { error } = await supabase
      .from("deals")
      .update({ participants: updatedList })
      .eq("id", selectedDeal.id);

    if (!error) {
      await logSilentAdminAction(selectedDeal.id, `Added Member ${cleanName} (${cleanEmail})`);
      const updatedDeal = { ...selectedDeal, participants: updatedList };
      setSelectedDeal(updatedDeal);
      fetchAllDeals();
      openDealInspector(updatedDeal);
      setNewMemberName("");
      setNewMemberEmail("");
    }
    setSavingMember(false);
  };

  const handleAdminRemoveMember = async (memberEmail, memberName) => {
    if (!selectedDeal) return;
    if (!window.confirm(`Remove ${memberName} from ${selectedDeal.title}?`)) return;
    setSavingMember(true);

    const existing = Array.isArray(selectedDeal.participants) ? selectedDeal.participants : [];
    const updatedList = existing.filter((p) => p.email?.toLowerCase() !== memberEmail.toLowerCase());

    const { error } = await supabase
      .from("deals")
      .update({ participants: updatedList })
      .eq("id", selectedDeal.id);

    if (!error) {
      await logSilentAdminAction(selectedDeal.id, `Removed Member ${memberName} (${memberEmail})`);
      const updatedDeal = { ...selectedDeal, participants: updatedList };
      setSelectedDeal(updatedDeal);
      fetchAllDeals();
      openDealInspector(updatedDeal);
    }
    setSavingMember(false);
  };

  const downloadAdminReadOnlyBackup = () => {
    if (!selectedDeal) return;
    const stamp = formatDateTime(new Date().toISOString());
    const tStatus = computeTermsStatus(selectedDeal, dealMessages);

    const lines = [
      "====================================================================",
      "URJITAM DEAL SHIELD (UDS) — LOCKED READ-ONLY ADMIN BACKUP RECORD",
      `Generated On: ${stamp} (Read-Only Certified Record)`,
      "====================================================================",
      `Project Name: ${selectedDeal.title}`,
      `Deal Room ID: ${selectedDeal.id}`,
      `Status: ${String(selectedDeal.status || "active").toUpperCase()}`,
      `Created On: ${formatDateTime(selectedDeal.created_at)}`,
      `Party A (Main): ${selectedDeal.customer_name} <${selectedDeal.customer_email}>`,
      `Party B (Main): ${selectedDeal.party_b_name} <${selectedDeal.party_b_email}>`,
      `Terms & Conditions Status: ${tStatus.label}`,
      "--------------------------------------------------------------------",
      ""
    ];

    dealMessages.forEach((m) => {
      const c = String(m.content || "");
      if (c.startsWith("[PIN_MSG]") || c.startsWith("[UNPIN_MSG]") || c.startsWith("[TC_ACCEPT]")) return;
      const { replyTo, body } = parseMessagePayload(c);
      lines.push(`[${formatDateTime(m.created_at)}] ${m.sender_name || "Participant"} (${m.sender_role}) <${m.sender_email || "N/A"}>:`);
      if (replyTo) lines.push(`   -> Replying to ${replyTo.sender}: ${replyTo.snippet}`);
      lines.push(`   ${body.replace("[TC_NOTIFY]", "")}`);
      if (m.file_name) lines.push(`   [Attachment: ${m.file_name}]`);
      lines.push("");
    });

    lines.push("====================================================================");
    lines.push(`END OF READ-ONLY BACKUP RECORD • ${stamp}`);

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const safeTitle = (selectedDeal.title || selectedDeal.id).replace(/[^a-zA-Z0-9_-]/g, "_");
    a.download = `${safeTitle}_Admin_Backup_READ_ONLY.txt`;
    a.click();
  };

  const filteredDeals = useMemo(() => {
    return deals.filter((d) => {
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
  }, [deals, searchQuery, statusFilter]);

  const selectedTermsStatus = useMemo(
    () => computeTermsStatus(selectedDeal, dealMessages),
    [selectedDeal, dealMessages]
  );

  const isLight = theme === "light";

  const ADMIN_STYLES = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: ${isLight ? "#f1f5f9" : "#090e1a"};
      color: ${isLight ? "#0f172a" : "#e2e8f0"};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .adm-watermark {
      position: fixed;
      top: 52%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: min(520px, 80vw);
      opacity: ${isLight ? "0.06" : "0.05"};
      pointer-events: none;
      z-index: 0;
      user-select: none;
    }
    .adm-header {
      background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 75%, #0369a1 100%);
      color: #ffffff;
      padding: 13px 22px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      box-shadow: 0 6px 20px rgba(2, 6, 23, 0.35);
      position: relative;
      z-index: 20;
    }
    .adm-card {
      background: ${isLight ? "#ffffff" : "#11192e"};
      border: 1px solid ${isLight ? "#cbd5e1" : "#243456"};
      border-radius: 14px;
      padding: 18px;
      box-shadow: ${isLight ? "0 8px 24px rgba(15, 23, 42, 0.05)" : "0 12px 30px rgba(2, 6, 23, 0.4)"};
      position: relative;
      z-index: 2;
    }
    .adm-input {
      width: 100%;
      background: ${isLight ? "#f8fafc" : "#090e1a"};
      border: 1.5px solid ${isLight ? "#cbd5e1" : "#2f426b"};
      color: ${isLight ? "#0f172a" : "#f1f5f9"};
      padding: 9px 13px;
      border-radius: 9px;
      font-size: 13.5px;
      outline: none;
    }
    .adm-input:focus { border-color: #3b82f6; }
    .adm-btn {
      background: ${isLight ? "#f1f5f9" : "#1b2847"};
      border: 1px solid ${isLight ? "#cbd5e1" : "#324773"};
      color: ${isLight ? "#1e293b" : "#e2e8f0"};
      padding: 8px 13px;
      border-radius: 9px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      text-decoration: none;
    }
    .adm-btn:hover { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .adm-btn-primary {
      background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
      border-color: #3b82f6;
      color: #ffffff;
    }
    .adm-party-green {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: rgba(16, 185, 129, 0.18);
      border: 1px solid #10b981;
      color: ${isLight ? "#047857" : "#34d399"};
      font-size: 10.5px;
      font-weight: 800;
      padding: 2px 8px;
      border-radius: 999px;
    }
    .adm-member-pill {
      display: inline-flex;
      align-items: center;
      background: ${isLight ? "#e2e8f0" : "#1e2d4f"};
      color: ${isLight ? "#475569" : "#94a3b8"};
      font-size: 10.5px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
    }
  `;

  if (authLoading) {
    return (
      <div style={{ minHeight: "100vh", background: "#090e1a", color: "#93c5fd", display: "flex", alignItems: "center", justifyContent: "center" }}>
        Loading Urjitam Admin Command Center...
      </div>
    );
  }

  if (!adminEmail) {
    return (
      <>
        <style>{ADMIN_STYLES}</style>
        <div onContextMenu={(e) => e.preventDefault()} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, position: "relative" }}>
          <img src="/deal-shield-logo.png" alt="" aria-hidden="true" className="adm-watermark" />
          <div className="adm-card" style={{ width: "100%", maxWidth: 430 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <img src="/deal-shield-logo.png" alt="Deal Shield By Urjitam Group" style={{ height: 48, objectFit: "contain" }} />
              <span style={{ background: "#f59e0b", color: "#0f172a", fontWeight: 900, fontSize: 10.5, padding: "3px 9px", borderRadius: 999 }}>
                ADMIN CONSOLE
              </span>
            </div>
            <p style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8", marginBottom: 16 }}>
              Enter an authorized Urjitam Group Admin email address to access the Command Center.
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
              <button type="submit" className="adm-btn adm-btn-primary" style={{ justifyContent: "center", padding: 11, fontSize: 14 }}>
                Unlock Admin Console →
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
      <div onContextMenu={(e) => e.preventDefault()} style={{ minHeight: "100vh", position: "relative" }}>
        <img src="/deal-shield-logo.png" alt="" aria-hidden="true" className="adm-watermark" />

        <div className="adm-header">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <img
              src="/deal-shield-logo.png"
              alt="Deal Shield"
              style={{ height: 42, objectFit: "contain", background: "rgba(255,255,255,0.94)", padding: "3px 8px", borderRadius: 9 }}
            />
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <h1 style={{ fontSize: 18, fontWeight: 800 }}>Admin Command Center</h1>
                <span style={{ background: "#f59e0b", border: "1.5px solid #fef08a", color: "#0f172a", fontSize: 10.5, fontWeight: 900, padding: "2px 10px", borderRadius: 999 }}>
                  🛡️ ADMIN MODE
                </span>
              </div>
              <span style={{ fontSize: 11.5, color: "#bae6fd" }}>
                Signed in as {ADMIN_NAMES[adminEmail] || adminEmail}
              </span>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <a href="/" className="adm-btn" style={{ background: "rgba(255,255,255,0.14)", borderColor: "rgba(255,255,255,0.28)", color: "#fff" }}>
              ← User Workspace
            </a>
            <button
              type="button"
              onClick={() => toggleThemeMode(isLight ? "dark" : "light")}
              className="adm-btn"
              style={{ background: "rgba(255,255,255,0.14)", borderColor: "rgba(255,255,255,0.28)", color: "#fff" }}
            >
              {isLight ? "🌙 Dark" : "☀️ Light"}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="adm-btn"
              style={{ background: "rgba(239,68,68,0.24)", borderColor: "#ef4444", color: "#fecaca" }}
            >
              Sign Out
            </button>
          </div>
        </div>

        <div style={{ maxWidth: 1280, margin: "22px auto", padding: "0 18px", display: "grid", gridTemplateColumns: "minmax(310px, 390px) 1fr", gap: 18, position: "relative", zIndex: 2 }}>
          <div className="adm-card" style={{ display: "flex", flexDirection: "column", gap: 12, maxHeight: "calc(100vh - 110px)", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ fontSize: 16, fontWeight: 800 }}>All Deal Rooms ({filteredDeals.length})</h2>
              <button type="button" onClick={fetchAllDeals} className="adm-btn" style={{ padding: "5px 9px", fontSize: 11 }}>
                ↻ Refresh
              </button>
            </div>

            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search project name, party, or email..."
              className="adm-input"
            />

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {["all", "active", "frozen", "completed"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`adm-btn ${statusFilter === st ? "adm-btn-primary" : ""}`}
                  style={{ padding: "5px 10px", fontSize: 11, textTransform: "uppercase" }}
                >
                  {st}
                </button>
              ))}
            </div>

            {loadingDeals ? (
              <div style={{ fontSize: 13, padding: 16, textAlign: "center" }}>Loading Deal Rooms...</div>
            ) : filteredDeals.length === 0 ? (
              <div style={{ fontSize: 13, padding: 16, textAlign: "center", color: "#94a3b8" }}>No Deal Rooms match your filter.</div>
            ) : (
              filteredDeals.map((d) => {
                const isSelected = selectedDeal?.id === d.id;
                return (
                  <div
                    key={d.id}
                    onClick={() => openDealInspector(d)}
                    style={{
                      padding: 13,
                      borderRadius: 11,
                      cursor: "pointer",
                      background: isSelected ? (isLight ? "#eff6ff" : "#1a2a4d") : (isLight ? "#f8fafc" : "#0c1324"),
                      border: `1.5px solid ${isSelected ? "#3b82f6" : (isLight ? "#cbd5e1" : "#243456")}`
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginBottom: 4 }}>
                      <strong style={{ fontSize: 14 }}>{d.title || "Untitled Project"}</strong>
                      <span style={{ fontSize: 10, fontWeight: 800, padding: "2px 7px", borderRadius: 999, background: d.status === "active" ? "rgba(16,185,129,0.2)" : "rgba(239,68,68,0.2)", color: d.status === "active" ? "#10b981" : "#ef4444" }}>
                        {String(d.status || "active").toUpperCase()}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: isLight ? "#475569" : "#94a3b8", display: "flex", flexWrap: "wrap", gap: 5, marginTop: 4 }}>
                      <span className="adm-party-green">Party A: {d.customer_name}</span>
                      <span className="adm-party-green">Party B: {d.party_b_name}</span>
                    </div>
                    <div style={{ fontSize: 11, color: "#64748b", marginTop: 5 }}>
                      Created: {formatDateTime(d.created_at)}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="adm-card" style={{ maxHeight: "calc(100vh - 110px)", overflowY: "auto" }}>
            {!selectedDeal ? (
              <div style={{ padding: 60, textAlign: "center", color: isLight ? "#64748b" : "#94a3b8" }}>
                <h3 style={{ fontSize: 18, marginBottom: 8 }}>Select a Deal Room to Inspect</h3>
                <p style={{ fontSize: 13 }}>
                  Click any Deal Room on the left to review Party A &amp; Party B T&amp;C acceptance, manage members, inspect full logs, or download a Read-Only Backup.
                </p>
              </div>
            ) : (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12, paddingBottom: 14, borderBottom: `1px solid ${isLight ? "#e2e8f0" : "#243456"}` }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <h2 style={{ fontSize: 20, fontWeight: 800 }}>{selectedDeal.title}</h2>
                      <span style={{ background: "#f59e0b", color: "#0f172a", fontSize: 10.5, fontWeight: 900, padding: "2px 9px", borderRadius: 999 }}>
                        🛡️ ADMIN MODE
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: isLight ? "#64748b" : "#94a3b8", marginTop: 4 }}>
                      Room Code: <strong>{selectedDeal.id}</strong> • Created: <strong>{formatDateTime(selectedDeal.created_at)}</strong>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <a
                      href={`/?room=${selectedDeal.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="adm-btn adm-btn-primary"
                    >
                      💬 Enter Room (Admin Mode) ↗
                    </a>
                    <button type="button" onClick={() => setBackupModalOpen(true)} className="adm-btn">
                      🔒 Backup
                    </button>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "14px 0" }}>
                  {[
                    { id: "overview", label: "📋 Overview & T&C Status" },
                    { id: "messages", label: `💬 Full Transcript & Audit Logs (${dealMessages.length})` },
                    { id: "members", label: "👥 Party A, Party B & Members" }
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`adm-btn ${activeTab === t.id ? "adm-btn-primary" : ""}`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {activeTab === "overview" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                      <div style={{ padding: 14, borderRadius: 11, background: isLight ? "#ecfdf5" : "rgba(16,185,129,0.08)", border: "1.5px solid #10b981" }}>
                        <span className="adm-party-green" style={{ marginBottom: 6 }}>★ Party A (Main)</span>
                        <div style={{ fontSize: 15, fontWeight: 800 }}>{selectedDeal.customer_name}</div>
                        <div style={{ fontSize: 12.5, color: isLight ? "#475569" : "#94a3b8" }}>{selectedDeal.customer_email}</div>
                        <div style={{ fontSize: 12, marginTop: 6, fontWeight: 700, color: selectedTermsStatus.partyAAccepted ? "#10b981" : "#f59e0b" }}>
                          {selectedTermsStatus.partyAAccepted
                            ? `✓ Accepted T&C (${formatDateTime(selectedTermsStatus.partyATime)})`
                            : "⏳ T&C Acceptance Pending"}
                        </div>
                      </div>

                      <div style={{ padding: 14, borderRadius: 11, background: isLight ? "#ecfdf5" : "rgba(16,185,129,0.08)", border: "1.5px solid #10b981" }}>
                        <span className="adm-party-green" style={{ marginBottom: 6 }}>★ Party B (Main)</span>
                        <div style={{ fontSize: 15, fontWeight: 800 }}>{selectedDeal.party_b_name}</div>
                        <div style={{ fontSize: 12.5, color: isLight ? "#475569" : "#94a3b8" }}>{selectedDeal.party_b_email}</div>
                        <div style={{ fontSize: 12, marginTop: 6, fontWeight: 700, color: selectedTermsStatus.partyBAccepted ? "#10b981" : "#f59e0b" }}>
                          {selectedTermsStatus.partyBAccepted
                            ? `✓ Accepted T&C (${formatDateTime(selectedTermsStatus.partyBTime)})`
                            : "⏳ T&C Acceptance Pending"}
                        </div>
                      </div>
                    </div>

                    <div style={{ padding: 14, borderRadius: 11, background: isLight ? "#f8fafc" : "#0c1324", border: `1px solid ${isLight ? "#cbd5e1" : "#243456"}` }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                        <div>
                          <div style={{ fontSize: 13.5, fontWeight: 800 }}>📜 Deal Terms &amp; Conditions Control</div>
                          <div style={{ fontSize: 12, color: isLight ? "#475569" : "#94a3b8" }}>
                            Current Status: <strong>{selectedTermsStatus.label}</strong>
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <a href="/terms" target="_blank" rel="noreferrer" className="adm-btn">
                            📄 View Read-Only T&amp;C PDF ↗
                          </a>
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ type: "reset_tc", label: "Reset Terms & Conditions Acceptance" })}
                            className="adm-btn"
                          >
                            🔄 Reset T&amp;C Acceptance
                          </button>
                        </div>
                      </div>
                    </div>

                    <div style={{ padding: 14, borderRadius: 11, background: isLight ? "#f8fafc" : "#0c1324", border: `1px solid ${isLight ? "#cbd5e1" : "#243456"}` }}>
                      <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 10 }}>⚙️ Room Lifecycle Controls</div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button type="button" onClick={() => setConfirmModal({ type: "status", nextStatus: "active", label: "Activate Deal Room" })} className="adm-btn">
                          ✅ Set Active
                        </button>
                        <button type="button" onClick={() => setConfirmModal({ type: "status", nextStatus: "frozen", label: "Freeze Deal Room (Read-Only)" })} className="adm-btn">
                          ❄️ Freeze Room
                        </button>
                        <button type="button" onClick={() => setConfirmModal({ type: "status", nextStatus: "completed", label: "Mark Deal Completed" })} className="adm-btn">
                          🏁 Mark Completed
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmModal({ type: "delete", label: "Permanently Delete Deal Room" })}
                          className="adm-btn"
                          style={{ color: "#ef4444", borderColor: "rgba(239,68,68,0.45)" }}
                        >
                          🗑️ Delete Room
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                {activeTab === "messages" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div style={{ maxHeight: 380, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8, padding: 10, borderRadius: 11, background: isLight ? "#f8fafc" : "#090e1a", border: `1px solid ${isLight ? "#cbd5e1" : "#243456"}` }}>
                      {loadingMsgs ? (
                        <div style={{ textAlign: "center", padding: 20 }}>Loading transcript...</div>
                      ) : dealMessages.length === 0 ? (
                        <div style={{ textAlign: "center", padding: 20, color: "#94a3b8" }}>No messages recorded yet.</div>
                      ) : (
                        dealMessages.map((m) => {
                          const isSilent = m.sender_role === "AdminSilentLog";
                          const { body } = parseMessagePayload(m.content);
                          return (
                            <div
                              key={m.id}
                              style={{
                                padding: "9px 12px",
                                borderRadius: 9,
                                fontSize: 12.5,
                                background: isSilent ? "rgba(245,158,11,0.14)" : (isLight ? "#ffffff" : "#11192e"),
                                border: `1px solid ${isSilent ? "#f59e0b" : (isLight ? "#cbd5e1" : "#243456")}`
                              }}
                            >
                              <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 3 }}>
                                {m.sender_name || "Participant"} ({m.sender_role}) • <span style={{ opacity: 0.8 }}>{m.sender_email || "System"}</span> • {formatDateTime(m.created_at)}
                              </div>
                              <div style={{ whiteSpace: "pre-wrap" }}>{body}</div>
                              {m.file_name && m.file_url && (
                                <a href={m.file_url} target="_blank" rel="noreferrer" style={{ fontSize: 11.5, color: "#3b82f6", display: "inline-block", marginTop: 4 }}>
                                  📎 {m.file_name}
                                </a>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>

                    <form onSubmit={handlePostOfficialAdminMessage} style={{ display: "flex", gap: 8 }}>
                      <input
                        type="text"
                        value={adminReplyText}
                        onChange={(e) => setAdminReplyText(e.target.value)}
                        placeholder="Post an official Urjitam Admin message into this Deal Room..."
                        className="adm-input"
                      />
                      <button disabled={sendingAdminReply} type="submit" className="adm-btn adm-btn-primary">
                        {sendingAdminReply ? "Posting..." : "Post Official Note"}
                      </button>
                    </form>
                  </div>
                )}
                {activeTab === "members" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      <div style={{ padding: 11, borderRadius: 10, background: isLight ? "#ecfdf5" : "rgba(16,185,129,0.1)", border: "1.5px solid #10b981", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div>
                          <strong>{selectedDeal.customer_name}</strong>{" "}
                          <span className="adm-party-green">★ Party A (Main)</span>
                          <div style={{ fontSize: 12, color: "#64748b" }}>{selectedDeal.customer_email}</div>
                        </div>
                      </div>

                      <div style={{ padding: 11, borderRadius: 10, background: isLight ? "#ecfdf5" : "rgba(16,185,129,0.1)", border: "1.5px solid #10b981", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div>
                          <strong>{selectedDeal.party_b_name}</strong>{" "}
                          <span className="adm-party-green">★ Party B (Main)</span>
                          <div style={{ fontSize: 12, color: "#64748b" }}>{selectedDeal.party_b_email}</div>
                        </div>
                      </div>

                      {(Array.isArray(selectedDeal.participants) ? selectedDeal.participants : []).map((p, idx) => (
                        <div
                          key={`${p.email}-${idx}`}
                          style={{
                            padding: 11,
                            borderRadius: 10,
                            background: isLight ? "#f8fafc" : "#0c1324",
                            border: `1px solid ${isLight ? "#cbd5e1" : "#243456"}`,
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center"
                          }}
                        >
                          <div>
                            <strong>{p.name}</strong>{" "}
                            <span className="adm-member-pill">Member</span>
                            <div style={{ fontSize: 12, color: "#64748b" }}>
                              {p.email} • Added by {p.addedBy || "Participant"}
                            </div>
                          </div>
                          <button
                            disabled={savingMember}
                            type="button"
                            onClick={() => handleAdminRemoveMember(p.email, p.name)}
                            className="adm-btn"
                            style={{ color: "#ef4444", borderColor: "rgba(239,68,68,0.45)", padding: "5px 9px", fontSize: 11 }}
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={handleAdminAddMember}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr auto",
                        gap: 8,
                        paddingTop: 10,
                        borderTop: `1px solid ${isLight ? "#e2e8f0" : "#243456"}`
                      }}
                    >
                      <input
                        type="text"
                        required
                        value={newMemberName}
                        onChange={(e) => setNewMemberName(e.target.value)}
                        placeholder="Member Full Name *"
                        className="adm-input"
                      />
                      <input
                        type="email"
                        required
                        value={newMemberEmail}
                        onChange={(e) => setNewMemberEmail(e.target.value)}
                        placeholder="Member Email *"
                        className="adm-input"
                      />
                      <button disabled={savingMember} type="submit" className="adm-btn adm-btn-primary">
                        {savingMember ? "Adding..." : "+ Add Member"}
                      </button>
                    </form>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {confirmModal && (
          <div
            onClick={() => setConfirmModal(null)}
            style={{ position: "fixed", inset: 0, background: "rgba(2,6,23,0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}
          >
            <div onClick={(e) => e.stopPropagation()} className="adm-card" style={{ width: "100%", maxWidth: 410 }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 8 }}>{confirmModal.label}</h3>
              <p style={{ fontSize: 13, color: isLight ? "#475569" : "#cbd5e1", marginBottom: 16 }}>
                Are you sure you want to apply this action to <strong>{selectedDeal?.title}</strong>?
              </p>
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setConfirmModal(null)} className="adm-btn">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirmModal.type === "status") handleUpdateRoomStatus(confirmModal.nextStatus);
                    else if (confirmModal.type === "reset_tc") handleResetTermsAcceptance();
                    else if (confirmModal.type === "delete") handleDeleteRoom();
                  }}
                  className="adm-btn adm-btn-primary"
                >
                  Confirm Action
                </button>
              </div>
            </div>
          </div>
        )}

        {backupModalOpen && (
          <div
            onClick={() => setBackupModalOpen(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(2,6,23,0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}
          >
            <div onClick={(e) => e.stopPropagation()} className="adm-card" style={{ width: "100%", maxWidth: 420 }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 8 }}>🔒 Backup</h3>
              <p style={{ fontSize: 13, color: isLight ? "#475569" : "#cbd5e1", lineHeight: 1.55, marginBottom: 16 }}>
                Your backup will be downloaded as a locked <strong>Read-Only file</strong> stamped with the current date and time so it cannot be edited.
              </p>
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setBackupModalOpen(false)} className="adm-btn">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBackupModalOpen(false);
                    downloadAdminReadOnlyBackup();
                  }}
                  className="adm-btn adm-btn-primary"
                >
                  ✓ Download Read-Only File
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
