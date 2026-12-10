"use client";

import { useEffect, useMemo, useState } from "react";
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

function parseMessagePayload(rawContent) {
  const txt = String(rawContent || "");
  if (txt.startsWith("[REPLY_JSON]")) {
    const nlIdx = txt.indexOf("\n");
    if (nlIdx !== -1) {
      try {
        const meta = JSON.parse(txt.slice(12, nlIdx));
        return { replyTo: meta, body: txt.slice(nlIdx + 1) };
      } catch {
        return { replyTo: null, body: txt };
      }
    }
  }
  return { replyTo: null, body: txt };
}

function computeTermsStatus(msgs) {
  let partyAAccepted = false;
  let partyBAccepted = false;
  let partyATime = "";
  let partyBTime = "";

  for (const m of msgs || []) {
    const raw = String(m.content || "");
    if (raw.startsWith("[TC_ACCEPT]")) {
      try {
        const data = JSON.parse(raw.slice(11));
        if (data.role === "Party A") {
          partyAAccepted = true;
          partyATime = data.time || formatDateTime(m.created_at);
        } else if (data.role === "Party B") {
          partyBAccepted = true;
          partyBTime = data.time || formatDateTime(m.created_at);
        }
      } catch {}
    }
  }

  const bothAccepted = partyAAccepted && partyBAccepted;
  let label = "Pending Both Parties";
  if (bothAccepted) label = "Accepted by Both Parties";
  else if (partyAAccepted) label = "Party A Accepted • Party B Pending";
  else if (partyBAccepted) label = "Party B Accepted • Party A Pending";

  return { partyAAccepted, partyBAccepted, partyATime, partyBTime, bothAccepted, label };
}
export default function AdminCommandCenter() {
  const [theme, setTheme] = useState("light");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminName, setAdminName] = useState("Urjitam Admin");
  const [loginInput, setLoginInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [deals, setDeals] = useState([]);
  const [loadingDeals, setLoadingDeals] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [selectedDeal, setSelectedDeal] = useState(null);
  const [dealMessages, setDealMessages] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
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
    const savedTheme = localStorage.getItem("ds_theme_mode");
    if (savedTheme === "light" || savedTheme === "dark") setTheme(savedTheme);

    const saved = (localStorage.getItem("ds_verified_email") || "").trim().toLowerCase();
    if (saved) {
      verifyAdminAccess(saved);
    } else {
      setCheckingAuth(false);
    }
  }, []);

  const verifyAdminAccess = async (emailToCheck) => {
    const clean = emailToCheck.trim().toLowerCase();
    const { data } = await supabase
      .from("observer_team")
      .select("email, name")
      .eq("email", clean)
      .maybeSingle();

    if (MASTER_ADMINS.includes(clean) || data) {
      localStorage.setItem("ds_verified_email", clean);
      setAdminEmail(clean);
      setAdminName(data?.name || (clean === "tohexaoctane@gmail.com" ? "Urjitam Super Admin" : "Urjitam Admin"));
      setCheckingAuth(false);
      fetchAllDeals();
      return true;
    }

    setCheckingAuth(false);
    return false;
  };

  const toggleThemeMode = (next) => {
    setTheme(next);
    localStorage.setItem("ds_theme_mode", next);
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    const clean = loginInput.trim().toLowerCase();
    const ok = await verifyAdminAccess(clean);
    if (!ok) {
      setLoginError("Access Denied: Only authorized Urjitam Admin emails can enter the Command Center.");
    } else {
      setLoginError("");
    }
  };

  const handleSignOut = () => {
    localStorage.removeItem("ds_verified_email");
    setAdminEmail("");
    setSelectedDeal(null);
    setDealMessages([]);
  };

  const fetchAllDeals = async () => {
    setLoadingDeals(true);
    const { data } = await supabase
      .from("deals")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setDeals(data);
    setLoadingDeals(false);
  };

  const logAdminAudit = async (dealObj, actionType, detailsText) => {
    await supabase.from("admin_audit_logs").insert({
      admin_email: adminEmail,
      admin_name: adminName,
      deal_id: dealObj?.id || "",
      project_title: dealObj?.title || "",
      action_type: actionType,
      details: detailsText
    });
  };

  const openDealInspector = async (dealObj) => {
    setSelectedDeal(dealObj);
    setActiveTab("overview");
    setLoadingMsgs(true);

    const [{ data: msgs }, { data: logs }] = await Promise.all([
      supabase.from("messages").select("*").eq("deal_id", dealObj.id).order("created_at", { ascending: true }),
      supabase.from("admin_audit_logs").select("*").eq("deal_id", dealObj.id).order("created_at", { ascending: false })
    ]);

    setDealMessages(msgs || []);
    setAuditLogs(logs || []);
    setLoadingMsgs(false);
  };

  const handleUpdateRoomStatus = async (nextStatus) => {
    if (!selectedDeal) return;
    await supabase.from("deals").update({ status: nextStatus }).eq("id", selectedDeal.id);
    await logAdminAudit(selectedDeal, "STATUS_CHANGE", `Updated room status to ${nextStatus.toUpperCase()}.`);
    await supabase.from("messages").insert({
      deal_id: selectedDeal.id,
      sender_role: "System",
      sender_name: "Deal Shield",
      sender_email: adminEmail,
      content: `🛡️ Room status updated to ${nextStatus.toUpperCase()} by Urjitam Admin (${adminName}).`
    });

    const updated = { ...selectedDeal, status: nextStatus };
    setSelectedDeal(updated);
    setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    setConfirmModal(null);
    openDealInspector(updated);
  };

  const handleResetTermsAcceptance = async () => {
    if (!selectedDeal) return;
    await logAdminAudit(selectedDeal, "RESET_TC", "Reset Terms & Conditions acceptance status.");
    await supabase.from("messages").delete().eq("deal_id", selectedDeal.id).like("content", "[TC_ACCEPT]%");
    await supabase.from("messages").insert({
      deal_id: selectedDeal.id,
      sender_role: "System",
      sender_name: "Deal Shield",
      sender_email: adminEmail,
      content: `🔄 Terms & Conditions acceptance was reset by Urjitam Admin (${adminName}). Both Party A and Party B must accept again.`
    });

    setConfirmModal(null);
    openDealInspector(selectedDeal);
  };

  const handleDeleteRoom = async () => {
    if (!selectedDeal) return;
    await logAdminAudit(selectedDeal, "DELETE_ROOM", `Deleted Deal Room "${selectedDeal.title}" (${selectedDeal.id}).`);
    await supabase.from("messages").delete().eq("deal_id", selectedDeal.id);
    await supabase.from("deals").delete().eq("id", selectedDeal.id);
    setDeals((prev) => prev.filter((d) => d.id !== selectedDeal.id));
    setSelectedDeal(null);
    setDealMessages([]);
    setConfirmModal(null);
  };

  const handlePostOfficialAdminMessage = async (e) => {
    e.preventDefault();
    if (!selectedDeal || !adminReplyText.trim()) return;
    setSendingAdminReply(true);

    await supabase.from("messages").insert({
      deal_id: selectedDeal.id,
      sender_role: "Admin",
      sender_name: adminName,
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
      alert("This email is already authorized in this Deal Room.");
      setSavingMember(false);
      return;
    }

    const updatedList = [...existing, { name: cleanName, email: cleanEmail, role: "Member", addedBy: "Admin" }];
    await supabase.from("deals").update({ participants: updatedList }).eq("id", selectedDeal.id);
    await logAdminAudit(selectedDeal, "ADD_MEMBER", `Authorized new member ${cleanName} (${cleanEmail}).`);

    const updated = { ...selectedDeal, participants: updatedList };
    setSelectedDeal(updated);
    setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    setNewMemberName("");
    setNewMemberEmail("");
    setSavingMember(false);
    openDealInspector(updated);
  };

  const handleAdminRemoveMember = async (memberEmail, memberName) => {
    if (!selectedDeal) return;
    if (!window.confirm(`Remove ${memberName} (${memberEmail}) from this Deal Room?`)) return;
    setSavingMember(true);

    const existing = Array.isArray(selectedDeal.participants) ? selectedDeal.participants : [];
    const updatedList = existing.filter((p) => p.email?.toLowerCase() !== memberEmail.toLowerCase());
    await supabase.from("deals").update({ participants: updatedList }).eq("id", selectedDeal.id);
    await logAdminAudit(selectedDeal, "REMOVE_MEMBER", `Removed member ${memberName} (${memberEmail}).`);

    const updated = { ...selectedDeal, participants: updatedList };
    setSelectedDeal(updated);
    setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    setSavingMember(false);
    openDealInspector(updated);
  };
  const downloadAdminReadOnlyBackup = async () => {
    if (!selectedDeal) return;
    const stamp = formatDateTime(new Date().toISOString());
    const terms = computeTermsStatus(dealMessages);
    const visibleMsgs = dealMessages.filter((m) => {
      const c = String(m.content || "");
      return !c.startsWith("[PIN_MSG]") && !c.startsWith("[UNPIN_MSG]") && !c.startsWith("[TC_ACCEPT]");
    });

    const lines = [
      "====================================================================",
      "URJITAM DEAL SHIELD — ADMIN MASTER READ-ONLY AUDIT TRANSCRIPT",
      "Generated On: " + stamp + " (Non-Editable Certified Record)",
      "Generated By: " + adminName + " (" + adminEmail + ")",
      "====================================================================",
      "Project Name: " + (selectedDeal.title || selectedDeal.id),
      "Room Reference: " + selectedDeal.id,
      "Created On: " + formatDateTime(selectedDeal.created_at),
      "Status: " + String(selectedDeal.status || "active").toUpperCase(),
      "Party A: " + selectedDeal.customer_name + " <" + selectedDeal.customer_email + ">",
      "Party B: " + selectedDeal.party_b_name + " <" + selectedDeal.party_b_email + ">",
      "Terms & Conditions Status: " + terms.label,
      "--------------------------------------------------------------------",
      ""
    ];

    visibleMsgs.forEach((m) => {
      const { replyTo, body } = parseMessagePayload(m.content);
      lines.push("[" + formatDateTime(m.created_at) + "] " + (m.sender_name || "Participant") + " (" + m.sender_role + " | " + (m.sender_email || "System") + "):");
      if (replyTo) lines.push("   -> Replying to " + replyTo.sender + ": " + replyTo.snippet);
      lines.push("   " + body);
      if (m.file_name) lines.push("   [Attachment: " + m.file_name + "]");
      lines.push("");
    });

    lines.push("====================================================================");
    lines.push("END OF ADMIN MASTER RECORD • " + stamp);

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const safeTitle = (selectedDeal.title || selectedDeal.id).replace(/[^a-zA-Z0-9_-]/g, "_");
    a.download = "AdminBackup_" + safeTitle + "_READ_ONLY.txt";
    a.click();

    await logAdminAudit(selectedDeal, "DOWNLOAD_BACKUP", "Downloaded Admin Master Read-Only backup on " + stamp + ".");
  };

  const filteredDeals = useMemo(() => {
    return deals.filter((d) => {
      const matchesStatus = statusFilter === "all" || String(d.status || "active").toLowerCase() === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return matchesStatus;
      return (
        String(d.title || "").toLowerCase().includes(q) ||
        String(d.id || "").toLowerCase().includes(q) ||
        String(d.customer_name || "").toLowerCase().includes(q) ||
        String(d.customer_email || "").toLowerCase().includes(q) ||
        String(d.party_b_name || "").toLowerCase().includes(q) ||
        String(d.party_b_email || "").toLowerCase().includes(q)
      );
    });
  }, [deals, searchQuery, statusFilter]);

  const selectedTermsStatus = useMemo(() => computeTermsStatus(dealMessages), [dealMessages]);
  const isLight = theme === "light";

  const ADMIN_STYLES = [
    "* { box-sizing: border-box; margin: 0; padding: 0; }",
    "body { background: " + (isLight ? "#f4f6f9" : "#0b1120") + "; color: " + (isLight ? "#1e293b" : "#e2e8f0") + "; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }",
    ".adm-header { background: " + (isLight ? "linear-gradient(135deg, #1e3a8a 0%, #2563eb 78%, #0284c7 100%)" : "linear-gradient(135deg, #111c38 0%, #1e3a8a 78%, #0369a1 100%)") + "; color: #fff; padding: 14px 22px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; box-shadow: 0 6px 20px rgba(2, 6, 23, 0.28); }",
    ".adm-card { background: " + (isLight ? "#ffffff" : "#131c31") + "; border: 1px solid " + (isLight ? "#cbd5e1" : "#263659") + "; border-radius: 16px; padding: 20px; box-shadow: " + (isLight ? "0 10px 26px rgba(15, 23, 42, 0.06)" : "0 14px 36px rgba(2, 6, 23, 0.45)") + "; }",
    ".adm-input { width: 100%; background: " + (isLight ? "#f8fafc" : "#0b1120") + "; border: 1.5px solid " + (isLight ? "#cbd5e1" : "#334770") + "; color: " + (isLight ? "#0f172a" : "#f1f5f9") + "; padding: 10px 13px; border-radius: 10px; font-size: 13.5px; outline: none; }",
    ".adm-input:focus { border-color: #3b82f6; }",
    ".adm-btn { background: " + (isLight ? "#f1f5f9" : "#1b2847") + "; border: 1px solid " + (isLight ? "#cbd5e1" : "#334770") + "; color: " + (isLight ? "#1e293b" : "#e2e8f0") + "; padding: 8px 13px; border-radius: 9px; font-size: 12px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; text-decoration: none; white-space: nowrap; }",
    ".adm-btn:hover { background: #2563eb; border-color: #3b82f6; color: #ffffff; }",
    ".adm-btn-primary { background: #2563eb; border-color: #3b82f6; color: #ffffff; }",
    ".adm-party-green { display: inline-flex; align-items: center; gap: 4px; background: rgba(16,185,129,0.16); border: 1px solid #10b981; color: " + (isLight ? "#047857" : "#34d399") + "; font-size: 10.5px; font-weight: 800; padding: 2px 8px; border-radius: 999px; }",
    ".adm-member-pill { display: inline-flex; align-items: center; background: " + (isLight ? "#e2e8f0" : "#1e2d4f") + "; color: " + (isLight ? "#475569" : "#94a3b8") + "; font-size: 10.5px; font-weight: 700; padding: 2px 8px; border-radius: 999px; }"
  ].join("\n");

  if (checkingAuth) {
    return (
      <div style={{ minHeight: "100vh", background: isLight ? "#f4f6f9" : "#0b1120", color: isLight ? "#1e3a8a" : "#93c5fd", display: "flex", alignItems: "center", justifyContent: "center" }}>
        Verifying Urjitam Admin Credentials...
      </div>
    );
  }

  if (!adminEmail) {
    return (
      <>
        <style>{ADMIN_STYLES}</style>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div className="adm-card" style={{ width: "100%", maxWidth: 430 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <span style={{ fontSize: 11.5, fontWeight: 800, color: "#2563eb", letterSpacing: "0.05em" }}>🛡️ URJITAM DEAL SHIELD</span>
              <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="adm-btn">
                {isLight ? "🌙 Dark" : "☀️ Light"}
              </button>
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 6 }}>Admin Command Center</h2>
            <p style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8", marginBottom: 16 }}>
              Enter your authorized Urjitam Group Admin email ID to inspect and manage all Deal Rooms.
            </p>
            {loginError && (
              <div style={{ background: "rgba(239,68,68,0.14)", border: "1px solid #ef4444", color: isLight ? "#b91c1c" : "#fca5a5", padding: "10px 12px", borderRadius: 10, fontSize: 12.5, marginBottom: 14 }}>
                {loginError}
              </div>
            )}
            <form onSubmit={handleAdminLogin} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <input
                type="email"
                required
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                placeholder="Enter authorized admin email..."
                className="adm-input"
              />
              <button type="submit" className="adm-btn adm-btn-primary" style={{ justifyContent: "center", padding: 12, fontSize: 14 }}>
                Enter Admin Console →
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
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", color: "#bae6fd" }}>
                🛡️ URJITAM DEAL SHIELD
              </span>
              <span style={{ background: "#f59e0b", border: "1.5px solid #fef08a", color: "#0f172a", fontSize: 10.5, fontWeight: 900, padding: "2px 10px", borderRadius: 999 }}>
                ADMIN COMMAND CENTER
              </span>
            </div>
            <h1 style={{ fontSize: 19, fontWeight: 800, marginTop: 3 }}>
              Signed in as {adminName} ({adminEmail})
            </h1>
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

        <div style={{ maxWidth: 1280, margin: "22px auto", padding: "0 18px", display: "grid", gridTemplateColumns: "minmax(310px, 390px) 1fr", gap: 18 }}>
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
              placeholder="Search project name, code, party, or email..."
              className="adm-input"
            />

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {["all", "active", "closed", "archived"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={"adm-btn " + (statusFilter === st ? "adm-btn-primary" : "")}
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
                      border: "1.5px solid " + (isSelected ? "#3b82f6" : (isLight ? "#cbd5e1" : "#243456"))
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginBottom: 4 }}>
                      <strong style={{ fontSize: 14 }}>{d.title || "Room " + d.id}</strong>
                      <span style={{ fontSize: 10, fontWeight: 800, padding: "2px 7px", borderRadius: 999, background: d.status === "active" ? "rgba(16,185,129,0.2)" : "rgba(239,68,68,0.2)", color: d.status === "active" ? "#10b981" : "#ef4444" }}>
                        {String(d.status || "active").toUpperCase()}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, display: "flex", flexWrap: "wrap", gap: 5, marginTop: 4 }}>
                      <span className="adm-party-green">Party A: {d.customer_name}</span>
                      <span className="adm-party-green">Party B: {d.party_b_name}</span>
                    </div>
                    <div style={{ fontSize: 11, color: "#64748b", marginTop: 5 }}>
                      Code: <strong>{d.id}</strong> • Created: {formatDateTime(d.created_at)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <div className="adm-card" style={{ minHeight: 520, display: "flex", flexDirection: "column", gap: 14 }}>
            {!selectedDeal ? (
              <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 30 }}>
                <h3 style={{ fontSize: 17, fontWeight: 800, marginBottom: 6 }}>Select a Deal Room to Inspect</h3>
                <p style={{ fontSize: 13, color: "#94a3b8", maxWidth: 380 }}>
                  Choose any Deal Room on the left to inspect all messages, view attachments, manage participants, or download a Read-Only audit transcript.
                </p>
              </div>
            ) : (
              <>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, borderBottom: "1px solid " + (isLight ? "#e2e8f0" : "#243456"), paddingBottom: 12 }}>
                  <div>
                    <h2 style={{ fontSize: 19, fontWeight: 800 }}>{selectedDeal.title || "Room " + selectedDeal.id}</h2>
                    <div style={{ fontSize: 12, color: "#64748b" }}>
                      Code: <strong>{selectedDeal.id}</strong> • Created: <strong>{formatDateTime(selectedDeal.created_at)}</strong>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <a href={"/?room=" + selectedDeal.id} className="adm-btn adm-btn-primary">
                      Enter Room Live →
                    </a>
                    <button type="button" onClick={() => setBackupModalOpen(true)} className="adm-btn">
                      🔒 Backup
                    </button>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {[
                    { id: "overview", label: "📋 Overview & Controls" },
                    { id: "messages", label: "💬 Full Transcript (" + dealMessages.length + ")" },
                    { id: "members", label: "👥 Members (" + (2 + (Array.isArray(selectedDeal.participants) ? selectedDeal.participants.length : 0)) + ")" },
                    { id: "audit", label: "🛡️ Admin Audit Logs (" + auditLogs.length + ")" }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={"adm-btn " + (activeTab === tab.id ? "adm-btn-primary" : "")}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {activeTab === "overview" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                      <div style={{ padding: 13, borderRadius: 11, background: isLight ? "#ecfdf5" : "rgba(16,185,129,0.1)", border: "1.5px solid #10b981" }}>
                        <div style={{ fontSize: 11, fontWeight: 800, color: "#10b981" }}>PARTY A (MAIN)</div>
                        <div style={{ fontSize: 15, fontWeight: 800, marginTop: 2 }}>{selectedDeal.customer_name}</div>
                        <div style={{ fontSize: 12, opacity: 0.85 }}>{selectedDeal.customer_email}</div>
                        <div style={{ fontSize: 11.5, marginTop: 6, color: selectedTermsStatus.partyAAccepted ? "#10b981" : "#f59e0b", fontWeight: 700 }}>
                          {selectedTermsStatus.partyAAccepted ? "✓ T&C Accepted (" + selectedTermsStatus.partyATime + ")" : "⏳ T&C Pending"}
                        </div>
                      </div>

                      <div style={{ padding: 13, borderRadius: 11, background: isLight ? "#ecfdf5" : "rgba(16,185,129,0.1)", border: "1.5px solid #10b981" }}>
                        <div style={{ fontSize: 11, fontWeight: 800, color: "#10b981" }}>PARTY B (MAIN)</div>
                        <div style={{ fontSize: 15, fontWeight: 800, marginTop: 2 }}>{selectedDeal.party_b_name}</div>
                        <div style={{ fontSize: 12, opacity: 0.85 }}>{selectedDeal.party_b_email}</div>
                        <div style={{ fontSize: 11.5, marginTop: 6, color: selectedTermsStatus.partyBAccepted ? "#10b981" : "#f59e0b", fontWeight: 700 }}>
                          {selectedTermsStatus.partyBAccepted ? "✓ T&C Accepted (" + selectedTermsStatus.partyBTime + ")" : "⏳ T&C Pending"}
                        </div>
                      </div>
                    </div>

                    <div style={{ padding: 14, borderRadius: 11, background: isLight ? "#f8fafc" : "#0c1324", border: "1px solid " + (isLight ? "#cbd5e1" : "#243456") }}>
                      <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 10 }}>🛡️ Room Status &amp; Governance Controls</div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {selectedDeal.status !== "active" && (
                          <button type="button" onClick={() => setConfirmModal({ type: "status", nextStatus: "active", label: "Activate Deal Room" })} className="adm-btn adm-btn-primary">
                            ✓ Set Active
                          </button>
                        )}
                        {selectedDeal.status !== "closed" && (
                          <button type="button" onClick={() => setConfirmModal({ type: "status", nextStatus: "closed", label: "Close Deal Room (Read-Only)" })} className="adm-btn">
                            🔒 Close Room
                          </button>
                        )}
                        {selectedDeal.status !== "archived" && (
                          <button type="button" onClick={() => setConfirmModal({ type: "status", nextStatus: "archived", label: "Archive Deal Room" })} className="adm-btn">
                            📦 Archive Room
                          </button>
                        )}
                        <button type="button" onClick={() => setConfirmModal({ type: "reset_tc", label: "Reset T&C Acceptance" })} className="adm-btn">
                          🔄 Reset T&amp;C
                        </button>
                        <button type="button" onClick={() => setConfirmModal({ type: "delete", label: "Permanently Delete Deal Room" })} className="adm-btn" style={{ color: "#ef4444", borderColor: "rgba(239,68,68,0.45)" }}>
                          🗑️ Delete Room
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === "messages" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div style={{ maxHeight: 380, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8, padding: 10, borderRadius: 11, background: isLight ? "#f8fafc" : "#0b1120", border: "1px solid " + (isLight ? "#cbd5e1" : "#243456") }}>
                      {loadingMsgs ? (
                        <div style={{ textAlign: "center", padding: 20 }}>Loading transcript...</div>
                      ) : dealMessages.length === 0 ? (
                        <div style={{ textAlign: "center", padding: 20, color: "#94a3b8" }}>No messages recorded yet.</div>
                      ) : (
                        dealMessages.map((m) => {
                          const { body } = parseMessagePayload(m.content);
                          return (
                            <div
                              key={m.id}
                              style={{
                                padding: "9px 12px",
                                borderRadius: 9,
                                fontSize: 12.5,
                                background: isLight ? "#ffffff" : "#131c31",
                                border: "1px solid " + (isLight ? "#cbd5e1" : "#263659")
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
                      <div style={{ padding: 11, borderRadius: 10, background: isLight ? "#ecfdf5" : "rgba(16,185,129,0.1)", border: "1.5px solid #10b981" }}>
                        <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                          {selectedDeal.customer_name} <span className="adm-party-green">★ Party A (Main)</span>
                        </div>
                        <div style={{ fontSize: 12, color: "#64748b" }}>{selectedDeal.customer_email}</div>
                      </div>

                      <div style={{ padding: 11, borderRadius: 10, background: isLight ? "#ecfdf5" : "rgba(16,185,129,0.1)", border: "1.5px solid #10b981" }}>
                        <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                          {selectedDeal.party_b_name} <span className="adm-party-green">★ Party B (Main)</span>
                        </div>
                        <div style={{ fontSize: 12, color: "#64748b" }}>{selectedDeal.party_b_email}</div>
                      </div>

                      {(Array.isArray(selectedDeal.participants) ? selectedDeal.participants : []).map((p, idx) => (
                        <div
                          key={(p.email || "member") + "-" + idx}
                          style={{
                            padding: 11,
                            borderRadius: 10,
                            background: isLight ? "#f8fafc" : "#0c1324",
                            border: "1px solid " + (isLight ? "#cbd5e1" : "#243456"),
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center"
                          }}
                        >
                          <div>
                            <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                              {p.name} <span className="adm-member-pill">Member</span>
                            </div>
                            <div style={{ fontSize: 12, color: "#64748b" }}>
                              {p.email} • Added by {p.addedBy || "Admin"}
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

                    <form onSubmit={handleAdminAddMember} style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 8, paddingTop: 10, borderTop: "1px solid " + (isLight ? "#e2e8f0" : "#243456") }}>
                      <input type="text" required value={newMemberName} onChange={(e) => setNewMemberName(e.target.value)} placeholder="Member Full Name *" className="adm-input" />
                      <input type="email" required value={newMemberEmail} onChange={(e) => setNewMemberEmail(e.target.value)} placeholder="Member Email *" className="adm-input" />
                      <button disabled={savingMember} type="submit" className="adm-btn adm-btn-primary">
                        {savingMember ? "Adding..." : "+ Add Member"}
                      </button>
                    </form>
                  </div>
                )}

                {activeTab === "audit" && (
                  <div style={{ maxHeight: 380, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
                    {auditLogs.length === 0 ? (
                      <div style={{ textAlign: "center", padding: 20, color: "#94a3b8", fontSize: 13 }}>No admin audit logs recorded for this room yet.</div>
                    ) : (
                      auditLogs.map((log, i) => (
                        <div key={log.id || i} style={{ padding: 10, borderRadius: 9, background: isLight ? "#f8fafc" : "#0c1324", border: "1px solid " + (isLight ? "#cbd5e1" : "#243456"), fontSize: 12.5 }}>
                          <div style={{ fontWeight: 700 }}>
                            [{log.action_type}] {log.admin_name} ({log.admin_email}) • {formatDateTime(log.created_at)}
                          </div>
                          <div style={{ marginTop: 3, opacity: 0.9 }}>{log.details}</div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {confirmModal && (
          <div onClick={() => setConfirmModal(null)} style={{ position: "fixed", inset: 0, background: "rgba(2,6,23,0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}>
            <div onClick={(e) => e.stopPropagation()} className="adm-card" style={{ width: "100%", maxWidth: 410 }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 8 }}>{confirmModal.label}</h3>
              <p style={{ fontSize: 13, color: isLight ? "#475569" : "#cbd5e1", lineHeight: 1.5, marginBottom: 16 }}>
                Are you sure you want to apply this action to <strong>{selectedDeal?.title}</strong>?
              </p>
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setConfirmModal(null)} className="adm-btn">Cancel</button>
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
          <div onClick={() => setBackupModalOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(2,6,23,0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}>
            <div onClick={(e) => e.stopPropagation()} className="adm-card" style={{ width: "100%", maxWidth: 420 }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 8 }}>🔒 Backup</h3>
              <p style={{ fontSize: 13, color: isLight ? "#475569" : "#cbd5e1", lineHeight: 1.55, marginBottom: 18 }}>
                Your backup will be downloaded as a locked <strong>Read-Only file</strong> stamped with the current date and time so it cannot be edited.
              </p>
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setBackupModalOpen(false)} className="adm-btn">Cancel</button>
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
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {TERMS_CLAUSES.map((c) => (
                <div key={c.title} style={{ paddingBottom: 14, borderBottom: "1px solid " + (isLight ? "#e2e8f0" : "#1e2d4f") }}>
                  <h3 style={{ fontSize: 15, fontWeight: 800, color: isLight ? "#1e3a8a" : "#93c5fd", marginBottom: 5 }}>
                    {c.title}
                  </h3>
                  <p style={{ fontSize: 13.5, color: isLight ? "#334155" : "#cbd5e1" }}>
                    {c.body}
                  </p>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 22, paddingTop: 14, fontSize: 12, color: isLight ? "#64748b" : "#94a3b8", textAlign: "center" }}>
              © {new Date().getFullYear()} Urjitam Group • Urjitam Deal Shield (UDS). All Rights Reserved.
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
