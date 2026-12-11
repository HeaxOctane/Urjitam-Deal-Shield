"use client";

export const dynamic = "force-dynamic";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://" + "ffqihfqovtvkhplihurh" + ".supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmcWloZnFvdnR2a2hwbGlodXJoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MjQ0NzcsImV4cCI6MjExMjIwMDQ3N30.O6As4Z60FWyH3MJPVxMY12jLs47CmoVqsYbuARsMK_o";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const OWNER_ADMINS = ["info@urjitamgroup.com", "tohexaoctane@gmail.com"];
const ALLOWED_EMAIL_DOMAINS = [
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com",
  "yahoo.com", "yahoo.co.in", "icloud.com", "me.com", "proton.me", "protonmail.com",
  "zoho.com", "zohomail.in", "urjitamgroup.com"
];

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

function isAuthenticEmail(emailStr) {
  const clean = String(emailStr || "").trim().toLowerCase();
  const parts = clean.split("@");
  if (parts.length !== 2 || parts[0].length < 2) return false;
  const domain = parts[1];
  if (!domain.includes(".") || domain.endsWith(".")) return false;
  return ALLOWED_EMAIL_DOMAINS.includes(domain) || domain.split(".").pop().length >= 2;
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

function AttachmentIcon({ size = 15 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: "inline-block", verticalAlign: "middle", flexShrink: 0 }}
    >
      <path d="M10 9.5v6a2 2 0 0 0 4 0V7a4 4 0 0 0-8 0v8.5a6 6 0 0 0 12 0V9.5" />
    </svg>
  );
}

