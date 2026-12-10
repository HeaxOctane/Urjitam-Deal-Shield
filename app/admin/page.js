// === SECTION: ADMIN PANEL SUPABASE CONFIG & HELPERS ===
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

function parseMessagePayload(rawContent) {
  const text = String(rawContent || "");
  if (text.startsWith("[REPLY_JSON]")) {
    const nlIdx = text.indexOf("\n");
    if (nlIdx !== -1) {
      try {
        return { replyTo: JSON.parse(text.slice(12, nlIdx)), body: text.slice(nlIdx + 1) };
      } catch {}
    }
  }
  return { replyTo: null, body: text };
}

function parseTicketMessage(rawContent) {
  const txt = String(rawContent || "");
  const lines = txt.split("\n");
  const info = { company: "Not Specified", raisedBy: "Participant", role: "Member", phone: "", email: "", query: "" };
  let inQuery = false;
  const qLines = [];
  for (const line of lines) {
    if (line.startsWith("Company:")) info.company = line.replace("Company:", "").trim() || "Not Specified";
    else if (line.startsWith("Raised By:")) info.raisedBy = line.replace("Raised By:", "").trim() || "Participant";
    else if (line.startsWith("Role:")) info.role = line.replace("Role:", "").trim() || "Member";
    else if (line.startsWith("Phone:")) info.phone = line.replace("Phone:", "").trim();
    else if (line.startsWith("Email:")) info.email = line.replace("Email:", "").trim();
    else if (line.startsWith("Query:")) {
      inQuery = true;
      qLines.push(line.replace("Query:", "").trim());
    } else if (inQuery) {
      qLines.push(line);
    }
  }
  info.query = qLines.join("\n").trim();
  return info;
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
  if (bothAccepted) label = "Activated (Both Parties Accepted)";
  else if (partyAAccepted) label = "Party A Accepted • Awaiting Party B";
  else if (partyBAccepted) label = "Party B Accepted • Awaiting Party A";

  return { partyAAccepted, partyBAccepted, bothAccepted, label };
}
// === SECTION: ADMIN PANEL STATE & DATA HANDLERS ===
export default function AdminConsolePage() {
  const [theme, setTheme] = useState("dark");
  const [activeOperator, setActiveOperator] = useState("info@urjitamgroup.com");

  const [deals, setDeals] = useState([]);
  const [loadingDeals, setLoadingDeals] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [mainTab, setMainTab] = useState("rooms"); // "rooms" | "tickets" | "admins" | "logs"
  const [inspectorTab, setInspectorTab] = useState("quick"); // "quick" | "confirm"
  const [selectedDeal, setSelectedDeal] = useState(null);
  const [roomMessages, setRoomMessages] = useState([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [allTickets, setAllTickets] = useState([]);
  const [adminList, setAdminList] = useState([]);
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [savingAdmin, setSavingAdmin] = useState(false);

  const [silentLogs, setSilentLogs] = useState([]);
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
    const savedTheme = localStorage.getItem("ds_theme_mode");
    if (savedTheme === "light" || savedTheme === "dark") setTheme(savedTheme);

    const savedEmail = (localStorage.getItem("ds_verified_email") || "").trim().toLowerCase();
    if (savedEmail) {
      setActiveOperator(savedEmail);
    } else {
      localStorage.setItem("ds_verified_email", "info@urjitamgroup.com");
    }

    fetchAllDeals();
    fetchTicketsAndLogs();
    fetchObserverAdmins();
  }, []);

  const toggleThemeMode = (nextTheme) => {
    setTheme(nextTheme);
    localStorage.setItem("ds_theme_mode", nextTheme);
  };

  const logSilentAdminAction = async (targetDealId, targetTitle, actionType, detailsText) => {
    if (!targetDealId) return;
    const payload = {
      adminEmail: activeOperator,
      dealId: targetDealId,
      dealTitle: targetTitle || targetDealId,
      action: actionType,
      details: detailsText,
      timestamp: new Date().toISOString()
    };
    await supabase.from("messages").insert({
      deal_id: targetDealId,
      sender_role: "AdminSilentLog",
      sender_name: "Urjitam Admin",
      sender_email: activeOperator,
      content: `[ADMIN_SILENT_LOG]${JSON.stringify(payload)}`
    });
    fetchTicketsAndLogs();
  };

  const fetchAllDeals = async () => {
    setLoadingDeals(true);
    const { data } = await supabase.from("deals").select("*").order("created_at", { ascending: false });
    if (data) setDeals(data);
    setLoadingDeals(false);
  };

  const fetchObserverAdmins = async () => {
    const { data } = await supabase.from("observer_team").select("*");
    const dbAdmins = data || [];
    const merged = [
      { email: "info@urjitamgroup.com", name: "Urjitam Group (Owner)", isOwner: true },
      { email: "tohexaoctane@gmail.com", name: "Master Owner", isOwner: true }
    ];
    dbAdmins.forEach((row) => {
      const em = String(row.email || "").trim().toLowerCase();
      if (em && !OWNER_ADMINS.includes(em) && !merged.some((x) => x.email === em)) {
        merged.push({ email: em, name: row.name || "Urjitam Admin", isOwner: false });
      }
    });
    setAdminList(merged);
  };

  const fetchTicketsAndLogs = async () => {
    const { data: allDealsData } = await supabase.from("deals").select("id, project_name, title, created_at");
    const dealMap = {};
    (allDealsData || []).forEach((d) => {
      dealMap[d.id] = { title: getRoomTitle(d), created_at: d.created_at };
    });

    const { data: msgRows } = await supabase
      .from("messages")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(400);

    const ticketsFound = [];
    const logsFound = [];
    const resolvedTicketIds = new Set();

    (msgRows || []).forEach((r) => {
      const c = String(r.content || "");
      if (c.startsWith("[TICKET_SOLVED]")) {
        resolvedTicketIds.add(c.replace("[TICKET_SOLVED]", "").trim());
      }
    });

    (msgRows || []).forEach((r) => {
      const c = String(r.content || "");
      if (r.sender_role === "AdminSilentLog" && c.startsWith("[ADMIN_SILENT_LOG]")) {
        try {
          logsFound.push({ id: r.id, created_at: r.created_at, ...JSON.parse(c.slice(18)) });
        } catch {}
      } else if (c.includes("[SUPPORT TICKET]")) {
        const parsed = parseTicketMessage(c);
        const rm = dealMap[r.deal_id] || { title: r.deal_id, created_at: null };
        ticketsFound.push({
          id: r.id,
          dealId: r.deal_id,
          roomTitle: rm.title,
          roomCreatedAt: rm.created_at,
          ticketCreatedAt: r.created_at,
          solved: resolvedTicketIds.has(String(r.id)),
          ...parsed
        });
      }
    });

    setAllTickets(ticketsFound);
    setSilentLogs(logsFound);
  };
// === SECTION: ADMIN ROOM INSPECTOR, CREATE ROOM & CHATUP TRANSCRIPT BUILDER ===
  const openRoomInspector = async (dealObj) => {
    setSelectedDeal(dealObj);
    setInspectorTab("quick");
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

    const pAEmail = partyAEmail.trim().toLowerCase();
    const pBEmail = partyBEmail.trim().toLowerCase();
    const projectTitle = newTitle.trim();

    const { data: insertedRows, error } = await supabase
      .from("deals")
      .insert({
        project_name: projectTitle,
        customer_name: partyAName.trim() || "Party A",
        customer_email: pAEmail,
        party_b_name: partyBName.trim() || "Party B",
        party_b_email: pBEmail,
        allowed_emails: [pAEmail, pBEmail],
        participants: [],
        status: "active"
      })
      .select();

    if (error || !insertedRows?.[0]) {
      alert("Error creating room: " + (error?.message || "Unknown error"));
    } else {
      const created = insertedRows[0];
      await supabase.from("messages").insert({
        deal_id: created.id,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield Team",
        sender_email: activeOperator,
        content: `🛡️ Welcome to "${projectTitle}"! Greetings from Urjitam Deal Shield Team.\n\nImportant Notes:\n• All messages, quotations, and uploaded files are permanently timestamped and audited.\n• Both Party A (${created.customer_name}) and Party B (${created.party_b_name}) must accept the Deal Terms & Conditions before chat begins.`
      });
      await logSilentAdminAction(created.id, projectTitle, "CREATE_ROOM", `Created Deal Room "${projectTitle}" for ${pAEmail} & ${pBEmail}.`);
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

  const buildReadOnlyTranscriptText = (dealObj, msgList, generatorLabel) => {
    const stamp = formatDateTime(new Date().toISOString());
    const terms = computeTermsStatus(dealObj, msgList);
    const visibleMsgs = (msgList || []).filter((m) => {
      const c = String(m.content || "");
      return (
        m.sender_role !== "AdminSilentLog" &&
        !c.startsWith("[PIN_MSG]") &&
        !c.startsWith("[UNPIN_MSG]") &&
        !c.startsWith("[TC_ACCEPT]") &&
        !c.startsWith("[CLOSE_REQ]") &&
        !c.startsWith("[TICKET_SOLVED]") &&
        !c.startsWith("[AUTO_CLOSE_BACKUP]")
      );
    });

    const lines = [
      "====================================================================",
      "CHATUP — LOCKED READ-ONLY AUDIT TRANSCRIPT (URJITAM DEAL SHIELD)",
      `Generated By: ${generatorLabel} on ${stamp}`,
      "====================================================================",
      `Project Name: ${getRoomTitle(dealObj)}`,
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
    lines.push(`END OF CHATUP READ-ONLY TRANSCRIPT • ${stamp}`);
    return lines.join("\n");
  };
// === SECTION: ADMIN CLOSE/DELETE, PARTICIPANTS & ROLE HANDLERS ===
  const handleCloseRoomWithAutoBackup = async (dealObj) => {
    const title = getRoomTitle(dealObj);
    if (!window.confirm(`Confirm closing "${title}"? An immutable chat backup will be permanently saved in your database.`)) return;

    const { data: latestMsgs } = await supabase
      .from("messages")
      .select("*")
      .eq("deal_id", dealObj.id)
      .order("created_at", { ascending: true });

    const archiveText = buildReadOnlyTranscriptText(dealObj, latestMsgs || [], `Urjitam Admin (${activeOperator})`);

    await supabase.from("messages").insert([
      {
        deal_id: dealObj.id,
        sender_role: "AdminSilentLog",
        sender_name: "Urjitam Admin",
        sender_email: activeOperator,
        content: `[AUTO_CLOSE_BACKUP]\n${archiveText}`
      },
      {
        deal_id: dealObj.id,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield Team",
        sender_email: activeOperator,
        content: `🔒 Deal Room "${title}" has been closed by Urjitam Admin on ${formatDateTime(new Date().toISOString())}. Full read-only chat backup has been archived in the Urjitam database.`
      }
    ]);

    await supabase.from("deals").update({ status: "closed" }).eq("id", dealObj.id);
    await logSilentAdminAction(dealObj.id, title, "CLOSE_AND_ARCHIVE", `Closed "${title}" and saved permanent read-only backup in database.`);

    if (selectedDeal?.id === dealObj.id) {
      openRoomInspector({ ...dealObj, status: "closed" });
    }
    fetchAllDeals();
  };

  const handleDeleteDealConfirm = async (dealObj) => {
    const title = getRoomTitle(dealObj);
    if (!window.confirm(`Step 1 of 2: Are you sure you want to DELETE "${title}"? Only Admins can delete rooms.`)) return;
    if (!window.confirm(`Step 2 of 2 (FINAL CONFIRMATION): Permanently erase "${title}" (${dealObj.id}) and all messages?`)) return;

    await logSilentAdminAction(dealObj.id, title, "DELETE_ROOM", `Permanently deleted Deal Room "${title}" (${dealObj.id}).`);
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
      alert("This email ID is already authorized in this Deal Room.");
      setSavingMember(false);
      return;
    }

    const updatedList = [...existing, { name: cleanName, email: cleanEmail, role: "Member", addedBy: "Admin" }];
    const existingAllowed = Array.isArray(selectedDeal.allowed_emails) ? selectedDeal.allowed_emails : [];
    const updatedAllowed = existingAllowed.includes(cleanEmail) ? existingAllowed : [...existingAllowed, cleanEmail];

    const { error } = await supabase
      .from("deals")
      .update({ participants: updatedList, allowed_emails: updatedAllowed })
      .eq("id", selectedDeal.id);

    if (!error) {
      await logSilentAdminAction(selectedDeal.id, getRoomTitle(selectedDeal), "ADD_MEMBER", `Authorized ${cleanName} (${cleanEmail}).`);
      setSelectedDeal({ ...selectedDeal, participants: updatedList, allowed_emails: updatedAllowed });
      setAddMemberName("");
      setAddMemberEmail("");
      fetchAllDeals();
    }
    setSavingMember(false);
  };

  const handleAdminRemoveMember = async (memberEmail, memberName) => {
    if (!selectedDeal) return;
    if (!window.confirm(`Confirm removing ${memberName} (${memberEmail}) from "${getRoomTitle(selectedDeal)}"?`)) return;

    const existing = Array.isArray(selectedDeal.participants) ? selectedDeal.participants : [];
    const updatedList = existing.filter((p) => p.email?.toLowerCase() !== memberEmail.toLowerCase());
    const existingAllowed = Array.isArray(selectedDeal.allowed_emails) ? selectedDeal.allowed_emails : [];
    const updatedAllowed = existingAllowed.filter((em) => em.toLowerCase() !== memberEmail.toLowerCase());

    const { error } = await supabase
      .from("deals")
      .update({ participants: updatedList, allowed_emails: updatedAllowed })
      .eq("id", selectedDeal.id);

    if (!error) {
      await logSilentAdminAction(selectedDeal.id, getRoomTitle(selectedDeal), "REMOVE_MEMBER", `Removed ${memberName} (${memberEmail}).`);
      setSelectedDeal({ ...selectedDeal, participants: updatedList, allowed_emails: updatedAllowed });
      fetchAllDeals();
    }
  };

  const handleAddAdminRole = async (e) => {
    e.preventDefault();
    const cleanEmail = newAdminEmail.trim().toLowerCase();
    const cleanName = newAdminName.trim() || "Urjitam Admin";
    if (!cleanEmail) return;
    if (!window.confirm(`Confirm granting Admin privileges to ${cleanName} (${cleanEmail})?`)) return;

    setSavingAdmin(true);
    const { error } = await supabase.from("observer_team").insert({ email: cleanEmail, name: cleanName });
    if (error) {
      alert("Could not add admin: " + error.message);
    } else {
      setNewAdminName("");
      setNewAdminEmail("");
      fetchObserverAdmins();
    }
    setSavingAdmin(false);
  };

  const handleRemoveAdminRole = async (targetAdmin) => {
    if (OWNER_ADMINS.includes(targetAdmin.email.toLowerCase())) {
      alert("Master Owner accounts (tohexaoctane@gmail.com and info@urjitamgroup.com) are permanently protected and cannot be removed.");
      return;
    }
    if (!window.confirm(`Confirm removing Admin access for ${targetAdmin.name} (${targetAdmin.email})?`)) return;
    await supabase.from("observer_team").delete().eq("email", targetAdmin.email);
    fetchObserverAdmins();
  };

  const handleMarkTicketSolved = async (ticketObj) => {
    if (!window.confirm(`Mark ticket in "${ticketObj.roomTitle}" as solved? Users in the room will see a confirmation popup.`)) return;
    await supabase.from("messages").insert([
      {
        deal_id: ticketObj.dealId,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield Team",
        sender_email: activeOperator,
        content: `[TICKET_SOLVED]${ticketObj.id}`
      },
      {
        deal_id: ticketObj.dealId,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield Team",
        sender_email: activeOperator,
        content: `✅ Your query has been solved by Urjitam Deal Shield.`
      }
    ]);
    await logSilentAdminAction(ticketObj.dealId, ticketObj.roomTitle, "SOLVE_TICKET", `Resolved support ticket raised by ${ticketObj.raisedBy}.`);
    fetchTicketsAndLogs();
  };

  const downloadReadOnlyChatupFile = (dealObj, msgList) => {
    const content = buildReadOnlyTranscriptText(dealObj, msgList, `Urjitam Admin (${activeOperator})`);
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const safeTitle = getRoomTitle(dealObj).replace(/[^a-zA-Z0-9_-]/g, "_");
    a.download = `Chatup_${safeTitle}_READ_ONLY.txt`;
    a.click();
    logSilentAdminAction(dealObj.id, getRoomTitle(dealObj), "DOWNLOAD_CHATUP", `Downloaded Chatup read-only backup for "${getRoomTitle(dealObj)}".`);
  };
// === SECTION: ADMIN PANEL RAZORPAY THEME & NAVIGATION BAR ===
  const isLight = theme === "light";

  const filteredDeals = deals.filter((d) => {
    const matchesStatus = statusFilter === "all" || (d.status || "active") === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return matchesStatus;
    return (
      matchesStatus &&
      (getRoomTitle(d).toLowerCase().includes(q) ||
        String(d.id || "").toLowerCase().includes(q) ||
        String(d.customer_name || "").toLowerCase().includes(q) ||
        String(d.customer_email || "").toLowerCase().includes(q) ||
        String(d.party_b_name || "").toLowerCase().includes(q) ||
        String(d.party_b_email || "").toLowerCase().includes(q))
    );
  });

  const ADMIN_STYLES = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: ${isLight ? "#f4f7fc" : "#070f24"}; color: ${isLight ? "#0f172a" : "#e2e8f0"}; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; }
    .adm-header { background: linear-gradient(135deg, #0a1f44 0%, #1d4ed8 68%, #0284c7 100%); color: #ffffff; padding: 16px 24px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; box-shadow: 0 8px 24px rgba(2, 8, 23, 0.35); }
    .adm-pill { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #e0f2fe; background: rgba(255, 255, 255, 0.16); border: 1px solid rgba(255, 255, 255, 0.32); padding: 5px 12px; border-radius: 999px; }
    .adm-card { background: ${isLight ? "#ffffff" : "#0f1b38"}; border: 1px solid ${isLight ? "#cbd8f5" : "#23386b"}; border-radius: 16px; padding: 20px; box-shadow: ${isLight ? "0 10px 28px rgba(15, 23, 42, 0.05)" : "0 14px 36px rgba(2, 6, 23, 0.5)"}; }
    .adm-input { width: 100%; background: ${isLight ? "#f8fafc" : "#081024"}; border: 1.5px solid ${isLight ? "#cbd5e1" : "#2c447a"}; color: ${isLight ? "#0f172a" : "#f8fafc"}; padding: 10px 13px; border-radius: 10px; font-size: 13.5px; outline: none; }
    .adm-input:focus { border-color: #2563eb; }
    .adm-btn { background: ${isLight ? "#f1f5f9" : "#16264d"}; border: 1px solid ${isLight ? "#cbd5e1" : "#2c447a"}; color: ${isLight ? "#0f172a" : "#e2e8f0"}; padding: 8px 13px; border-radius: 9px; font-size: 12.5px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; text-decoration: none; white-space: nowrap; }
    .adm-btn:hover { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .adm-btn-primary { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .adm-btn-danger { background: rgba(239, 68, 68, 0.14); border-color: rgba(239, 68, 68, 0.45); color: #ef4444; }
    .adm-btn-danger:hover { background: #ef4444; color: #ffffff; }
    .adm-btn-header { background: rgba(255, 255, 255, 0.15); border: 1px solid rgba(255, 255, 255, 0.28); color: #ffffff; padding: 8px 13px; border-radius: 9px; font-size: 12.5px; font-weight: 700; cursor: pointer; text-decoration: none; }
    .adm-btn-header:hover { background: rgba(255, 255, 255, 0.25); }
  `;

  return (
    <>
      <style>{ADMIN_STYLES}</style>
      <div style={{ minHeight: "100vh", paddingBottom: 40 }}>
        <div className="adm-header">
          <div>
            <span className="adm-pill">🛡️ URJITAM DEAL SHIELD</span>
            <h1 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 21, fontWeight: 800, marginTop: 6 }}>
              Admin Panel
            </h1>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <button type="button" onClick={() => setCreateModalOpen(true)} className="adm-btn-header">+ Create Deal Room</button>
            <a href="/" className="adm-btn-header">User Workspace →</a>
            <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="adm-btn-header">
              {isLight ? "🌙 Dark" : "☀️ Light"}
            </button>
          </div>
        </div>

        <div style={{ maxWidth: 1180, margin: "24px auto", padding: "0 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 18 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" onClick={() => setMainTab("rooms")} className={`adm-btn ${mainTab === "rooms" ? "adm-btn-primary" : ""}`}>
                🛡️ All Deal Rooms ({deals.length})
              </button>
              <button type="button" onClick={() => setMainTab("tickets")} className={`adm-btn ${mainTab === "tickets" ? "adm-btn-primary" : ""}`}>
                🎫 Support Tickets ({allTickets.filter((t) => !t.solved).length} Open)
              </button>
              <button type="button" onClick={() => setMainTab("admins")} className={`adm-btn ${mainTab === "admins" ? "adm-btn-primary" : ""}`}>
                👑 Admin Roles ({adminList.length})
              </button>
              <button type="button" onClick={() => setMainTab("logs")} className={`adm-btn ${mainTab === "logs" ? "adm-btn-primary" : ""}`}>
                🕵️ Silent Logs ({silentLogs.length})
              </button>
            </div>

            {mainTab === "rooms" && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search project, room ID, party or email..."
                  className="adm-input"
                  style={{ width: 250 }}
                />
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="adm-input" style={{ width: 135 }}>
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="pending_payment">Pending Pay</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            )}
          </div>
// === SECTION: ADMIN SUPPORT TICKETS, ROLES & LOGS TABS ===
          {mainTab === "tickets" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {allTickets.length === 0 ? (
                <div className="adm-card">No support tickets raised yet.</div>
              ) : (
                allTickets.map((t) => (
                  <div key={t.id} className="adm-card" style={{ borderLeft: `4px solid ${t.solved ? "#10b981" : "#f59e0b"}` }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <h3 style={{ fontSize: 16, fontWeight: 800 }}>🎫 {t.roomTitle}</h3>
                          <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: t.solved ? "rgba(16,185,129,0.18)" : "rgba(245,158,11,0.2)", color: t.solved ? "#10b981" : "#f59e0b" }}>
                            {t.solved ? "✓ SOLVED" : "OPEN TICKET"}
                          </span>
                        </div>
                        <div style={{ fontSize: 12.5, color: isLight ? "#475569" : "#94a3b8", marginTop: 6, lineHeight: 1.6 }}>
                          <div><strong>Room ID:</strong> {t.dealId} &nbsp;•&nbsp; <strong>Room Created On:</strong> {formatDateTime(t.roomCreatedAt)}</div>
                          <div><strong>Created By:</strong> {t.raisedBy} ({t.role}) &nbsp;•&nbsp; <strong>Ticket Raised:</strong> {formatDateTime(t.ticketCreatedAt)}</div>
                          <div><strong>Query:</strong> {t.query}</div>
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {t.phone && (
                          <a href={`tel:${t.phone.replace(/\s+/g, "")}`} className="adm-btn adm-btn-primary">
                            📞 Call
                          </a>
                        )}
                        <a href={`/?room=${t.dealId}`} className="adm-btn">
                          💬 Connect in Deal Room →
                        </a>
                        {!t.solved && (
                          <button type="button" onClick={() => handleMarkTicketSolved(t)} className="adm-btn" style={{ borderColor: "#10b981", color: "#10b981" }}>
                            ✓ Mark Solved
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {mainTab === "admins" && (
            <div className="adm-card" style={{ maxWidth: 680 }}>
              <h2 style={{ fontSize: 17, fontWeight: 800, marginBottom: 6 }}>👑 Urjitam Deal Shield Admin Access</h2>
              <p style={{ fontSize: 12.5, color: isLight ? "#64748b" : "#94a3b8", marginBottom: 16 }}>
                Owner accounts (<strong>tohexaoctane@gmail.com</strong> and <strong>info@urjitamgroup.com</strong>) hold permanent full access. Additional admins can be added or removed with confirmation.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 18 }}>
                {adminList.map((adm) => (
                  <div key={adm.email} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", borderRadius: 10, background: isLight ? "#f8fafc" : "#081024", border: `1px solid ${isLight ? "#cbd5e1" : "#23386b"}` }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>{adm.name}</div>
                      <div style={{ fontSize: 12, color: adm.isOwner ? "#10b981" : isLight ? "#475569" : "#94a3b8" }}>
                        {adm.email} {adm.isOwner ? "• Master Owner (Protected)" : "• Admin"}
                      </div>
                    </div>
                    {!adm.isOwner && (
                      <button type="button" onClick={() => handleRemoveAdminRole(adm)} className="adm-btn adm-btn-danger">
                        Remove Admin
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddAdminRole} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input type="text" required value={newAdminName} onChange={(e) => setNewAdminName(e.target.value)} placeholder="New Admin Name *" className="adm-input" style={{ flex: 1, minWidth: 160 }} />
                <input type="email" required value={newAdminEmail} onChange={(e) => setNewAdminEmail(e.target.value)} placeholder="New Admin Email ID *" className="adm-input" style={{ flex: 1, minWidth: 200 }} />
                <button disabled={savingAdmin} type="submit" className="adm-btn adm-btn-primary">
                  {savingAdmin ? "Adding..." : "+ Grant Admin Access"}
                </button>
              </form>
            </div>
          )}

          {mainTab === "logs" && (
            <div className="adm-card">
              <h2 style={{ fontSize: 17, fontWeight: 800, marginBottom: 12 }}>🕵️ Silent Admin Activity &amp; Archived Backups</h2>
              {silentLogs.length === 0 ? (
                <div style={{ fontSize: 13, color: isLight ? "#64748b" : "#94a3b8" }}>No silent logs recorded yet.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {silentLogs.map((log) => (
                    <div key={log.id} style={{ background: isLight ? "#f8fafc" : "#081024", border: `1px solid ${isLight ? "#cbd5e1" : "#23386b"}`, borderRadius: 10, padding: "11px 14px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700, color: "#3b82f6", marginBottom: 4 }}>
                        <span>[{log.action}] {log.dealTitle} ({log.dealId})</span>
                        <span>{formatDateTime(log.timestamp || log.created_at)}</span>
                      </div>
                      <div style={{ fontSize: 13 }}>{log.details}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
// === SECTION: ADMIN DEAL ROOMS LIST & TWO-TAB INSPECTOR ===
          {mainTab === "rooms" && (
            <div style={{ display: "grid", gridTemplateColumns: selectedDeal ? "1fr 1.15fr" : "1fr", gap: 18, alignItems: "start" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {loadingDeals ? (
                  <div className="adm-card">Loading Deal Rooms...</div>
                ) : filteredDeals.length === 0 ? (
                  <div className="adm-card">No matching Deal Rooms found.</div>
                ) : (
                  filteredDeals.map((d) => (
                    <div key={d.id} className="adm-card" style={{ border: selectedDeal?.id === d.id ? "2px solid #2563eb" : undefined, padding: "16px 18px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <h3 style={{ fontSize: 16, fontWeight: 800 }}>{getRoomTitle(d)}</h3>
                            <span style={{ fontSize: 10.5, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: (d.status || "active") === "active" ? "rgba(16,185,129,0.18)" : "rgba(239,68,68,0.18)", color: (d.status || "active") === "active" ? "#10b981" : "#ef4444" }}>
                              {String(d.status || "active").toUpperCase()}
                            </span>
                          </div>
                          <div style={{ fontSize: 12, color: isLight ? "#475569" : "#94a3b8", marginTop: 6, lineHeight: 1.6 }}>
                            <div><strong>Room ID:</strong> {d.id} &nbsp;•&nbsp; <strong>Created On:</strong> {formatDateTime(d.created_at)}</div>
                            <div>
                              <strong style={{ color: "#10b981" }}>Party A:</strong> {d.customer_name} (<span style={{ color: "#10b981", fontWeight: 600 }}>{d.customer_email}</span>)
                            </div>
                            <div>
                              <strong style={{ color: "#10b981" }}>Party B:</strong> {d.party_b_name} (<span style={{ color: "#10b981", fontWeight: 600 }}>{d.party_b_email}</span>)
                            </div>
                          </div>
                        </div>

                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button type="button" onClick={() => openRoomInspector(d)} className="adm-btn adm-btn-primary">
                            Manage Room
                          </button>
                          <a href={`/?room=${d.id}`} className="adm-btn">
                            Enter Chat ↗
                          </a>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {selectedDeal && (
                <div className="adm-card" style={{ position: "sticky", top: 18 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <div>
                      <h2 style={{ fontSize: 17, fontWeight: 800 }}>{getRoomTitle(selectedDeal)}</h2>
                      <div style={{ fontSize: 11.5, color: isLight ? "#64748b" : "#94a3b8" }}>
                        ID: {selectedDeal.id} • Created On: {formatDateTime(selectedDeal.created_at)}
                      </div>
                    </div>
                    <button type="button" onClick={() => setSelectedDeal(null)} className="adm-btn" style={{ padding: "4px 9px" }}>✕</button>
                  </div>

                  <div style={{ display: "flex", gap: 8, marginBottom: 12, borderBottom: `1px solid ${isLight ? "#e2e8f0" : "#23386b"}`, paddingBottom: 10 }}>
                    <button type="button" onClick={() => setInspectorTab("quick")} className={`adm-btn ${inspectorTab === "quick" ? "adm-btn-primary" : ""}`}>
                      ⚡ Quick Actions
                    </button>
                    <button type="button" onClick={() => setInspectorTab("confirm")} className={`adm-btn ${inspectorTab === "confirm" ? "adm-btn-primary" : ""}`}>
                      🛡️ Confirmations
                    </button>
                  </div>

                  {inspectorTab === "quick" ? (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
                      <button type="button" onClick={() => downloadReadOnlyChatupFile(selectedDeal, roomMessages)} className="adm-btn adm-btn-primary">
                        🔒 Download Chatup Backup
                      </button>
                      <a href={`/?room=${selectedDeal.id}`} className="adm-btn">
                        💬 Connect in Live Room ↗
                      </a>
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14, padding: 10, borderRadius: 10, background: isLight ? "#fef2f2" : "#24121b", border: "1px solid rgba(239,68,68,0.4)" }}>
                      {(selectedDeal.status || "active") !== "closed" && (
                        <button type="button" onClick={() => handleCloseRoomWithAutoBackup(selectedDeal)} className="adm-btn">
                          🔒 Close Deal &amp; Save DB Backup
                        </button>
                      )}
                      <button type="button" onClick={() => handleDeleteDealConfirm(selectedDeal)} className="adm-btn adm-btn-danger">
                        🗑️ Delete Room (Admin Only)
                      </button>
                    </div>
                  )}
// === SECTION: ADMIN PARTICIPANTS, TRANSCRIPT & CREATE ROOM MODAL ===
                  <div style={{ borderTop: `1px solid ${isLight ? "#e2e8f0" : "#23386b"}`, paddingTop: 12, marginBottom: 14 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 800, marginBottom: 8 }}>👥 Participants &amp; Green Primary Emails</div>
                    <div style={{ fontSize: 12, marginBottom: 4 }}>
                      • <strong style={{ color: "#10b981" }}>Party A:</strong> {selectedDeal.customer_name} (<span style={{ color: "#10b981", fontWeight: 700 }}>{selectedDeal.customer_email}</span>)
                    </div>
                    <div style={{ fontSize: 12, marginBottom: 8 }}>
                      • <strong style={{ color: "#10b981" }}>Party B:</strong> {selectedDeal.party_b_name} (<span style={{ color: "#10b981", fontWeight: 700 }}>{selectedDeal.party_b_email}</span>)
                    </div>

                    {(Array.isArray(selectedDeal.participants) ? selectedDeal.participants : []).map((p, i) => (
                      <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, padding: "5px 8px", background: isLight ? "#f8fafc" : "#081024", borderRadius: 7, marginBottom: 5 }}>
                        <span>• {p.name} ({p.email}) — <em>Added by {p.addedBy || "Admin"}</em></span>
                        <button type="button" onClick={() => handleAdminRemoveMember(p.email, p.name)} style={{ background: "none", border: "none", color: "#ef4444", fontWeight: 700, cursor: "pointer", fontSize: 11 }}>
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

                  <div style={{ borderTop: `1px solid ${isLight ? "#e2e8f0" : "#23386b"}`, paddingTop: 12 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 800, marginBottom: 8 }}>💬 Live Audit Transcript</div>
                    <div style={{ maxHeight: 240, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
                      {loadingMsgs ? (
                        <div style={{ fontSize: 12 }}>Loading messages...</div>
                      ) : (
                        roomMessages
                          .filter((m) => {
                            const raw = String(m.content || "");
                            return m.sender_role !== "AdminSilentLog" && !raw.startsWith("[PIN_MSG]") && !raw.startsWith("[UNPIN_MSG]") && !raw.startsWith("[TC_ACCEPT]") && !raw.startsWith("[CLOSE_REQ]") && !raw.startsWith("[TICKET_SOLVED]");
                          })
                          .map((m) => {
                            const { replyTo, body } = parseMessagePayload(m.content);
                            return (
                              <div key={m.id} style={{ background: isLight ? "#f8fafc" : "#081024", border: `1px solid ${isLight ? "#e2e8f0" : "#23386b"}`, borderRadius: 9, padding: "8px 10px", fontSize: 12 }}>
                                <div style={{ fontSize: 10.5, color: isLight ? "#64748b" : "#94a3b8", marginBottom: 3 }}>
                                  <strong>{m.sender_name || "User"}</strong> ({m.sender_role}) &lt;{m.sender_email || "N/A"}&gt; • {formatDateTime(m.created_at)}
                                </div>
                                {replyTo && <div style={{ fontSize: 11, color: "#3b82f6", marginBottom: 3 }}>↩ Replying to {replyTo.sender}: {replyTo.snippet}</div>}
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
          <div onClick={() => setCreateModalOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}>
            <div onClick={(e) => e.stopPropagation()} className="adm-card" style={{ width: "100%", maxWidth: 460 }}>
              <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 12 }}>🛡️ Create New Deal Room</h3>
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
