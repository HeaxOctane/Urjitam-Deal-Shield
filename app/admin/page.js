"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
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

function getRoomTitle(dealObj) {
  return dealObj?.project_name || dealObj?.title || `Room ${dealObj?.id || ""}`;
}

export default function AdminDashboardPage() {
  const [theme, setTheme] = useState("light");
  const [adminEmail, setAdminEmail] = useState("");
  const [loginInput, setLoginInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [authorized, setAuthorized] = useState(false);

  const [deals, setDeals] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [observerList, setObserverList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [newObsEmail, setNewObsEmail] = useState("");
  const [newObsName, setNewObsName] = useState("");
  const [addingObs, setAddingObs] = useState(false);

  const [selectedDeal, setSelectedDeal] = useState(null);
  const [roomMessages, setRoomMessages] = useState([]);
  const [loadingRoom, setLoadingRoom] = useState(false);
  const [adminMsgText, setAdminMsgText] = useState("");
  const [sendingAdminMsg, setSendingAdminMsg] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("ds_theme_mode");
    if (savedTheme === "light" || savedTheme === "dark") setTheme(savedTheme);

    const saved = (localStorage.getItem("ds_verified_email") || "").trim().toLowerCase();
    if (saved) {
      verifyAndLoadAdmin(saved);
    } else {
      setLoading(false);
    }
  }, []);

  const toggleTheme = (next) => {
    setTheme(next);
    localStorage.setItem("ds_theme_mode", next);
  };

  const verifyAndLoadAdmin = async (cleanEmail) => {
    setLoading(true);
    let isAllowed = OWNER_ADMINS.includes(cleanEmail);
    const { data: obsData } = await supabase.from("observer_team").select("*").order("created_at", { ascending: false });
    const team = obsData || [];
    if (!isAllowed && team.some((o) => String(o.email || "").trim().toLowerCase() === cleanEmail)) {
      isAllowed = true;
    }

    if (!isAllowed) {
      setAuthorized(false);
      setLoginError("Access denied. This email is not registered as an Urjitam Deal Shield Admin or Observer.");
      setLoading(false);
      return;
    }

    localStorage.setItem("ds_verified_email", cleanEmail);
    setAdminEmail(cleanEmail);
    setAuthorized(true);
    setLoginError("");
    setObserverList(team);

    await refreshDashboardData();
    setLoading(false);
  };
  const refreshDashboardData = async () => {
    const [{ data: dealsData }, { data: msgData }] = await Promise.all([
      supabase.from("deals").select("*").order("created_at", { ascending: false }),
      supabase.from("messages").select("*").order("created_at", { ascending: false }).limit(500)
    ]);

    const allDeals = dealsData || [];
    const allMsgs = msgData || [];
    setDeals(allDeals);

    const solvedSet = new Set();
    allMsgs.forEach((m) => {
      const c = String(m.content || "");
      if (c.startsWith("[TICKET_SOLVED]")) solvedSet.add(c.replace("[TICKET_SOLVED]", "").trim());
    });

    const parsedTickets = allMsgs
      .filter((m) => String(m.content || "").startsWith("[SUPPORT TICKET]"))
      .map((m) => {
        const dealRef = allDeals.find((d) => String(d.id) === String(m.deal_id));
        return {
          ...m,
          roomTitle: dealRef ? getRoomTitle(dealRef) : `Room ${m.deal_id}`,
          isSolved: solvedSet.has(String(m.id))
        };
      });

    setTickets(parsedTickets);
  };

  const openRoomInspector = async (dealObj) => {
    setSelectedDeal(dealObj);
    setLoadingRoom(true);
    const { data } = await supabase
      .from("messages")
      .select("*")
      .eq("deal_id", dealObj.id)
      .order("created_at", { ascending: true });
    setRoomMessages(data || []);
    setLoadingRoom(false);
  };

  const handleSendAdminMessage = async (e) => {
    e.preventDefault();
    if (!selectedDeal || !adminMsgText.trim() || sendingAdminMsg) return;
    setSendingAdminMsg(true);

    const { data: inserted } = await supabase
      .from("messages")
      .insert({
        deal_id: selectedDeal.id,
        sender_role: "Urjitam Admin",
        sender_name: "Urjitam Deal Shield Team",
        sender_email: adminEmail,
        content: adminMsgText.trim()
      })
      .select();

    if (inserted?.[0]) {
      setRoomMessages((prev) => [...prev, inserted[0]]);
    }
    setAdminMsgText("");
    setSendingAdminMsg(false);
  };

  const handleToggleRoomStatus = async (dealObj) => {
    const isCurrentlyClosed = String(dealObj.status || "active").toLowerCase() === "closed";
    const nextStatus = isCurrentlyClosed ? "active" : "closed";
    if (!window.confirm(`Change status of "${getRoomTitle(dealObj)}" to ${nextStatus.toUpperCase()}?`)) return;

    await supabase.from("deals").update({ status: nextStatus }).eq("id", dealObj.id);
    await supabase.from("messages").insert({
      deal_id: dealObj.id,
      sender_role: "System",
      sender_name: "Urjitam Deal Shield Team",
      sender_email: adminEmail,
      content: nextStatus === "closed"
        ? `🔒 Deal Room "${getRoomTitle(dealObj)}" has been CLOSED by Urjitam Deal Shield Admin.`
        : `🔓 Deal Room "${getRoomTitle(dealObj)}" has been RE-OPENED by Urjitam Deal Shield Admin.`
    });

    const updated = { ...dealObj, status: nextStatus };
    setDeals((prev) => prev.map((d) => (d.id === dealObj.id ? updated : d)));
    if (selectedDeal?.id === dealObj.id) {
      setSelectedDeal(updated);
      openRoomInspector(updated);
    }
  };

  const handleMarkTicketSolved = async (ticketObj) => {
    if (ticketObj.isSolved) return;
    await supabase.from("messages").insert([
      {
        deal_id: ticketObj.deal_id,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield Team",
        sender_email: adminEmail,
        content: `[TICKET_SOLVED]${ticketObj.id}`
      },
      {
        deal_id: ticketObj.deal_id,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield Team",
        sender_email: adminEmail,
        content: `✅ Support Ticket raised by ${ticketObj.sender_name || "Participant"} has been marked RESOLVED by Urjitam Deal Shield Team.`
      }
    ]);
    await refreshDashboardData();
  };

  const handleAddObserver = async (e) => {
    e.preventDefault();
    const cleanEmail = newObsEmail.trim().toLowerCase();
    const cleanName = newObsName.trim() || cleanEmail.split("@")[0];
    if (!cleanEmail || !cleanEmail.includes("@")) return;

    setAddingObs(true);
    const { data, error } = await supabase
      .from("observer_team")
      .insert({ email: cleanEmail, name: cleanName, added_by: adminEmail })
      .select();

    if (error) {
      alert("Could not add observer: " + error.message);
    } else if (data?.[0]) {
      setObserverList((prev) => [data[0], ...prev]);
      setNewObsEmail("");
      setNewObsName("");
    }
    setAddingObs(false);
  };

  const handleRemoveObserver = async (obsId, obsEmail) => {
    if (!window.confirm(`Remove ${obsEmail} from Observer Team?`)) return;
    await supabase.from("observer_team").delete().eq("id", obsId);
    setObserverList((prev) => prev.filter((o) => o.id !== obsId));
  };

  const isLight = theme === "light";

  const ADMIN_STYLES = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; max-width: 100vw; overflow-x: hidden; background: ${isLight ? "#f4f7fc" : "#070f24"}; color: ${isLight ? "#0f172a" : "#e2e8f0"}; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; }
    .adm-header { background: linear-gradient(135deg, #0a1f44 0%, #1d4ed8 68%, #0284c7 100%); color: #ffffff; padding: 14px 20px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; box-shadow: 0 8px 24px rgba(2, 8, 23, 0.35); position: sticky; top: 0; z-index: 40; }
    .adm-container { max-width: 1280px; margin: 18px auto; padding: 0 14px; display: flex; flex-direction: column; gap: 16px; }
    .adm-card { background: ${isLight ? "#ffffff" : "#0f1b38"}; border: 1px solid ${isLight ? "#cbd8f5" : "#23386b"}; border-radius: 16px; padding: 18px; box-shadow: ${isLight ? "0 10px 28px rgba(15, 23, 42, 0.05)" : "0 14px 36px rgba(2, 6, 23, 0.5)"}; }
    .adm-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
    .adm-stat-box { background: ${isLight ? "#f8fafc" : "#081024"}; border: 1px solid ${isLight ? "#cbd5e1" : "#23386b"}; border-radius: 13px; padding: 14px; }
    .adm-input { width: 100%; background: ${isLight ? "#f8fafc" : "#081024"}; border: 1.5px solid ${isLight ? "#cbd5e1" : "#2c447a"}; color: ${isLight ? "#0f172a" : "#f8fafc"}; padding: 9px 12px; border-radius: 9px; font-size: 13.5px; outline: none; }
    .adm-input:focus { border-color: #2563eb; }
    .adm-btn { background: ${isLight ? "#f1f5f9" : "#16264d"}; border: 1px solid ${isLight ? "#cbd5e1" : "#2c447a"}; color: ${isLight ? "#0f172a" : "#e2e8f0"}; padding: 7px 12px; border-radius: 9px; font-size: 12px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; text-decoration: none; white-space: nowrap; }
    .adm-btn:hover { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .adm-btn-primary { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .adm-btn-header { background: rgba(255, 255, 255, 0.16); border: 1px solid rgba(255, 255, 255, 0.3); color: #ffffff; padding: 6px 12px; border-radius: 9px; font-size: 12px; font-weight: 700; cursor: pointer; text-decoration: none; }
    .adm-btn-header:hover { background: rgba(255, 255, 255, 0.26); }
    .adm-table-wrap { width: 100%; overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 11px 10px; border-bottom: 1px solid ${isLight ? "#e2e8f0" : "#1e3263"}; vertical-align: top; }
    th { font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.05em; color: ${isLight ? "#64748b" : "#94a3b8"}; }
  `;
  if (!authorized) {
    return (
      <>
        <style>{ADMIN_STYLES}</style>
        <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div className="adm-card" style={{ width: "100%", maxWidth: 430, padding: 24 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <span style={{ fontSize: 11, fontWeight: 800, color: "#2563eb", letterSpacing: "0.06em" }}>🛡️ URJITAM ADMIN CONSOLE</span>
              <button type="button" onClick={() => toggleTheme(isLight ? "dark" : "light")} className="adm-btn">
                {isLight ? "🌙 Dark" : "☀️ Light"}
              </button>
            </div>
            <h1 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 22, fontWeight: 800, marginBottom: 6 }}>
              Admin &amp; Observer Login
            </h1>
            <p style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8", marginBottom: 16 }}>
              Sign in using an authorized Urjitam Deal Shield Admin or Observer Team email ID.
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
                placeholder="Authorized admin email..."
                className="adm-input"
              />
              {loginError && <div style={{ fontSize: 12, color: "#ef4444", fontWeight: 600 }}>{loginError}</div>}
              <button type="submit" disabled={loading} className="adm-btn adm-btn-primary" style={{ justifyContent: "center", padding: "11px 16px" }}>
                {loading ? "Verifying..." : "Open Admin Console →"}
              </button>
            </form>
            <div style={{ marginTop: 16, textAlign: "center", fontSize: 12 }}>
              <a href="/" style={{ color: "#2563eb", fontWeight: 700, textDecoration: "none" }}>← Back to Deal Workspace</a>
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
      getRoomTitle(d).toLowerCase().includes(q) ||
      String(d.id || "").toLowerCase().includes(q) ||
      String(d.customer_name || "").toLowerCase().includes(q) ||
      String(d.customer_email || "").toLowerCase().includes(q) ||
      String(d.party_b_name || "").toLowerCase().includes(q) ||
      String(d.party_b_email || "").toLowerCase().includes(q)
    );
  });

  const activeCount = deals.filter((d) => String(d.status || "active").toLowerCase() === "active").length;
  const closedCount = deals.filter((d) => String(d.status || "active").toLowerCase() === "closed").length;
  const openTicketsCount = tickets.filter((t) => !t.isSolved).length;
  return (
    <>
      <style>{ADMIN_STYLES}</style>
      <div className="adm-header">
        <div>
          <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.06em", opacity: 0.9 }}>🛡️ URJITAM DEAL SHIELD</span>
          <h1 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 19, fontWeight: 800 }}>
            Admin Command &amp; Audit Console
          </h1>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" onClick={refreshDashboardData} className="adm-btn-header">↻ Refresh</button>
          <a href="/new" className="adm-btn-header">+ New Room</a>
          <button type="button" onClick={() => toggleTheme(isLight ? "dark" : "light")} className="adm-btn-header">
            {isLight ? "🌙 Dark" : "☀️ Light"}
          </button>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem("ds_verified_email");
              setAuthorized(false);
              setAdminEmail("");
            }}
            className="adm-btn-header"
          >
            Sign Out
          </button>
        </div>
      </div>

      <div className="adm-container">
        <div className="adm-stats">
          <div className="adm-stat-box">
            <div style={{ fontSize: 11.5, color: isLight ? "#64748b" : "#94a3b8", fontWeight: 700 }}>TOTAL DEAL ROOMS</div>
            <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>{deals.length}</div>
          </div>
          <div className="adm-stat-box">
            <div style={{ fontSize: 11.5, color: "#10b981", fontWeight: 700 }}>ACTIVE ROOMS</div>
            <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: "#10b981" }}>{activeCount}</div>
          </div>
          <div className="adm-stat-box">
            <div style={{ fontSize: 11.5, color: "#f59e0b", fontWeight: 700 }}>CLOSED / ARCHIVED</div>
            <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: "#f59e0b" }}>{closedCount}</div>
          </div>
          <div className="adm-stat-box">
            <div style={{ fontSize: 11.5, color: "#ef4444", fontWeight: 700 }}>OPEN SUPPORT TICKETS</div>
            <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: "#ef4444" }}>{openTicketsCount}</div>
          </div>
        </div>

        <div className="adm-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
            <h2 style={{ fontSize: 17, fontWeight: 800 }}>All Deal Rooms ({filteredDeals.length})</h2>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search project, ID, party name or email..."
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
                <option value="active">Active Only</option>
                <option value="closed">Closed Only</option>
              </select>
            </div>
          </div>

          <div className="adm-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Project / Room ID</th>
                  <th>Party A (Initiator)</th>
                  <th>Party B (Counterparty)</th>
                  <th>Status &amp; T&amp;C</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDeals.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", padding: 20, color: isLight ? "#64748b" : "#94a3b8" }}>
                      No Deal Rooms match your filter.
                    </td>
                  </tr>
                ) : (
                  filteredDeals.map((d) => {
                    const isClosed = String(d.status || "active").toLowerCase() === "closed";
                    return (
                      <tr key={d.id}>
                        <td>
                          <div style={{ fontWeight: 800 }}>{getRoomTitle(d)}</div>
                          <div style={{ fontSize: 11.5, color: isLight ? "#64748b" : "#94a3b8" }}>ID: {d.id}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 700 }}>{d.customer_name || "—"}</div>
                          <div style={{ fontSize: 11.5, color: isLight ? "#64748b" : "#94a3b8" }}>{d.customer_email || "—"}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 700 }}>{d.party_b_name || "—"}</div>
                          <div style={{ fontSize: 11.5, color: isLight ? "#64748b" : "#94a3b8" }}>{d.party_b_email || "—"}</div>
                        </td>
                        <td>
                          <span style={{ display: "inline-block", padding: "3px 8px", borderRadius: 999, fontSize: 11, fontWeight: 800, background: isClosed ? "rgba(239,68,68,0.14)" : "rgba(16,185,129,0.14)", color: isClosed ? "#ef4444" : "#10b981" }}>
                            {isClosed ? "CLOSED" : "ACTIVE"}
                          </span>
                          <div style={{ fontSize: 11, marginTop: 4 }}>
                            T&amp;C: A({d.party_a_tc_accepted ? "✓" : "⏳"}) • B({d.party_b_tc_accepted ? "✓" : "⏳"})
                          </div>
                        </td>
                        <td style={{ fontSize: 12 }}>{formatDateTime(d.created_at)}</td>
                        <td>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <a href={`/?room=${d.id}`} className="adm-btn adm-btn-primary">
                              💬 Open Full Room
                            </a>
                            <button type="button" onClick={() => openRoomInspector(d)} className="adm-btn">
                              🔍 Quick Audit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleRoomStatus(d)}
                              className="adm-btn"
                              style={{ borderColor: isClosed ? "#10b981" : "#f59e0b", color: isClosed ? "#10b981" : "#f59e0b" }}
                            >
                              {isClosed ? "🔓 Reopen" : "🔒 Close"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
        <div className="adm-card">
          <h2 style={{ fontSize: 17, fontWeight: 800, marginBottom: 12 }}>
            🎫 Support Tickets ({tickets.length})
          </h2>
          {tickets.length === 0 ? (
            <div style={{ fontSize: 13, color: isLight ? "#64748b" : "#94a3b8" }}>
              No support tickets raised yet.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {tickets.map((t) => (
                <div
                  key={t.id}
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    background: isLight ? "#f8fafc" : "#081024",
                    border: `1px solid ${t.isSolved ? "#10b981" : "#f59e0b"}`,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: 10
                  }}
                >
                  <div style={{ fontSize: 12.5, lineHeight: 1.5, whiteSpace: "pre-wrap", maxWidth: "78%" }}>
                    <div style={{ fontWeight: 800, marginBottom: 4 }}>
                      {t.roomTitle} (Room ID: {t.deal_id}) • {formatDateTime(t.created_at)}
                    </div>
                    <div>{String(t.content || "").replace("[SUPPORT TICKET]\n", "")}</div>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <a href={`/?room=${t.deal_id}`} className="adm-btn">
                      Open Room ↗
                    </a>
                    {t.isSolved ? (
                      <span style={{ padding: "6px 10px", borderRadius: 8, fontSize: 11.5, fontWeight: 800, background: "rgba(16,185,129,0.15)", color: "#10b981" }}>
                        ✓ Resolved
                      </span>
                    ) : (
                      <button type="button" onClick={() => handleMarkTicketSolved(t)} className="adm-btn adm-btn-primary">
                        ✓ Mark Resolved
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="adm-card">
          <h2 style={{ fontSize: 17, fontWeight: 800, marginBottom: 6 }}>
            👁️ Observer Team Manager ({observerList.length})
          </h2>
          <p style={{ fontSize: 12.5, color: isLight ? "#64748b" : "#94a3b8", marginBottom: 12 }}>
            Authorized observer emails can inspect Deal Rooms and assist parties alongside Owner Admins.
          </p>
          <form onSubmit={handleAddObserver} style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
            <input
              type="text"
              value={newObsName}
              onChange={(e) => setNewObsName(e.target.value)}
              placeholder="Observer Name"
              className="adm-input"
              style={{ width: 200 }}
            />
            <input
              type="email"
              required
              value={newObsEmail}
              onChange={(e) => setNewObsEmail(e.target.value)}
              placeholder="Observer Email ID *"
              className="adm-input"
              style={{ width: 260 }}
            />
            <button type="submit" disabled={addingObs} className="adm-btn adm-btn-primary">
              {addingObs ? "Adding..." : "+ Add Observer"}
            </button>
          </form>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {observerList.map((obs) => (
              <div
                key={obs.id}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "6px 10px",
                  borderRadius: 9,
                  background: isLight ? "#f1f5f9" : "#16264d",
                  border: `1px solid ${isLight ? "#cbd5e1" : "#2c447a"}`,
                  fontSize: 12
                }}
              >
                <span><strong>{obs.name || "Observer"}</strong> ({obs.email})</span>
                <button
                  type="button"
                  onClick={() => handleRemoveObserver(obs.id, obs.email)}
                  style={{ background: "none", border: "none", color: "#ef4444", fontWeight: 800, cursor: "pointer" }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
      {selectedDeal && (
        <div
          onClick={() => setSelectedDeal(null)}
          style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 14 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="adm-card"
            style={{ width: "100%", maxWidth: 680, maxHeight: "88dvh", display: "flex", flexDirection: "column", gap: 10 }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: `1px solid ${isLight ? "#e2e8f0" : "#23386b"}`, paddingBottom: 10 }}>
              <div>
                <h3 style={{ fontSize: 17, fontWeight: 800 }}>🔍 Quick Audit: {getRoomTitle(selectedDeal)}</h3>
                <div style={{ fontSize: 11.5, color: isLight ? "#64748b" : "#94a3b8" }}>
                  Room ID: {selectedDeal.id} • Status: {String(selectedDeal.status || "active").toUpperCase()}
                </div>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <a href={`/?room=${selectedDeal.id}`} className="adm-btn adm-btn-primary">
                  Open Full Room ↗
                </a>
                <button type="button" onClick={() => setSelectedDeal(null)} className="adm-btn">
                  ✕ Close
                </button>
              </div>
            </div>

            <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8, padding: "4px 2px" }}>
              {loadingRoom ? (
                <div style={{ fontSize: 13 }}>Loading audit transcript...</div>
              ) : roomMessages.length === 0 ? (
                <div style={{ fontSize: 13, color: isLight ? "#64748b" : "#94a3b8" }}>No messages in this Deal Room yet.</div>
              ) : (
                roomMessages.map((m) => (
                  <div
                    key={m.id}
                    style={{
                      padding: "8px 11px",
                      borderRadius: 10,
                      background: isLight ? "#f8fafc" : "#081024",
                      border: `1px solid ${isLight ? "#e2e8f0" : "#1e3263"}`,
                      fontSize: 12.5
                    }}
                  >
                    <div style={{ fontSize: 11, opacity: 0.8, marginBottom: 3 }}>
                      <strong>{m.sender_name}</strong> ({m.sender_role}) • {formatDateTime(m.created_at)}
                    </div>
                    <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.45 }}>{m.content}</div>
                    {m.file_url && (
                      <div style={{ marginTop: 4 }}>
                        <a href={m.file_url} target="_blank" rel="noreferrer" style={{ color: "#2563eb", fontWeight: 700, fontSize: 11.5 }}>
                          📎 {m.file_name || "Attachment"} ↗
                        </a>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSendAdminMessage} style={{ display: "flex", gap: 8, paddingTop: 8, borderTop: `1px solid ${isLight ? "#e2e8f0" : "#23386b"}` }}>
              <input
                type="text"
                value={adminMsgText}
                onChange={(e) => setAdminMsgText(e.target.value)}
                placeholder="Post official Urjitam Admin message into this room..."
                className="adm-input"
              />
              <button type="submit" disabled={sendingAdminMsg} className="adm-btn adm-btn-primary">
                {sendingAdminMsg ? "Sending..." : "Send →"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