export default function DealRoomWorkspace() {
  const [theme, setTheme] = useState("light");
  const [userEmail, setUserEmail] = useState("");
  const [loginInput, setLoginInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [myDeals, setMyDeals] = useState([]);
  const [activeDeal, setActiveDeal] = useState(null);
  const [roomsDrawerOpen, setRoomsDrawerOpen] = useState(false);
  const [linkCopiedFlag, setLinkCopiedFlag] = useState(false);
  const [messages, setMessages] = useState([]);
  const [loadingDeals, setLoadingDeals] = useState(true);
  const [loadingChat, setLoadingChat] = useState(false);
  const [msgText, setMsgText] = useState("");
  const [replyTarget, setReplyTarget] = useState(null);
  const [queuedFiles, setQueuedFiles] = useState([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [invitingMember, setInvitingMember] = useState(false);

  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [ticketCompany, setTicketCompany] = useState("");
  const [ticketPhone, setTicketPhone] = useState("");
  const [ticketQuery, setTicketQuery] = useState("");
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [solvedPopupText, setSolvedPopupText] = useState("");
  const [backupConfirmOpen, setBackupConfirmOpen] = useState(false);
  const [showInviteBanner, setShowInviteBanner] = useState(false);

  const chatBottomRef = useRef(null);
  const fileInputRef = useRef(null);
  const seenSolvedRef = useRef(new Set());
  useEffect(() => {
    const savedTheme = localStorage.getItem("ds_theme_mode");
    if (savedTheme === "light" || savedTheme === "dark") setTheme(savedTheme);

    if (localStorage.getItem("ds_just_created_room") === "1") {
      setShowInviteBanner(true);
      localStorage.removeItem("ds_just_created_room");
    }

    const savedEmail = (localStorage.getItem("ds_verified_email") || "").trim().toLowerCase();
    if (savedEmail) {
      initializeVerifiedSession(savedEmail);
    } else {
      setLoadingDeals(false);
    }
  }, []);

  const toggleTheme = (next) => {
    setTheme(next);
    localStorage.setItem("ds_theme_mode", next);
  };

  const initializeVerifiedSession = async (cleanEmail) => {
    setLoadingDeals(true);
    setUserEmail(cleanEmail);
    localStorage.setItem("ds_verified_email", cleanEmail);

    let adminFlag = OWNER_ADMINS.includes(cleanEmail);
    if (!adminFlag) {
      const { data: obs } = await supabase.from("observer_team").select("email").eq("email", cleanEmail);
      if (obs && obs.length > 0) adminFlag = true;
    }
    setIsAdminUser(adminFlag);
    const { data: dealsData } = await supabase.from("deals").select("*").order("created_at", { ascending: false });
    const accessible = (dealsData || []).filter((d) => {
      if (String(d.status || "active").trim().toLowerCase() === "closed") return false;
      if (adminFlag) return true;
      const pA = String(d.customer_email || "").trim().toLowerCase();
      const pB = String(d.party_b_email || "").trim().toLowerCase();
      const allowed = Array.isArray(d.allowed_emails) ? d.allowed_emails.map((x) => String(x).toLowerCase()) : [];
      const parts = Array.isArray(d.participants) ? d.participants.map((p) => String(p.email || "").toLowerCase()) : [];
      return pA === cleanEmail || pB === cleanEmail || allowed.includes(cleanEmail) || parts.includes(cleanEmail);
    });
    setMyDeals(accessible);
    setLoadingDeals(false);

    const urlRoomId = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("room") : null;
    const initialRoom = (urlRoomId && accessible.find((r) => String(r.id) === String(urlRoomId))) || accessible[0] || null;
    if (initialRoom) {
      selectAndLoadRoom(initialRoom);
    }
  };

  const handleVerifiedEmailLogin = async (e) => {
    e.preventDefault();
    const clean = loginInput.trim().toLowerCase();
    if (!isAuthenticEmail(clean)) {
      setLoginError("Please enter a valid, authentic email address (e.g. Gmail, Outlook, or business domain).");
      return;
    }
    setLoginError("");
    await initializeVerifiedSession(clean);
  };

  const handleLogout = () => {
    localStorage.removeItem("ds_verified_email");
    setUserEmail("");
    setMyDeals([]);
    setActiveDeal(null);
    setMessages([]);
  };
  const selectAndLoadRoom = async (dealObj) => {
    setActiveDeal(dealObj);
    setRoomsDrawerOpen(false);
    setLoadingChat(true);
    const { data: msgs } = await supabase
      .from("messages")
      .select("*")
      .eq("deal_id", dealObj.id)
      .order("created_at", { ascending: true });

    const list = msgs || [];
    const hasGreeting = list.some((m) => String(m.content || "").includes("Welcome to") && m.sender_role === "System");
    if (!hasGreeting && (dealObj.status || "active") === "active") {
      const title = getRoomTitle(dealObj);
      const { data: insertedGreet } = await supabase
        .from("messages")
        .insert({
          deal_id: dealObj.id,
          sender_role: "System",
          sender_name: "Urjitam Deal Shield Team",
          sender_email: "info@urjitamgroup.com",
          content: `🛡️ Welcome to "${title}"! Greetings from Urjitam Deal Shield Team.\n\nImportant Notes:\n• All messages, quotations, and uploaded files are permanently timestamped and audited.\n• Both Party A (${dealObj.customer_name || "Party A"}) and Party B (${dealObj.party_b_name || "Party B"}) must review and accept the Deal Terms & Conditions before chat begins.`
        })
        .select();
      if (insertedGreet?.[0]) list.push(insertedGreet[0]);
    }

    list.forEach((m) => {
      const c = String(m.content || "");
      if (c.startsWith("[TICKET_SOLVED]")) seenSolvedRef.current.add(String(m.id));
    });

    setMessages(list);
    setLoadingChat(false);
    setTimeout(() => chatBottomRef.current?.scrollIntoView({ behavior: "smooth" }), 120);
  };

  useEffect(() => {
    if (!activeDeal?.id) return;
    const channel = supabase
      .channel(`room_${activeDeal.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `deal_id=eq.${activeDeal.id}` }, (payload) => {
        const newMsg = payload.new;
        setMessages((prev) => (prev.some((x) => x.id === newMsg.id) ? prev : [...prev, newMsg]));
        const raw = String(newMsg.content || "");
        if (raw.startsWith("[TICKET_SOLVED]") && !seenSolvedRef.current.has(String(newMsg.id))) {
          seenSolvedRef.current.add(String(newMsg.id));
          setSolvedPopupText("Your query has been solved by Urjitam Deal Shield.");
        }
        setTimeout(() => chatBottomRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "deals", filter: `id=eq.${activeDeal.id}` }, (payload) => {
        setActiveDeal(payload.new);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeDeal?.id]);

  const getCurrentUserRoleInfo = (dealObj) => {
    if (!dealObj || !userEmail) return { role: "Member", name: userEmail };
    const clean = userEmail.toLowerCase();
    if (isAdminUser) return { role: "Urjitam Admin", name: "Urjitam Deal Shield Team" };
    if (String(dealObj.customer_email || "").trim().toLowerCase() === clean) {
      return { role: "Party A", name: dealObj.customer_name || "Party A" };
    }
    if (String(dealObj.party_b_email || "").trim().toLowerCase() === clean) {
      return { role: "Party B", name: dealObj.party_b_name || "Party B" };
    }
    const foundPart = (Array.isArray(dealObj.participants) ? dealObj.participants : []).find(
      (p) => String(p.email || "").trim().toLowerCase() === clean
    );
    return { role: "Member", name: foundPart?.name || clean.split("@")[0] };
  };

  const getTermsStatus = (dealObj, msgList) => {
    let pAAccepted = Boolean(dealObj?.party_a_tc_accepted);
    let pBAccepted = Boolean(dealObj?.party_b_tc_accepted);
    for (const m of msgList || []) {
      const raw = String(m.content || "");
      if (raw.startsWith("[TC_ACCEPT]")) {
        try {
          const p = JSON.parse(raw.slice(11));
          if (p.role === "Party A") pAAccepted = true;
          if (p.role === "Party B") pBAccepted = true;
        } catch {}
      }
    }
    return { pAAccepted, pBAccepted, bothAccepted: pAAccepted && pBAccepted };
  };

  const getCloseAgreementStatus = (msgList) => {
    let pAConfirmed = false;
    let pBConfirmed = false;
    for (const m of msgList || []) {
      const raw = String(m.content || "");
      if (raw.startsWith("[CLOSE_REQ]")) {
        try {
          const p = JSON.parse(raw.slice(11));
          if (p.role === "Party A") pAConfirmed = true;
          if (p.role === "Party B") pBConfirmed = true;
        } catch {}
      }
    }
    return { pAConfirmed, pBConfirmed };
  };

  const handleAcceptTerms = async () => {
    if (!activeDeal) return;
    const { role, name } = getCurrentUserRoleInfo(activeDeal);
    if (role !== "Party A" && role !== "Party B") {
      alert("Only Primary Party A or Party B can sign the Deal Terms & Conditions.");
      return;
    }

    const updateCol = role === "Party A" ? { party_a_tc_accepted: true } : { party_b_tc_accepted: true };
    await supabase.from("deals").update(updateCol).eq("id", activeDeal.id);
    await supabase.from("messages").insert([
      {
        deal_id: activeDeal.id,
        sender_role: "System",
        sender_name: name,
        sender_email: userEmail,
        content: `[TC_ACCEPT]${JSON.stringify({ role, email: userEmail, at: new Date().toISOString() })}`
      },
      {
        deal_id: activeDeal.id,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield Team",
        sender_email: userEmail,
        content: `✅ ${name} (${role}) has accepted the Urjitam Deal Shield Terms & Conditions.`
      }
    ]);
    setActiveDeal({ ...activeDeal, ...updateCol });
  };
  const handleRequestOrConfirmClose = async () => {
    if (!activeDeal) return;
    const { role, name } = getCurrentUserRoleInfo(activeDeal);
    if (role !== "Party A" && role !== "Party B") {
      alert("Mutual Deal Room closure requires confirmation from both Party A and Party B.");
      return;
    }

    const { pAConfirmed, pBConfirmed } = getCloseAgreementStatus(messages);
    const alreadyMine = (role === "Party A" && pAConfirmed) || (role === "Party B" && pBConfirmed);
    if (alreadyMine) {
      alert("You have already confirmed closing this Deal Room. Waiting for the other party to confirm.");
      return;
    }

    const willBothConfirm = (role === "Party A" && pBConfirmed) || (role === "Party B" && pAConfirmed);
    if (!window.confirm(willBothConfirm
      ? "Both parties have agreed! Confirm closing this Deal Room permanently?"
      : "Request to close this Deal Room? The room will close once the other party also confirms."
    )) return;

    await supabase.from("messages").insert([
      {
        deal_id: activeDeal.id,
        sender_role: "System",
        sender_name: name,
        sender_email: userEmail,
        content: `[CLOSE_REQ]${JSON.stringify({ role, email: userEmail, at: new Date().toISOString() })}`
      },
      {
        deal_id: activeDeal.id,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield Team",
        sender_email: userEmail,
        content: willBothConfirm
          ? `🔒 Both Party A and Party B have confirmed closure. Deal Room "${getRoomTitle(activeDeal)}" is now CLOSED and archived.`
          : `🤝 ${name} (${role}) has requested to close this Deal Room. Waiting for the counterparty to confirm.`
      }
    ]);
    if (willBothConfirm) {
      await supabase.from("deals").update({ status: "closed" }).eq("id", activeDeal.id);
      setActiveDeal({ ...activeDeal, status: "closed" });
      setMyDeals((prev) => prev.filter((item) => item.id !== activeDeal.id));
    }
  };

  const handleInviteMember = async (e) => {
    e.preventDefault();
    if (!activeDeal || !inviteName.trim() || !inviteEmail.trim()) return;
    const cleanEmail = inviteEmail.trim().toLowerCase();
    const cleanName = inviteName.trim();

    if (!isAuthenticEmail(cleanEmail)) {
      alert("Please enter an authentic, valid email address to invite a party member.");
      return;
    }

    const { role } = getCurrentUserRoleInfo(activeDeal);
    if (role !== "Party A" && role !== "Party B" && !isAdminUser) {
      alert("Only Party A, Party B, or Urjitam Admin can invite additional party members.");
      return;
    }

    setInvitingMember(true);
    const existing = Array.isArray(activeDeal.participants) ? activeDeal.participants : [];
    if (
      String(activeDeal.customer_email || "").toLowerCase() === cleanEmail ||
      String(activeDeal.party_b_email || "").toLowerCase() === cleanEmail ||
      existing.some((p) => String(p.email || "").toLowerCase() === cleanEmail)
    ) {
      alert("This email ID is already added to this Deal Room.");
      setInvitingMember(false);
      return;
    }

    const updatedParts = [...existing, { name: cleanName, email: cleanEmail, role: "Member", addedBy: role }];
    const existingAllowed = Array.isArray(activeDeal.allowed_emails) ? activeDeal.allowed_emails : [];
    const updatedAllowed = existingAllowed.includes(cleanEmail) ? existingAllowed : [...existingAllowed, cleanEmail];

    const { error } = await supabase
      .from("deals")
      .update({ participants: updatedParts, allowed_emails: updatedAllowed })
      .eq("id", activeDeal.id);

    if (!error) {
      await supabase.from("messages").insert({
        deal_id: activeDeal.id,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield Team",
        sender_email: userEmail,
        content: `👥 ${cleanName} (${cleanEmail}) has been invited to the Deal Room by ${role}.`
      });
      setActiveDeal({ ...activeDeal, participants: updatedParts, allowed_emails: updatedAllowed });
      setInviteName("");
      setInviteEmail("");
      setInviteModalOpen(false);
    }
    setInvitingMember(false);
  };
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!activeDeal || !msgText.trim() || sendingMsg) return;
    if ((activeDeal.status || "active") !== "active") {
      alert("This Deal Room is closed or awaiting payment.");
      return;
    }

    const terms = getTermsStatus(activeDeal, messages);
    if (!terms.bothAccepted && !isAdminUser) {
      alert("Both Party A and Party B must accept the Deal Terms & Conditions before sending messages.");
      return;
    }

    setSendingMsg(true);
    const { role, name } = getCurrentUserRoleInfo(activeDeal);
    let payloadText = msgText.trim();
    if (replyTarget) {
      payloadText = `[REPLY_JSON]${JSON.stringify({
        id: replyTarget.id,
        sender: replyTarget.sender,
        snippet: replyTarget.snippet
      })}\n${payloadText}`;
    }

    await supabase.from("messages").insert({
      deal_id: activeDeal.id,
      sender_role: role,
      sender_name: name,
      sender_email: userEmail,
      content: payloadText
    });

    setMsgText("");
    setReplyTarget(null);
    setSendingMsg(false);
  };

  const handleFileUpload = (e) => {
    const picked = Array.from(e.target.files || []);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (picked.length === 0 || !activeDeal) return;

    if ((activeDeal.status || "active") !== "active") {
      alert("Cannot upload files to a closed Deal Room.");
      return;
    }

    const terms = getTermsStatus(activeDeal, messages);
    if (!terms.bothAccepted && !isAdminUser) {
      alert("Both parties must accept Deal Terms & Conditions before uploading files.");
      return;
    }

    const combined = [...queuedFiles, ...picked];
    if (combined.length > 5) {
      alert("You can share up to 5 attachments at a time.");
      setQueuedFiles(combined.slice(0, 5));
      return;
    }
    setQueuedFiles(combined);
  };

  const handleSendQueuedFiles = async () => {
    if (queuedFiles.length === 0 || !activeDeal || uploadingFile) return;
    setUploadingFile(true);
    const { role, name } = getCurrentUserRoleInfo(activeDeal);

    for (let i = 0; i < queuedFiles.length; i++) {
      const file = queuedFiles[i];
      const safeName = `${Date.now()}_${i}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const filePath = `${activeDeal.id}/${safeName}`;

      const { error: uploadErr } = await supabase.storage.from("deal-files").upload(filePath, file);
      if (uploadErr) {
        alert(`Upload failed for "${file.name}": ${uploadErr.message}`);
        continue;
      }

      const { data: pubData } = supabase.storage.from("deal-files").getPublicUrl(filePath);
      const publicUrl = pubData?.publicUrl || "";

      await supabase.from("messages").insert({
        deal_id: activeDeal.id,
        sender_role: role,
        sender_name: name,
        sender_email: userEmail,
        content: `Shared media/document: ${file.name}`,
        file_name: file.name,
        file_url: publicUrl
      });
    }

    setQueuedFiles([]);
    setUploadingFile(false);
  };

  const handleTogglePin = async (msgObj, currentlyPinned) => {
    if (!activeDeal) return;
    const { name } = getCurrentUserRoleInfo(activeDeal);
    const tag = currentlyPinned ? `[UNPIN_MSG]${msgObj.id}` : `[PIN_MSG]${msgObj.id}`;
    await supabase.from("messages").insert({
      deal_id: activeDeal.id,
      sender_role: "System",
      sender_name: name,
      sender_email: userEmail,
      content: tag
    });
  };
  const handleRaiseTicket = async (e) => {
    e.preventDefault();
    if (!activeDeal || !ticketQuery.trim()) return;
    setSubmittingTicket(true);

    const { role, name } = getCurrentUserRoleInfo(activeDeal);
    const ticketBody = [
      "[SUPPORT TICKET]",
      `Company: ${ticketCompany.trim() || "Not Specified"}`,
      `Raised By: ${name}`,
      `Role: ${role}`,
      `Phone: ${ticketPhone.trim() || "Not Provided"}`,
      `Email: ${userEmail}`,
      `Query: ${ticketQuery.trim()}`
    ].join("\n");

    await supabase.from("messages").insert({
      deal_id: activeDeal.id,
      sender_role: role,
      sender_name: name,
      sender_email: userEmail,
      content: ticketBody
    });

    setTicketCompany("");
    setTicketPhone("");
    setTicketQuery("");
    setTicketModalOpen(false);
    setSubmittingTicket(false);
  };
  const getRoomShareDetails = () => {
    if (!activeDeal) return { url: "", title: "", text: "" };
    const url = `${window.location.origin}/?room=${activeDeal.id}`;
    const title = `Urjitam Deal Shield — ${getRoomTitle(activeDeal)}`;
    const text = `Join our protected Deal Room "${getRoomTitle(activeDeal)}" (Room ID: ${activeDeal.id}) on Urjitam Deal Shield:\n${url}`;
    return { url, title, text };
  };

  const handleCopyRoomLink = async () => {
    const { url } = getRoomShareDetails();
    if (!url) return;
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      setLinkCopiedFlag(true);
      setTimeout(() => setLinkCopiedFlag(false), 2500);
    } else {
      window.prompt("Copy this Deal Room link:", url);
    }
  };

  const handleNativeShare = async () => {
    const { url, title, text } = getRoomShareDetails();
    if (!url) return;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text, url });
      } catch {}
    } else {
      await handleCopyRoomLink();
    }
  };
  const handleDownloadChatup = () => {
    if (!activeDeal) return;
    const stamp = formatDateTime(new Date().toISOString());
    const visible = messages.filter((m) => {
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
      `Downloaded By: ${userEmail} on ${stamp}`,
      "====================================================================",
      `Project Name: ${getRoomTitle(activeDeal)}`,
      `Room ID: ${activeDeal.id}`,
      `Created On: ${formatDateTime(activeDeal.created_at)}`,
      `Party A: ${activeDeal.customer_name} <${activeDeal.customer_email}>`,
      `Party B: ${activeDeal.party_b_name} <${activeDeal.party_b_email}>`,
      "--------------------------------------------------------------------",
      ""
    ];

    visible.forEach((m) => {
      const { replyTo, body } = parseMessagePayload(m.content);
      lines.push(`[${formatDateTime(m.created_at)}] ${m.sender_name || "User"} (${m.sender_role}) <${m.sender_email || "N/A"}>:`);
      if (replyTo) lines.push(`   -> Replying to ${replyTo.sender}: ${replyTo.snippet}`);
      lines.push(`   ${body}`);
      if (m.file_name) lines.push(`   [Attachment: ${m.file_name} -> ${m.file_url || ""}]`);
      lines.push("");
    });

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Chatup_${getRoomTitle(activeDeal).replace(/[^a-zA-Z0-9_-]/g, "_")}_READ_ONLY.txt`;
    a.click();
  };

  const isLight = theme === "light";

  const WORKSPACE_STYLES = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; max-width: 100vw; overflow-x: hidden; background: ${isLight ? "#f4f7fc" : "#070f24"}; color: ${isLight ? "#0f172a" : "#e2e8f0"}; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; }
    .ds-shell { min-height: 100dvh; display: flex; flex-direction: column; width: 100%; }
    .ds-header { background: linear-gradient(135deg, #0a1f44 0%, #1d4ed8 68%, #0284c7 100%); color: #ffffff; padding: 12px 18px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; box-shadow: 0 8px 24px rgba(2, 8, 23, 0.35); position: sticky; top: 0; z-index: 40; }
    .ds-pill { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #e0f2fe; background: rgba(255, 255, 255, 0.16); border: 1px solid rgba(255, 255, 255, 0.32); padding: 4px 10px; border-radius: 999px; }
        .ds-layout { max-width: 1120px; width: 100%; margin: 14px auto; padding: 0 12px; display: block; flex: 1; }
    .ds-card { background: ${isLight ? "#ffffff" : "#0f1b38"}; border: 1px solid ${isLight ? "#cbd8f5" : "#23386b"}; border-radius: 16px; padding: 16px; box-shadow: ${isLight ? "0 10px 28px rgba(15, 23, 42, 0.05)" : "0 14px 36px rgba(2, 6, 23, 0.5)"}; min-width: 0; }
    .ds-drawer-backdrop { position: fixed; inset: 0; background: rgba(2, 6, 23, 0.68); z-index: 9500; display: flex; }
    .ds-drawer-panel { width: 100%; max-width: 340px; height: 100dvh; background: ${isLight ? "#ffffff" : "#0f1b38"}; border-right: 1px solid ${isLight ? "#cbd8f5" : "#23386b"}; padding: 18px; display: flex; flex-direction: column; gap: 10px; overflow-y: auto; box-shadow: 12px 0 32px rgba(2, 6, 23, 0.45); }
    .ds-chat-panel { display: flex; flex-direction: column; gap: 10px; min-height: calc(100dvh - 104px); max-height: calc(100dvh - 104px); }
    .ds-feed { flex: 1; min-height: 220px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding: 6px 4px; }
    .ds-msg-bubble { max-width: 78%; border-radius: 13px; padding: 10px 13px; font-size: 13px; word-break: break-word; overflow-wrap: anywhere; }
    .ds-composer { display: flex; gap: 8px; align-items: center; padding-top: 8px; border-top: 1px solid ${isLight ? "#e2e8f0" : "#23386b"}; }
    .ds-input { width: 100%; min-width: 0; background: ${isLight ? "#f8fafc" : "#081024"}; border: 1.5px solid ${isLight ? "#cbd5e1" : "#2c447a"}; color: ${isLight ? "#0f172a" : "#f8fafc"}; padding: 10px 13px; border-radius: 10px; font-size: 14px; outline: none; }
    .ds-input:focus { border-color: #2563eb; }
    .ds-btn { background: ${isLight ? "#f1f5f9" : "#16264d"}; border: 1px solid ${isLight ? "#cbd5e1" : "#2c447a"}; color: ${isLight ? "#0f172a" : "#e2e8f0"}; padding: 7px 11px; border-radius: 9px; font-size: 12px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 5px; text-decoration: none; white-space: nowrap; flex-shrink: 0; }
    .ds-btn:hover { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .ds-btn-primary { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .ds-btn-header { background: rgba(255, 255, 255, 0.16); border: 1px solid rgba(255, 255, 255, 0.3); color: #ffffff; padding: 6px 11px; border-radius: 9px; font-size: 12px; font-weight: 700; cursor: pointer; text-decoration: none; white-space: nowrap; }
    .ds-btn-header:hover { background: rgba(255, 255, 255, 0.26); }
        @media (max-width: 860px) {
      .ds-layout { margin: 8px auto; padding: 0 8px; }
      .ds-chat-panel { min-height: calc(100dvh - 96px); max-height: calc(100dvh - 96px); padding: 12px; border-radius: 13px; }
      .ds-msg-bubble { max-width: 90%; }
      .ds-header { padding: 10px 12px; }
      .ds-composer { flex-wrap: wrap; }
      .ds-composer .ds-input { flex: 1 1 100%; order: 1; }
      .ds-composer .ds-attach-btn { flex: 1; order: 2; }
      .ds-composer .ds-send-btn { flex: 1; order: 3; }
    }
  `;
  if (!userEmail) {
    return (
      <>
        <style>{WORKSPACE_STYLES}</style>
        <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, background: isLight ? "linear-gradient(180deg, #dbeafe 0%, #f1f5f9 100%)" : "radial-gradient(circle at 50% 0%, #173b7a 0%, #07122b 65%)" }}>
          <div className="ds-card" style={{ width: "100%", maxWidth: 440, padding: 24 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <span style={{ fontSize: 11, fontWeight: 800, color: "#2563eb", letterSpacing: "0.06em" }}>🛡️ URJITAM DEAL SHIELD</span>
              <button type="button" onClick={() => toggleTheme(isLight ? "dark" : "light")} className="ds-btn">
                {isLight ? "🌙 Dark" : "☀️ Light"}
              </button>
            </div>
            <h1 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 22, fontWeight: 800, marginBottom: 6 }}>
              Verified Email Access
            </h1>
            <p style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8", marginBottom: 18, lineHeight: 1.5 }}>
              Enter the verified email ID registered with your Deal Room to access your protected conversation and files.
            </p>
            <form onSubmit={handleVerifiedEmailLogin} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <input
                type="email"
                required
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                placeholder="Enter your verified email ID..."
                className="ds-input"
              />
              {loginError && <div style={{ fontSize: 12, color: "#ef4444", fontWeight: 600 }}>{loginError}</div>}
              <button type="submit" className="ds-btn ds-btn-primary" style={{ justifyContent: "center", padding: "12px 16px", fontSize: 14 }}>
                Enter Deal Workspace →
              </button>
            </form>
            <div style={{ marginTop: 18, paddingTop: 14, borderTop: `1px solid ${isLight ? "#e2e8f0" : "#23386b"}`, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, fontSize: 12 }}>
              <a href="/new" style={{ color: "#2563eb", fontWeight: 700, textDecoration: "none" }}>+ Create New Deal Room</a>
              <a href="/terms" target="_blank" rel="noreferrer" style={{ color: isLight ? "#64748b" : "#94a3b8", textDecoration: "none" }}>📜 Terms &amp; Conditions</a>
            </div>
          </div>
        </div>
      </>
    );
  }

  const pinnedSet = new Set();
  messages.forEach((m) => {
    const c = String(m.content || "");
    if (c.startsWith("[PIN_MSG]")) pinnedSet.add(c.replace("[PIN_MSG]", "").trim());
    if (c.startsWith("[UNPIN_MSG]")) pinnedSet.delete(c.replace("[UNPIN_MSG]", "").trim());
  });

  const visibleMessages = messages.filter((m) => {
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

  const pinnedMessages = visibleMessages.filter((m) => pinnedSet.has(String(m.id)));
  const currentUserInfo = getCurrentUserRoleInfo(activeDeal);
  const termsStatus = getTermsStatus(activeDeal, messages);
  const closeAgreement = getCloseAgreementStatus(messages);
  const isRoomActive = String(activeDeal?.status || "active").trim().toLowerCase() === "active";

  return (
    <>
      <style>{WORKSPACE_STYLES}</style>
      <div className="ds-shell">
        <div className="ds-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
            <button
              type="button"
              onClick={() => setRoomsDrawerOpen(true)}
              className="ds-btn-header"
              title="Open your active Deal Rooms list"
            >
              ☰ Rooms ({myDeals.length})
            </button>
            <div style={{ minWidth: 0 }}>
              <span className="ds-pill">🛡️ URJITAM DEAL SHIELD</span>
              <h1 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 17, fontWeight: 800, marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {activeDeal ? getRoomTitle(activeDeal) : "Protected Deal Workspace"}
              </h1>
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <a href="/new" className="ds-btn-header">+ New Deal</a>
            {isAdminUser && <a href="/admin" className="ds-btn-header">🛡️ Admin</a>}
            <a href="/terms" target="_blank" rel="noreferrer" className="ds-btn-header">📜 T&amp;C</a>
            <button type="button" onClick={() => toggleTheme(isLight ? "dark" : "light")} className="ds-btn-header">
              {isLight ? "🌙" : "☀️"}
            </button>
            <button type="button" onClick={handleLogout} className="ds-btn-header">Switch Email</button>
          </div>
        </div>
        {roomsDrawerOpen && (
          <div onClick={() => setRoomsDrawerOpen(false)} className="ds-drawer-backdrop">
            <div onClick={(e) => e.stopPropagation()} className="ds-drawer-panel">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 8, borderBottom: `1px solid ${isLight ? "#e2e8f0" : "#23386b"}` }}>
                <div style={{ fontSize: 12, color: isLight ? "#475569" : "#94a3b8", wordBreak: "break-all" }}>
                  Signed in as <strong style={{ color: "#2563eb" }}>{userEmail}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => setRoomsDrawerOpen(false)}
                  className="ds-btn"
                >
                  ✕ Close
                </button>
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 800 }}>Active Deal Rooms ({myDeals.length})</div>
              {loadingDeals ? (
                <div style={{ fontSize: 12.5 }}>Loading rooms...</div>
              ) : myDeals.length === 0 ? (
                <div style={{ fontSize: 12.5, color: isLight ? "#64748b" : "#94a3b8", lineHeight: 1.5 }}>
                  No active Deal Rooms linked to this email. <a href="/new" style={{ color: "#2563eb", fontWeight: 700 }}>Start a new Deal Room →</a>
                </div>
              ) : (
                myDeals.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => selectAndLoadRoom(d)}
                    style={{
                      textAlign: "left",
                      padding: "11px 12px",
                      borderRadius: 11,
                      border: activeDeal?.id === d.id ? "2px solid #2563eb" : `1px solid ${isLight ? "#cbd5e1" : "#23386b"}`,
                      background: activeDeal?.id === d.id ? (isLight ? "#eff6ff" : "#13254c") : (isLight ? "#f8fafc" : "#081024"),
                      color: "inherit",
                      cursor: "pointer"
                    }}
                  >
                    <div style={{ fontSize: 13.5, fontWeight: 800 }}>{getRoomTitle(d)}</div>
                    <div style={{ fontSize: 11, color: isLight ? "#64748b" : "#94a3b8", marginTop: 3 }}>
                      ID: {d.id} • {String(d.status || "active").toUpperCase()}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        <div className="ds-layout">
          {!activeDeal ? (
            <div className="ds-card" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 340 }}>
              <div style={{ textAlign: "center", maxWidth: 400 }}>
                <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>Select or Create a Deal Room</h2>
                <p style={{ fontSize: 13, color: isLight ? "#64748b" : "#94a3b8", marginBottom: 16 }}>
                  Choose a Deal Room from the list or start a new encrypted project room.
                </p>
                <a href="/new" className="ds-btn ds-btn-primary">+ Start New Deal Room</a>
              </div>
            </div>
          ) : (
            <div className="ds-card ds-chat-panel">
              {showInviteBanner && (
                <div style={{ padding: "10px 12px", borderRadius: 12, background: isLight ? "#ecfdf5" : "#0d2e26", border: "1.5px solid #10b981", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: isLight ? "#065f46" : "#a7f3d0" }}>
                    🎉 Deal Room created! Share this link or invite party members to begin.
                  </div>
                                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button type="button" onClick={() => setInviteModalOpen(true)} className="ds-btn ds-btn-primary">+ Invite &amp; Share</button>
                    <button type="button" onClick={() => setShowInviteBanner(false)} className="ds-btn">✕</button>
                  </div>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, paddingBottom: 8, borderBottom: `1px solid ${isLight ? "#e2e8f0" : "#23386b"}` }}>
                <div style={{ fontSize: 11.5, lineHeight: 1.5, minWidth: 0 }}>
                  <div><strong>Room ID:</strong> {activeDeal.id} &nbsp;•&nbsp; <strong>Created:</strong> {formatDateTime(activeDeal.created_at)}</div>
                  <div style={{ wordBreak: "break-word" }}>
                    <strong style={{ color: "#10b981" }}>Party A:</strong> {activeDeal.customer_name} &nbsp;|&nbsp; <strong style={{ color: "#10b981" }}>Party B:</strong> {activeDeal.party_b_name}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <button type="button" onClick={() => setInviteModalOpen(true)} className="ds-btn ds-btn-primary">+ Invite</button>
                  <button type="button" onClick={() => setTicketModalOpen(true)} className="ds-btn">🎫 Ticket</button>
                <button type="button" onClick={() => setBackupConfirmOpen(true)} className="ds-btn">📥 Backup</button>
                  {isRoomActive && (currentUserInfo.role === "Party A" || currentUserInfo.role === "Party B") && (
                    <button type="button" onClick={handleRequestOrConfirmClose} className="ds-btn" style={{ borderColor: "#f59e0b", color: "#f59e0b" }}>
                      {closeAgreement.pAConfirmed || closeAgreement.pBConfirmed ? "🤝 Confirm Close" : "🔒 Close Deal"}
                    </button>
                  )}
                </div>
              </div>

              {!termsStatus.bothAccepted && (
                <div style={{ padding: "10px 12px", borderRadius: 12, background: isLight ? "#eff6ff" : "#13254c", border: "1.5px solid #3b82f6", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <div style={{ fontSize: 12, lineHeight: 1.45 }}>
                    <div style={{ fontWeight: 800, color: isLight ? "#1e3a8a" : "#93c5fd" }}>
                      📜 Terms &amp; Conditions Acceptance Required
                    </div>
                    <div>
                      Party A: <strong>{termsStatus.pAAccepted ? "✓ Accepted" : "⏳ Pending"}</strong> •
                      Party B: <strong>{termsStatus.pBAccepted ? "✓ Accepted" : "⏳ Pending"}</strong> •
                      <a href="/terms" target="_blank" rel="noreferrer" style={{ color: "#2563eb", fontWeight: 700 }}> Read 12 Clauses ↗</a>
                    </div>
                  </div>
                  {((currentUserInfo.role === "Party A" && !termsStatus.pAAccepted) ||
                    (currentUserInfo.role === "Party B" && !termsStatus.pBAccepted)) && (
                    <button type="button" onClick={handleAcceptTerms} className="ds-btn ds-btn-primary">
                      ✓ Accept &amp; Confirm T&amp;C
                    </button>
                  )}
                </div>
              )}

              {pinnedMessages.length > 0 && (
                <div style={{ padding: "7px 10px", borderRadius: 9, background: isLight ? "#fefce8" : "#262110", border: "1px solid #eab308", fontSize: 11.5, display: "flex", alignItems: "center", gap: 6 }}>
                  <strong style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><AttachmentIcon size={14} /> Pinned:</strong>{" "}
                  <span>{pinnedMessages.map((pm) => parseMessagePayload(pm.content).body.slice(0, 70)).join(" • ")}</span>
                </div>
              )}
              <div className="ds-feed">
                {loadingChat ? (
                  <div style={{ fontSize: 13 }}>Loading conversation...</div>
                ) : (
                  visibleMessages.map((m) => {
                    const isMine = String(m.sender_email || "").toLowerCase() === userEmail;
                    const isSystem = m.sender_role === "System";
                    const isPinned = pinnedSet.has(String(m.id));
                    const { replyTo, body } = parseMessagePayload(m.content);
                    const cleanBody = body.replace(/^📎\s*/, "");
                    const isImg = m.file_url && /\.(png|jpe?g|gif|webp)$/i.test(m.file_name || m.file_url);

                    return (
                      <div
                        key={m.id}
                        className="ds-msg-bubble"
                        style={{
                          alignSelf: isSystem ? "center" : isMine ? "flex-end" : "flex-start",
                          maxWidth: isSystem ? "95%" : undefined,
                          background: isSystem
                            ? (isLight ? "#f1f5f9" : "#111f42")
                            : isMine
                            ? "#1d4ed8"
                            : (isLight ? "#f8fafc" : "#0b142b"),
                          color: isMine && !isSystem ? "#ffffff" : "inherit",
                          border: isSystem ? `1px solid ${isLight ? "#cbd5e1" : "#2c447a"}` : `1px solid ${isLight ? "#e2e8f0" : "#23386b"}`
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6, fontSize: 11, opacity: 0.85, marginBottom: 4 }}>
                          <span><strong>{m.sender_name}</strong> ({m.sender_role}) • {formatDateTime(m.created_at)}</span>
                          {!isSystem && (
                            <span style={{ display: "inline-flex", gap: 6 }}>
                              <button
                                type="button"
                                onClick={() => setReplyTarget({ id: m.id, sender: m.sender_name, snippet: cleanBody.slice(0, 60) })}
                                style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", fontSize: 11, fontWeight: 700 }}
                              >
                                ↩ Reply
                              </button>
                              <button
                                type="button"
                                onClick={() => handleTogglePin(m, isPinned)}
                                style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", fontSize: 11, fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 3 }}
                              >
                                {isPinned ? "Unpin" : <><AttachmentIcon size={13} /> Pin</>}
                              </button>
                            </span>
                          )}
                        </div>

                        {replyTo && (
                          <div style={{ fontSize: 11.5, padding: "4px 8px", borderLeft: "3px solid #60a5fa", background: "rgba(0,0,0,0.12)", borderRadius: 5, marginBottom: 6 }}>
                            Replying to <strong>{replyTo.sender}</strong>: {replyTo.snippet}
                          </div>
                        )}

                        <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{cleanBody}</div>

                        {m.file_url && (
                          <div style={{ marginTop: 8 }}>
                            {isImg && (
                              <img src={m.file_url} alt={m.file_name || "Attachment"} style={{ maxWidth: "100%", maxHeight: 220, borderRadius: 8, display: "block", marginBottom: 6 }} />
                            )}
                            <a href={m.file_url} target="_blank" rel="noreferrer" style={{ color: isMine ? "#bfdbfe" : "#2563eb", fontWeight: 700, fontSize: 12, display: "inline-flex", alignItems: "center", gap: 5 }}>
                              <AttachmentIcon size={14} /> Open / Download {m.file_name || "Attachment"} ↗
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={chatBottomRef} />
              </div>
              {replyTarget && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 12px", borderRadius: 8, background: isLight ? "#eff6ff" : "#13254c", fontSize: 12 }}>
                  <span>↩ Replying to <strong>{replyTarget.sender}</strong>: {replyTarget.snippet}</span>
                  <button type="button" onClick={() => setReplyTarget(null)} style={{ background: "none", border: "none", cursor: "pointer", fontWeight: 800, color: "inherit" }}>✕</button>
                </div>
              )}

              {queuedFiles.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "8px 10px", borderRadius: 10, background: isLight ? "#eff6ff" : "#13254c", border: "1px solid #3b82f6", fontSize: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                    <strong style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><AttachmentIcon size={14} /> Selected Attachments ({queuedFiles.length}/5):</strong>
                    <div style={{ display: "flex", gap: 6 }}>
                      {queuedFiles.length < 5 && (
                        <button type="button" onClick={() => fileInputRef.current?.click()} className="ds-btn" style={{ padding: "4px 8px", fontSize: 11 }}>
                          + Add More
                        </button>
                      )}
                      <button type="button" disabled={uploadingFile} onClick={handleSendQueuedFiles} className="ds-btn ds-btn-primary" style={{ padding: "4px 10px", fontSize: 11 }}>
                        {uploadingFile ? "Uploading..." : `Send ${queuedFiles.length} File${queuedFiles.length > 1 ? "s" : ""} →`}
                      </button>
                      <button type="button" disabled={uploadingFile} onClick={() => setQueuedFiles([])} className="ds-btn" style={{ padding: "4px 8px", fontSize: 11 }}>
                        ✕
                      </button>
                    </div>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {queuedFiles.map((f, idx) => (
                      <span key={`${f.name}_${idx}`} style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 8px", borderRadius: 6, background: isLight ? "#ffffff" : "#081024", border: `1px solid ${isLight ? "#cbd5e1" : "#2c447a"}`, fontSize: 11 }}>
                        {f.name}
                        <button type="button" onClick={() => setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))} style={{ background: "none", border: "none", color: "#ef4444", fontWeight: 800, cursor: "pointer" }}>
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {isRoomActive ? (
                <form onSubmit={handleSendMessage} className="ds-composer">
                  <input ref={fileInputRef} type="file" multiple={true} onChange={handleFileUpload} style={{ display: "none" }} />
                  <button
                    type="button"
                    disabled={uploadingFile || queuedFiles.length >= 5}
                    onClick={() => fileInputRef.current?.click()}
                    className="ds-btn ds-attach-btn"
                    title={`Attach files (${queuedFiles.length}/5)`}
                    aria-label="Attach files"
                    style={{ padding: "9px 12px" }}
                  >
                    {uploadingFile ? "⏳" : <AttachmentIcon size={17} />}
                  </button>
                  <input
                    type="text"
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                    placeholder={termsStatus.bothAccepted || isAdminUser ? "Write a timestamped message..." : "Accept Terms & Conditions above to unlock chat..."}
                    className="ds-input"
                  />
                  <button disabled={sendingMsg} type="submit" className="ds-btn ds-btn-primary ds-send-btn">
                    {sendingMsg ? "Sending..." : "Send →"}
                  </button>
                </form>
              ) : (
                <div style={{ padding: 12, borderRadius: 10, textAlign: "center", fontSize: 13, fontWeight: 700, background: isLight ? "#fef2f2" : "#24121b", color: "#ef4444" }}>
                  🔒 This Deal Room is CLOSED. Read-only mode active.
                </div>
              )}
            </div>
          )}
        </div>
        {inviteModalOpen && activeDeal && (
          <div onClick={() => setInviteModalOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.78)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}>
            <div onClick={(e) => e.stopPropagation()} className="ds-card" style={{ width: "100%", maxWidth: 450, display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ fontSize: 17, fontWeight: 800 }}>🔗 Share &amp; Invite to Deal Room</h3>
                <button type="button" onClick={() => setInviteModalOpen(false)} className="ds-btn" style={{ padding: "4px 8px" }}>✕</button>
              </div>

              <div style={{ padding: 12, borderRadius: 12, background: isLight ? "#f8fafc" : "#081024", border: `1px solid ${isLight ? "#cbd5e1" : "#2c447a"}`, display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: isLight ? "#475569" : "#94a3b8" }}>
                  Share Deal Room Link
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    type="text"
                    readOnly
                    value={getRoomShareDetails().url}
                    className="ds-input"
                    style={{ fontSize: 12, padding: "8px 10px" }}
                  />
                  <button type="button" onClick={handleCopyRoomLink} className="ds-btn ds-btn-primary">
                    {linkCopiedFlag ? "✓ Copied!" : "📋 Copy"}
                  </button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 }}>
                  <button type="button" onClick={handleNativeShare} className="ds-btn" style={{ justifyContent: "center" }}>
                    📤 Share App
                  </button>
                  <a
                    href={`https://wa.me{encodeURIComponent(getRoomShareDetails().text)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="ds-btn"
                    style={{ justifyContent: "center", color: "#10b981", borderColor: "#10b981" }}
                  >
                    💬 WhatsApp
                  </a>
                  <a
                    href={`mailto:?subject=${encodeURIComponent(getRoomShareDetails().title)}&body=${encodeURIComponent(getRoomShareDetails().text)}`}
                    className="ds-btn"
                    style={{ justifyContent: "center" }}
                  >
                    ✉️ Email
                  </a>
                </div>
              </div>

              {(currentUserInfo.role === "Party A" || currentUserInfo.role === "Party B" || isAdminUser) && (
                <div style={{ paddingTop: 10, borderTop: `1px solid ${isLight ? "#e2e8f0" : "#23386b"}` }}>
                  <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 4 }}>👥 Authorize New Member by Email</div>
                  <p style={{ fontSize: 12, color: isLight ? "#64748b" : "#94a3b8", marginBottom: 10 }}>
                    Grant official Deal Room access to a colleague or team member using their verified email ID.
                  </p>
                  <form onSubmit={handleInviteMember} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <input type="text" required value={inviteName} onChange={(e) => setInviteName(e.target.value)} placeholder="Member Full Name *" className="ds-input" />
                    <input type="email" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="Member Verified Email ID *" className="ds-input" />
                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
                      <button type="button" onClick={() => setInviteModalOpen(false)} className="ds-btn">Close</button>
                      <button disabled={invitingMember} type="submit" className="ds-btn ds-btn-primary">
                        {invitingMember ? "Inviting..." : "Authorize & Invite"}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        )}
        {ticketModalOpen && (
          <div onClick={() => setTicketModalOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.78)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}>
            <div onClick={(e) => e.stopPropagation()} className="ds-card" style={{ width: "100%", maxWidth: 440 }}>
              <h3 style={{ fontSize: 17, fontWeight: 800, marginBottom: 8 }}>🎫 Raise Urjitam Support Ticket</h3>
              <form onSubmit={handleRaiseTicket} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <input type="text" value={ticketCompany} onChange={(e) => setTicketCompany(e.target.value)} placeholder="Your Company / Organization Name" className="ds-input" />
                <input type="tel" required value={ticketPhone} onChange={(e) => setTicketPhone(e.target.value)} placeholder="Contact Number (for Admin Direct Call) *" className="ds-input" />
                <textarea required rows={3} value={ticketQuery} onChange={(e) => setTicketQuery(e.target.value)} placeholder="Describe your query or concern for Urjitam Deal Shield Team *" className="ds-input" />
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
                  <button type="button" onClick={() => setTicketModalOpen(false)} className="ds-btn">Cancel</button>
                  <button disabled={submittingTicket} type="submit" className="ds-btn ds-btn-primary">
                    {submittingTicket ? "Submitting..." : "Submit Ticket"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {solvedPopupText && (
          <div onClick={() => setSolvedPopupText("")} style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.78)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10000, padding: 16 }}>
            <div onClick={(e) => e.stopPropagation()} className="ds-card" style={{ width: "100%", maxWidth: 390, textAlign: "center", padding: 26 }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
              <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>Query Resolved</h3>
              <p style={{ fontSize: 13.5, lineHeight: 1.55, marginBottom: 16 }}>{solvedPopupText}</p>
              <button type="button" onClick={() => setSolvedPopupText("")} className="ds-btn ds-btn-primary" style={{ justifyContent: "center", width: "100%" }}>
                OK, Got It
              </button>
            </div>
          </div>
        )}

        {backupConfirmOpen && activeDeal && (
          <div onClick={() => setBackupConfirmOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.78)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10000, padding: 16 }}>
            <div onClick={(e) => e.stopPropagation()} className="ds-card" style={{ width: "100%", maxWidth: 410, padding: 24 }}>
              <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>🛡️ Backup</h3>
              <p style={{ fontSize: 13.5, lineHeight: 1.55, marginBottom: 18 }}>
                Are you sure you want to download the chat backup for <strong>{getRoomTitle(activeDeal)}</strong> ({activeDeal.id})?
              </p>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" onClick={() => setBackupConfirmOpen(false)} className="ds-btn">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBackupConfirmOpen(false);
                    handleDownloadChatup();
                  }}
                  className="ds-btn ds-btn-primary"
                >
                  Confirm &amp; Download
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
