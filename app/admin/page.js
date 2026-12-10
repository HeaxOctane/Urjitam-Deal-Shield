"use client";

export const dynamic = "force-dynamic";

import React, { useState, useEffect, useMemo } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key"
);

const PRIMARY_ADMIN_EMAILS = [
  "ceo@urjitam.com",
  "info@urjitam.com",
  "support@urjitam.com",
  "admin@urjitam.com"
];

function formatDateTime(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    });
  } catch {
    return String(iso);
  }
}

function parseTicketMessage(body) {
  const lines = String(body || "").split("\n");
  let company = "Not Specified";
  let raisedBy = "Participant";
  let role = "Member";
  const queryLines = [];
  let inDetails = false;

  for (const line of lines) {
    if (line.startsWith("[SUPPORT TICKET]")) continue;
    if (line.startsWith("Company:")) company = line.replace("Company:", "").trim();
    else if (line.startsWith("Raised By:")) raisedBy = line.replace("Raised By:", "").trim();
    else if (line.startsWith("Role:")) role = line.replace("Role:", "").trim();
    else if (line.startsWith("Details:")) {
      inDetails = true;
      queryLines.push(line.replace("Details:", "").trim());
    } else if (inDetails) {
      queryLines.push(line);
    }
  }

  return {
    company,
    raisedBy,
    role,
    query: queryLines.join("\n").trim() || body
  };
}
export default function AdminCommandCenter() {
  const [themeMode, setThemeMode] = useState("light");
  const isLight = themeMode === "light";

  const [adminEmail, setAdminEmail] = useState("");
  const [adminName, setAdminName] = useState("Urjitam Admin");
  const [emailInput, setEmailInput] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);

  const [deals, setDeals] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [adminsList, setAdminsList] = useState([]);
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [savingAdmin, setSavingAdmin] = useState(false);

  const [loadingData, setLoadingData] = useState(false);
  const [activeTab, setActiveTab] = useState("deals");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [updatingDealId, setUpdatingDealId] = useState("");

  const toggleThemeMode = (nextMode) => {
    setThemeMode(nextMode);
    localStorage.setItem("uds_theme_mode", nextMode);
  };

  const checkAdminAccess = async (emailToVerify) => {
    const clean = String(emailToVerify || "").trim().toLowerCase();
    if (!clean) return null;
    if (PRIMARY_ADMIN_EMAILS.includes(clean) || clean.endsWith("@urjitam.com")) {
      return { email: clean, name: "Urjitam Admin" };
    }
    const { data } = await supabase
      .from("admins")
      .select("email, name")
      .eq("email", clean)
      .maybeSingle();
    return data || null;
  };

  useEffect(() => {
    const savedTheme = localStorage.getItem("uds_theme_mode");
    if (savedTheme === "dark" || savedTheme === "light") {
      setThemeMode(savedTheme);
    }

    const init = async () => {
      const saved = localStorage.getItem("uds_verified_email");
      if (saved) {
        const valid = await checkAdminAccess(saved);
        if (valid) {
          setAdminEmail(valid.email);
          setAdminName(valid.name || "Urjitam Admin");
          loadAllCommandData();
        }
      }
      setAuthLoading(false);
    };
    init();
  }, []);

  const loadAllCommandData = async () => {
    setLoadingData(true);
    const [{ data: dealsData }, { data: ticketMsgs }, { data: dbAdmins }] = await Promise.all([
      supabase.from("deals").select("*").order("created_at", { ascending: false }),
      supabase.from("messages").select("*").ilike("content", "%[SUPPORT TICKET]%").order("created_at", { ascending: false }),
      supabase.from("admins").select("*").order("created_at", { ascending: true })
    ]);

    const allDeals = dealsData || [];
    setDeals(allDeals);
    setAdminsList(dbAdmins || []);

    const dealMap = {};
    allDeals.forEach((d) => { dealMap[d.id] = d.title || d.id; });

    setTickets(
      (ticketMsgs || []).map((m) => ({
        ...m,
        dealTitle: dealMap[m.deal_id] || m.deal_id,
        parsed: parseTicketMessage(m.content)
      }))
    );
    setLoadingData(false);
  };

  const handleAdminUnlock = async (e) => {
    e.preventDefault();
    setVerifying(true);
    setAuthError("");
    const valid = await checkAdminAccess(emailInput);
    if (!valid) {
      setAuthError("Access Denied: Only authorized Urjitam Group Admin emails may unlock the Command Center.");
      setVerifying(false);
      return;
    }
    localStorage.setItem("uds_verified_email", valid.email);
    setAdminEmail(valid.email);
    setAdminName(valid.name || "Urjitam Admin");
    setVerifying(false);
    loadAllCommandData();
  };

  const handleAddAdmin = async (e) => {
    e.preventDefault();
    const clean = newAdminEmail.trim().toLowerCase();
    if (!clean) return;
    setSavingAdmin(true);
    const { error } = await supabase.from("admins").insert({
      email: clean,
      name: newAdminName.trim() || "Urjitam Admin",
      added_by: adminEmail
    });
    if (error) {
      alert(error.message || "Could not add admin.");
    } else {
      setNewAdminName("");
      setNewAdminEmail("");
      loadAllCommandData();
    }
    setSavingAdmin(false);
  };

  const handleRemoveAdmin = async (targetEmail) => {
    if (PRIMARY_ADMIN_EMAILS.includes(targetEmail.toLowerCase())) {
      alert("Primary owner emails cannot be removed from the UI.");
      return;
    }
    if (!window.confirm(`Remove admin access for ${targetEmail}?`)) return;
    await supabase.from("admins").delete().eq("email", targetEmail);
    loadAllCommandData();
  };

  const handleAdminSignOut = () => {
    localStorage.removeItem("uds_verified_email");
    setAdminEmail("");
    setEmailInput("");
  };

  const handleToggleDealStatus = async (deal) => {
    if (updatingDealId) return;
    const nextStatus = deal.status === "active" ? "locked" : "active";
    setUpdatingDealId(deal.id);
    const { error } = await supabase.from("deals").update({ status: nextStatus }).eq("id", deal.id);
    if (!error) {
      await supabase.from("messages").insert({
        deal_id: deal.id,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield",
        sender_email: adminEmail,
        content: nextStatus === "locked"
          ? "🔒 This Deal Room has been locked into Read-Only mode by Urjitam Deal Shield Admin."
          : "🔓 This Deal Room has been unlocked and restored to Active mode by Urjitam Deal Shield Admin."
      });
      setDeals((prev) => prev.map((d) => (d.id === deal.id ? { ...d, status: nextStatus } : d)));
    }
    setUpdatingDealId("");
  };

  const handleAdminForceTerms = async (deal, targetRole) => {
    if (updatingDealId) return;
    setUpdatingDealId(deal.id);
    const acceptedAt = new Date().toISOString();
    const updateFields = targetRole === "Party A" ? { party_a_tc_accepted: true } : { party_b_tc_accepted: true };
    const willUnlockBoth = (targetRole === "Party A" && deal.party_b_tc_accepted) || (targetRole === "Party B" && deal.party_a_tc_accepted);

    const { error } = await supabase.from("deals").update(updateFields).eq("id", deal.id);
    if (!error) {
      const partyDisplay = targetRole === "Party A" ? (deal.customer_name || "Party A") : (deal.party_b_name || "Party B");
      await supabase.from("messages").insert([
        {
          deal_id: deal.id,
          sender_role: "System",
          sender_name: "Urjitam Deal Shield",
          sender_email: adminEmail,
          content: `[TC_ACCEPT]${JSON.stringify({ role: targetRole, name: `${adminName} (Admin)`, acceptedAt })}`
        },
        {
          deal_id: deal.id,
          sender_role: "System",
          sender_name: "Urjitam Deal Shield",
          sender_email: adminEmail,
          content: willUnlockBoth
            ? `[TC_NOTIFY]✓ Terms & Conditions accepted for ${targetRole} (${partyDisplay}) on ${formatDateTime(acceptedAt)}. Both parties have now accepted — Chatting is now UNLOCKED!`
            : `[TC_NOTIFY]✓ Terms & Conditions accepted for ${targetRole} (${partyDisplay}) on ${formatDateTime(acceptedAt)}. Awaiting acceptance from ${targetRole === "Party A" ? "Party B" : "Party A"}.`
        }
      ]);
      setDeals((prev) => prev.map((d) => (d.id === deal.id ? { ...d, ...updateFields } : d)));
    }
    setUpdatingDealId("");
  };

  const filteredDeals = useMemo(() => {
    return deals.filter((d) => {
      if (statusFilter !== "all" && d.status !== statusFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        String(d.title || "").toLowerCase().includes(q) ||
        String(d.customer_name || "").toLowerCase().includes(q) ||
        String(d.customer_email || "").toLowerCase().includes(q) ||
        String(d.party_b_name || "").toLowerCase().includes(q) ||
        String(d.party_b_email || "").toLowerCase().includes(q) ||
        String(d.id || "").toLowerCase().includes(q)
      );
    });
  }, [deals, statusFilter, searchQuery]);
  const ADMIN_STYLES = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: ${isLight ? "#f4f6fb" : "#071024"};
      color: ${isLight ? "#0f172a" : "#e2e8f0"};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .adm-input {
      width: 100%;
      background: ${isLight ? "#f8faff" : "#0b1530"};
      border: 1.5px solid ${isLight ? "#cbd8f5" : "#243b73"};
      color: ${isLight ? "#0f172a" : "#f8fafc"};
      padding: 11px 14px;
      border-radius: 10px;
      font-size: 14px;
      outline: none;
    }
    .adm-input:focus { border-color: #2b83ea; }
    .adm-btn {
      background: ${isLight ? "#eef4ff" : "#13234d"};
      border: 1px solid ${isLight ? "#cbd8f5" : "#243b73"};
      color: ${isLight ? "#0b193d" : "#e2e8f0"};
      padding: 8px 13px;
      border-radius: 9px;
      font-size: 12.5px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      text-decoration: none;
      white-space: nowrap;
    }
    .adm-btn:hover { background: #2b83ea; border-color: #2b83ea; color: #ffffff; }
    .adm-btn-primary {
      background: linear-gradient(135deg, #1d4ed8 0%, #2b83ea 100%);
      border-color: #2b83ea;
      color: #ffffff;
    }
    .adm-btn-green {
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      border-color: #10b981;
      color: #ffffff;
    }
    .adm-btn-danger {
      background: ${isLight ? "#fef2f2" : "rgba(239, 68, 68, 0.16)"};
      border-color: ${isLight ? "#fecaca" : "#ef4444"};
      color: ${isLight ? "#dc2626" : "#fca5a5"};
    }
    .adm-btn-danger:hover { background: #dc2626; border-color: #dc2626; color: #ffffff; }
    .adm-card {
      background: ${isLight ? "#ffffff" : "#0f1c3d"};
      border: 1px solid ${isLight ? "#cbd8f5" : "#22376e"};
      border-radius: 16px;
      padding: 20px;
      box-shadow: 0 8px 24px rgba(2, 12, 36, 0.12);
    }
  `;

  if (authLoading) {
    return (
      <div style={{ minHeight: "100vh", background: isLight ? "#f4f6fb" : "#071024", color: isLight ? "#0b193d" : "#93c5fd", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
        <div style={{ fontSize: 44, lineHeight: 1 }}>🛡️</div>
        <div style={{ fontSize: 14, fontWeight: 700 }}>Loading Urjitam Deal Shield...</div>
      </div>
    );
  }

  if (!adminEmail) {
    return (
      <>
        <style>{ADMIN_STYLES}</style>
        <div
          onContextMenu={(e) => e.preventDefault()}
          style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 460,
              background: isLight ? "#ffffff" : "#0f1c3d",
              borderRadius: 16,
              overflow: "hidden",
              border: `1px solid ${isLight ? "#cbd8f5" : "#22376e"}`,
              boxShadow: "0 18px 45px rgba(2, 12, 36, 0.25)"
            }}
          >
            <div
              style={{
                background: "linear-gradient(135deg, #0b193d 0%, #1d4ed8 60%, #2b83ea 100%)",
                color: "#ffffff",
                padding: "24px 26px"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, gap: 8 }}>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    background: "rgba(255, 255, 255, 0.16)",
                    border: "1px solid rgba(255, 255, 255, 0.28)",
                    padding: "4px 12px",
                    borderRadius: 999,
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: "0.05em"
                  }}
                >
                  🛡️ URJITAM DEAL SHIELD
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => toggleThemeMode(isLight ? "dark" : "light")}
                    style={{
                      background: "rgba(255,255,255,0.16)",
                      border: "1px solid rgba(255,255,255,0.3)",
                      color: "#ffffff",
                      padding: "4px 10px",
                      borderRadius: 999,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer"
                    }}
                  >
                    {isLight ? "🌙 Dark" : "☀️ Light"}
                  </button>
                  <span
                    style={{
                      background: "#f59e0b",
                      color: "#0b193d",
                      fontSize: 10.5,
                      fontWeight: 900,
                      padding: "4px 10px",
                      borderRadius: 999
                    }}
                  >
                    ADMIN CONSOLE
                  </span>
                </div>
              </div>
              <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>
                Admin Command Center
              </h1>
              <p style={{ fontSize: 12.5, color: "#dbeafe", marginTop: 6, lineHeight: 1.5 }}>
                Enter an authorized Urjitam Group Admin email address to access the Command Center.
              </p>
            </div>

            <div style={{ padding: "22px 26px" }}>
              {authError && (
                <div style={{ background: "rgba(239, 68, 68, 0.14)", border: "1px solid #ef4444", color: isLight ? "#b91c1c" : "#fca5a5", padding: "10px 12px", borderRadius: 10, fontSize: 12.5, marginBottom: 14 }}>
                  {authError}
                </div>
              )}
              <form onSubmit={handleAdminUnlock} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="admin@urjitam.com"
                  className="adm-input"
                />
                <button disabled={verifying} type="submit" className="adm-btn adm-btn-primary" style={{ justifyContent: "center", padding: 12, fontSize: 14 }}>
                  {verifying ? "Verifying Access..." : "Unlock Admin Console →"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </>
    );
  }
  const activeCount = deals.filter((d) => d.status === "active").length;
  const lockedCount = deals.filter((d) => d.status !== "active").length;

  return (
    <>
      <style>{ADMIN_STYLES}</style>
      <div onContextMenu={(e) => e.preventDefault()} style={{ minHeight: "100vh", paddingBottom: 48 }}>
        <div
          style={{
            background: "linear-gradient(135deg, #0b193d 0%, #1d4ed8 60%, #2b83ea 100%)",
            color: "#ffffff",
            padding: "20px 24px",
            boxShadow: "0 8px 24px rgba(11, 25, 61, 0.22)"
          }}
        >
          <div style={{ maxWidth: 1120, margin: "0 auto", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 14 }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    background: "rgba(255, 255, 255, 0.16)",
                    border: "1px solid rgba(255, 255, 255, 0.28)",
                    padding: "3px 11px",
                    borderRadius: 999,
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: "0.05em"
                  }}
                >
                  🛡️ URJITAM DEAL SHIELD
                </span>
                <span style={{ background: "#f59e0b", color: "#0b193d", fontSize: 10.5, fontWeight: 900, padding: "3px 10px", borderRadius: 999 }}>
                  ADMIN COMMAND CENTER
                </span>
              </div>
              <h1 style={{ fontSize: 22, fontWeight: 800 }}>
                Deal Rooms &amp; Support Governance
              </h1>
              <div style={{ fontSize: 12.5, color: "#dbeafe", marginTop: 3 }}>
                Signed in as <strong>{adminName}</strong> ({adminEmail})
              </div>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => toggleThemeMode(isLight ? "dark" : "light")}
                className="adm-btn"
                style={{ background: "rgba(255,255,255,0.16)", borderColor: "rgba(255,255,255,0.3)", color: "#ffffff" }}
              >
                {isLight ? "🌙 Dark Mode" : "☀️ Light Mode"}
              </button>
              <button type="button" onClick={loadAllCommandData} className="adm-btn" style={{ background: "rgba(255,255,255,0.16)", borderColor: "rgba(255,255,255,0.3)", color: "#ffffff" }}>
                🔄 Refresh
              </button>
              <a href="/" className="adm-btn" style={{ background: "rgba(255,255,255,0.16)", borderColor: "rgba(255,255,255,0.3)", color: "#ffffff" }}>
                ← Deal Workspace
              </a>
              <button type="button" onClick={handleAdminSignOut} className="adm-btn" style={{ background: "rgba(239,68,68,0.24)", borderColor: "rgba(252,165,165,0.5)", color: "#ffffff" }}>
                Sign Out
              </button>
            </div>
          </div>
        </div>

        <div style={{ maxWidth: 1120, margin: "24px auto", padding: "0 16px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14, marginBottom: 20 }}>
            <div className="adm-card">
              <div style={{ fontSize: 12, color: isLight ? "#64748b" : "#94a3b8", fontWeight: 700 }}>TOTAL DEAL ROOMS</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: isLight ? "#0b193d" : "#f8fafc", marginTop: 4 }}>{deals.length}</div>
            </div>
            <div className="adm-card">
              <div style={{ fontSize: 12, color: isLight ? "#64748b" : "#94a3b8", fontWeight: 700 }}>ACTIVE ROOMS</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#10b981", marginTop: 4 }}>{activeCount}</div>
            </div>
            <div className="adm-card">
              <div style={{ fontSize: 12, color: isLight ? "#64748b" : "#94a3b8", fontWeight: 700 }}>LOCKED / READ-ONLY</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#ef4444", marginTop: 4 }}>{lockedCount}</div>
            </div>
            <div className="adm-card">
              <div style={{ fontSize: 12, color: isLight ? "#64748b" : "#94a3b8", fontWeight: 700 }}>SUPPORT TICKETS</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#f59e0b", marginTop: 4 }}>{tickets.length}</div>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => setActiveTab("deals")}
                className={`adm-btn ${activeTab === "deals" ? "adm-btn-primary" : ""}`}
              >
                🛡️ All Deal Rooms ({deals.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("tickets")}
                className={`adm-btn ${activeTab === "tickets" ? "adm-btn-primary" : ""}`}
              >
                🎫 Support Tickets ({tickets.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("admins")}
                className={`adm-btn ${activeTab === "admins" ? "adm-btn-primary" : ""}`}
              >
                👑 Manage Admins ({adminsList.length})
              </button>
            </div>

            {activeTab === "deals" && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", flex: 1, maxWidth: 520, justifyContent: "flex-end" }}>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search project, Party A/B name or email..."
                  className="adm-input"
                  style={{ maxWidth: 320, padding: "8px 12px" }}
                />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="adm-input"
                  style={{ width: "auto", padding: "8px 12px" }}
                >
                  <option value="all">All Status</option>
                  <option value="active">Active Only</option>
                  <option value="locked">Locked Only</option>
                </select>
              </div>
            )}
          </div>
          {loadingData ? (
            <div className="adm-card" style={{ textAlign: "center", padding: 36 }}>
              Loading Deal Rooms, Tickets, and Admin Records...
            </div>
          ) : activeTab === "deals" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {filteredDeals.length === 0 ? (
                <div className="adm-card" style={{ textAlign: "center", padding: 32, color: isLight ? "#64748b" : "#94a3b8" }}>
                  No Deal Rooms match your current filter.
                </div>
              ) : (
                filteredDeals.map((d) => {
                  const extraMembers = Array.isArray(d.participants) ? d.participants : [];
                  const isActive = d.status === "active";
                  return (
                    <div key={d.id} className="adm-card">
                      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <h3 style={{ fontSize: 18, fontWeight: 800, color: isLight ? "#0b193d" : "#f8fafc" }}>
                              {d.title || "Untitled Project"}
                            </h3>
                            <span
                              style={{
                                fontSize: 10.5,
                                fontWeight: 800,
                                padding: "2px 9px",
                                borderRadius: 999,
                                background: isActive ? "#dcfce7" : "#fee2e2",
                                color: isActive ? "#15803d" : "#b91c1c"
                              }}
                            >
                              {String(d.status || "active").toUpperCase()}
                            </span>
                            {d.promo_code && (
                              <span style={{ fontSize: 10.5, fontWeight: 700, padding: "2px 9px", borderRadius: 999, background: isLight ? "#eff6ff" : "#13234d", color: isLight ? "#1d4ed8" : "#93c5fd", border: `1px solid ${isLight ? "#bfdbfe" : "#243b73"}` }}>
                                Promo: {d.promo_code}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 12, color: isLight ? "#64748b" : "#94a3b8", marginTop: 4 }}>
                            <strong>Room ID:</strong> {d.id} • <strong>Created:</strong> {formatDateTime(d.created_at)}
                          </div>
                        </div>

                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <a href={`/?room=${d.id}`} className="adm-btn adm-btn-primary">
                            Enter Room (Admin Mode) →
                          </a>
                          <button
                            disabled={updatingDealId === d.id}
                            type="button"
                            onClick={() => handleToggleDealStatus(d)}
                            className={`adm-btn ${isActive ? "adm-btn-danger" : "adm-btn-green"}`}
                          >
                            {updatingDealId === d.id
                              ? "Updating..."
                              : isActive
                              ? "🔒 Lock Room"
                              : "🔓 Unlock Room"}
                          </button>
                        </div>
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 10, padding: 12, borderRadius: 12, background: isLight ? "#f8faff" : "#0b1530", border: `1px solid ${isLight ? "#e2e8f0" : "#1e3266"}`, marginBottom: 10 }}>
                        <div>
                          <div style={{ fontSize: 11, fontWeight: 800, color: "#2b83ea" }}>PARTY A (MAIN)</div>
                          <div style={{ fontSize: 13.5, fontWeight: 700 }}>{d.customer_name || "Party A"}</div>
                          <div style={{ fontSize: 12, color: isLight ? "#475569" : "#94a3b8" }}>{d.customer_email || "No email"}</div>
                          <div style={{ marginTop: 6 }}>
                            {d.party_a_tc_accepted ? (
                              <span style={{ fontSize: 11.5, fontWeight: 700, color: "#10b981" }}>✅ T&amp;C Accepted</span>
                            ) : (
                              <button
                                disabled={updatingDealId === d.id}
                                type="button"
                                onClick={() => handleAdminForceTerms(d, "Party A")}
                                className="adm-btn adm-btn-green"
                                style={{ padding: "4px 10px", fontSize: 11 }}
                              >
                                ✓ Mark Party A T&amp;C Accepted
                              </button>
                            )}
                          </div>
                        </div>

                        <div>
                          <div style={{ fontSize: 11, fontWeight: 800, color: "#2b83ea" }}>PARTY B (MAIN)</div>
                          <div style={{ fontSize: 13.5, fontWeight: 700 }}>{d.party_b_name || "Party B"}</div>
                          <div style={{ fontSize: 12, color: isLight ? "#475569" : "#94a3b8" }}>{d.party_b_email || "No email"}</div>
                          <div style={{ marginTop: 6 }}>
                            {d.party_b_tc_accepted ? (
                              <span style={{ fontSize: 11.5, fontWeight: 700, color: "#10b981" }}>✅ T&amp;C Accepted</span>
                            ) : (
                              <button
                                disabled={updatingDealId === d.id}
                                type="button"
                                onClick={() => handleAdminForceTerms(d, "Party B")}
                                className="adm-btn adm-btn-green"
                                style={{ padding: "4px 10px", fontSize: 11 }}
                              >
                                ✓ Mark Party B T&amp;C Accepted
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {extraMembers.length > 0 && (
                        <div style={{ fontSize: 12, color: isLight ? "#475569" : "#94a3b8" }}>
                          <strong>Authorized Members ({extraMembers.length}):</strong>{" "}
                          {extraMembers.map((m) => `${m.name} (${m.email})`).join(", ")}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ) : activeTab === "tickets" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {tickets.length === 0 ? (
                <div className="adm-card" style={{ textAlign: "center", padding: 32, color: isLight ? "#64748b" : "#94a3b8" }}>
                  No Support Tickets have been raised across any Deal Room yet.
                </div>
              ) : (
                tickets.map((t) => (
                  <div key={t.id} className="adm-card" style={{ borderLeft: "4px solid #f59e0b" }}>
                    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 8 }}>
                      <div>
                        <span style={{ fontSize: 11, fontWeight: 800, color: "#b45309", background: "#fef3c7", padding: "2px 8px", borderRadius: 999 }}>
                          🎫 SUPPORT TICKET
                        </span>
                        <h3 style={{ fontSize: 16.5, fontWeight: 800, color: isLight ? "#0b193d" : "#f8fafc", marginTop: 6 }}>
                          Deal Room: {t.dealTitle}
                        </h3>
                      </div>
                      <a href={`/?room=${t.deal_id}`} className="adm-btn adm-btn-primary">
                        Open Deal Room →
                      </a>
                    </div>
                    <div style={{ fontSize: 12.5, color: isLight ? "#475569" : "#94a3b8", marginBottom: 8 }}>
                      <strong>Company:</strong> {t.parsed.company} • <strong>Raised By:</strong> {t.parsed.raisedBy} ({t.parsed.role}) • <strong>Sender Email:</strong> {t.sender_email} • <strong>Time:</strong> {formatDateTime(t.created_at)}
                    </div>
                    <div style={{ background: isLight ? "#fffbeb" : "#262016", border: "1px solid #f59e0b", color: isLight ? "#78350f" : "#fde68a", padding: 12, borderRadius: 10, fontSize: 13.5, whiteSpace: "pre-wrap", lineHeight: 1.55 }}>
                      {t.parsed.query}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
              <div className="adm-card">
                <h3 style={{ fontSize: 17, fontWeight: 800, color: isLight ? "#0b193d" : "#f8fafc", marginBottom: 6 }}>
                  ➕ Grant Full Admin Authority
                </h3>
                <p style={{ fontSize: 12.5, color: isLight ? "#64748b" : "#94a3b8", marginBottom: 14, lineHeight: 1.5 }}>
                  Any email added here immediately receives full Admin Command Center access and Admin Mode observer privileges inside every Deal Room.
                </p>
                <form onSubmit={handleAddAdmin} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <input
                    type="text"
                    required
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    placeholder="Admin Full Name / Role Title"
                    className="adm-input"
                  />
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="new-admin@domain.com"
                    className="adm-input"
                  />
                  <button disabled={savingAdmin} type="submit" className="adm-btn adm-btn-primary" style={{ justifyContent: "center", padding: 11 }}>
                    {savingAdmin ? "Adding Admin..." : "Authorize New Admin →"}
                  </button>
                </form>
              </div>

              <div className="adm-card">
                <h3 style={{ fontSize: 17, fontWeight: 800, color: isLight ? "#0b193d" : "#f8fafc", marginBottom: 12 }}>
                  👑 Active Urjitam Admins ({adminsList.length})
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {adminsList.map((adm) => {
                    const isPrimary = PRIMARY_ADMIN_EMAILS.includes(String(adm.email || "").toLowerCase());
                    return (
                      <div
                        key={adm.id || adm.email}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 10,
                          padding: "10px 12px",
                          borderRadius: 10,
                          background: isLight ? "#f8faff" : "#0b1530",
                          border: `1px solid ${isLight ? "#cbd8f5" : "#1e3266"}`
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13.5 }}>{adm.name || "Urjitam Admin"}</div>
                          <div style={{ fontSize: 12, color: isLight ? "#64748b" : "#94a3b8" }}>{adm.email}</div>
                        </div>
                        {isPrimary ? (
                          <span style={{ fontSize: 10.5, fontWeight: 800, padding: "3px 8px", borderRadius: 999, background: "#dbeafe", color: "#1d4ed8" }}>
                            PRIMARY OWNER
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleRemoveAdmin(adm.email)}
                            className="adm-btn adm-btn-danger"
                            style={{ padding: "5px 10px", fontSize: 11.5 }}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
