"use client";
import { useEffect, useRef, useState } from "react";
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

function generateRoomId() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "DS-";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function parseMessagePayload(raw) {
  const txt = String(raw || "");
  if (txt.startsWith("[REPLY_JSON]")) {
    const nlIdx = txt.indexOf("\n");
    if (nlIdx !== -1) {
      try {
        const meta = JSON.parse(txt.slice(12, nlIdx));
        return { replyTo: meta, body: txt.slice(nlIdx + 1) };
      } catch {}
    }
  }
  return { replyTo: null, body: txt };
}

function stripEmails(text) {
  return String(text || "").replace(/\s*\(?[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\)?/g, "").trim();
}

export default function DealShieldRoomPage() {
  const [roomId, setRoomId] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [entryConfirmed, setEntryConfirmed] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [adminDisplayName, setAdminDisplayName] = useState("Urjitam Admin");

  const [loginInput, setLoginInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [verifyingLogin, setVerifyingLogin] = useState(false);

  const [theme, setTheme] = useState("dark");
  const [deal, setDeal] = useState(null);
  const [dealLoading, setDealLoading] = useState(false);
  const [messages, setMessages] = useState([]);

  // Create room form state
  const [newTitle, setNewTitle] = useState("");
  const [partyAName, setPartyAName] = useState("");
  const [partyAEmail, setPartyAEmail] = useState("");
  const [partyBName, setPartyBName] = useState("");
  const [partyBEmail, setPartyBEmail] = useState("");
  const [creatingRoom, setCreatingRoom] = useState(false);

  // Composer, Reply & Pin state
  const [msgText, setMsgText] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);

  // Dropdown & Modal states
  const [openMenu, setOpenMenu] = useState(""); // "quick" | "deal" | ""
  const [ribbonHidden, setRibbonHidden] = useState(false);
  const [showInviteGuide, setShowInviteGuide] = useState(false);
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [savingMember, setSavingMember] = useState(false);

  // Ticket & Backup states
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [ticketCompany, setTicketCompany] = useState("");
  const [ticketPhone, setTicketPhone] = useState("");
  const [ticketQuery, setTicketQuery] = useState("");
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [backupConfirmModal, setBackupConfirmModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [resolvedBannerText, setResolvedBannerText] = useState("");

  const chatBottomRef = useRef(null);
  const fileInputRef = useRef(null);
  const msgInputRef = useRef(null);
  const msgRefs = useRef({});
  const idleTimerRef = useRef(null);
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

  const triggerRibbonHide = () => {
    setRibbonHidden(true);
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      setRibbonHidden(false);
    }, 2600);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rId = params.get("room")?.trim() || "";
    const isJustCreated = params.get("created") === "1";
    setRoomId(rId);

    if (isJustCreated && rId) {
      setShowInviteGuide(true);
      window.history.replaceState({}, "", `${window.location.origin}/?room=${rId}`);
    }

    const savedEmail = localStorage.getItem("ds_verified_email")?.toLowerCase().trim() || "";
    const confirmedRoom = sessionStorage.getItem(`ds_confirmed_${rId}`) === "1";

    if (savedEmail) {
      verifyAdminStatus(savedEmail).then((adminInfo) => {
        setUserEmail(savedEmail);
        setIsAdminUser(adminInfo.isAdmin);
        setAdminDisplayName(adminInfo.name);
        if (adminInfo.isAdmin || confirmedRoom) {
          setEntryConfirmed(true);
        }
        setAuthLoading(false);
      });
    } else {
      setAuthLoading(false);
    }
  }, []);

  const verifyAdminStatus = async (email) => {
    const clean = email.toLowerCase().trim();
    if (MASTER_ADMINS.includes(clean)) {
      const { data } = await supabase.from("observer_team").select("name").eq("email", clean).maybeSingle();
      return { isAdmin: true, name: data?.name || "Urjitam Admin" };
    }
    const { data } = await supabase.from("observer_team").select("email, name").eq("email", clean).maybeSingle();
    if (data) {
      return { isAdmin: true, name: data.name || "Urjitam Admin" };
    }
    return { isAdmin: false, name: "" };
  };

  const getAuthorizedParticipant = (dealObj, email) => {
    if (!dealObj || !email) return null;
    const clean = email.toLowerCase().trim();
    if (dealObj.customer_email?.toLowerCase().trim() === clean) {
      return { name: dealObj.customer_name || "Party A", role: "Party A", addedBy: "System" };
    }
    if (dealObj.party_b_email?.toLowerCase().trim() === clean) {
      return { name: dealObj.party_b_name || "Party B", role: "Party B", addedBy: "System" };
    }
    const list = Array.isArray(dealObj.participants) ? dealObj.participants : [];
    const found = list.find((p) => p.email?.toLowerCase().trim() === clean);
    if (found) {
      return { name: found.name || "Member", role: found.role || "Member", addedBy: found.addedBy || "Admin" };
    }
    return null;
  };

  const loadRoomData = async (targetRoomId) => {
    if (!targetRoomId) return;
    setDealLoading(true);
    const { data: dealRow } = await supabase
      .from("deals")
      .select("*")
      .eq("id", targetRoomId)
      .maybeSingle();

    setDeal(dealRow || null);

    if (dealRow) {
      const { data: msgRows } = await supabase
        .from("messages")
        .select("*")
        .eq("deal_id", targetRoomId)
        .order("created_at", { ascending: true });

      const list = msgRows || [];
      setMessages(list);

      const latestResolved = [...list].reverse().find((m) => String(m.content || "").includes("[TICKET RESOLVED]"));
      if (latestResolved) {
        setResolvedBannerText(stripEmails(String(latestResolved.content || "").replace("[TICKET RESOLVED]", "").trim()));
      }
    }
    setDealLoading(false);
  };

  useEffect(() => {
    if (!roomId) return;
    loadRoomData(roomId);

    const channel = supabase.channel(`room-live-${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "deals", filter: `id=eq.${roomId}` }, (payload) => {
        if (payload.new) setDeal(payload.new);
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `deal_id=eq.${roomId}` }, (payload) => {
        setMessages((prev) => (prev.some((m) => m.id === payload.new.id) ? prev : [...prev, payload.new]));
        const txt = String(payload.new?.content || "");
        if (txt.includes("[TICKET RESOLVED]")) {
          setResolvedBannerText(stripEmails(txt.replace("[TICKET RESOLVED]", "").trim()));
        }
      })
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [roomId]);

  useEffect(() => {
    if (entryConfirmed) {
      chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, entryConfirmed]);
  const handleDirectEmailVerify = async (e) => {
    e.preventDefault();
    const target = loginInput.trim().toLowerCase();
    if (!target) return;

    setVerifyingLogin(true);
    setLoginError("");

    const adminInfo = await verifyAdminStatus(target);

    if (!roomId) {
      // Accessing room creation page
      localStorage.setItem("ds_verified_email", target);
      setUserEmail(target);
      setIsAdminUser(adminInfo.isAdmin);
      setAdminDisplayName(adminInfo.name);
      setEntryConfirmed(true);
      setVerifyingLogin(false);
      return;
    }

    // Accessing a specific Deal Room
    let currentDeal = deal;
    if (!currentDeal) {
      const { data: fetchedDeal } = await supabase.from("deals").select("*").eq("id", roomId).maybeSingle();
      currentDeal = fetchedDeal;
      setDeal(fetchedDeal || null);
    }

    if (!currentDeal) {
      setLoginError("Deal Room not found. Please check your invite link.");
      setVerifyingLogin(false);
      return;
    }

    if (adminInfo.isAdmin) {
      // Admins get instant direct login without confirmation screen
      localStorage.setItem("ds_verified_email", target);
      setUserEmail(target);
      setIsAdminUser(true);
      setAdminDisplayName(adminInfo.name);
      setEntryConfirmed(true);
      setVerifyingLogin(false);
      return;
    }

    const authorizedMember = getAuthorizedParticipant(currentDeal, target);
    if (!authorizedMember) {
      setLoginError("Access Denied: This email ID is not registered in this Deal Room. Only emails listed during setup or added by an authorized participant can enter.");
      setVerifyingLogin(false);
      return;
    }

    // Valid Party / Member -> Store email & require confirmation screen before entering
    localStorage.setItem("ds_verified_email", target);
    setUserEmail(target);
    setIsAdminUser(false);
    setEntryConfirmed(false);
    setVerifyingLogin(false);
  };

  const confirmAndEnterRoom = () => {
    sessionStorage.setItem(`ds_confirmed_${roomId}`, "1");
    setEntryConfirmed(true);
  };

  const handleSignOut = () => {
    localStorage.removeItem("ds_verified_email");
    if (roomId) sessionStorage.removeItem(`ds_confirmed_${roomId}`);
    setUserEmail("");
    setIsAdminUser(false);
    setEntryConfirmed(false);
    setLoginInput("");
    setOpenMenu("");
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    const creatorEmail = (partyAEmail || userEmail).trim().toLowerCase();
    if (!newTitle.trim() || !creatorEmail) return;
    setCreatingRoom(true);
    const newId = generateRoomId();

    const payload = {
      id: newId,
      title: newTitle.trim(),
      customer_name: partyAName.trim() || "Party A",
      customer_email: creatorEmail,
      party_b_name: partyBName.trim() || "Party B",
      party_b_email: partyBEmail.trim().toLowerCase(),
      participants: [],
      status: "active"
    };

    const { error } = await supabase.from("deals").insert(payload);
    if (error) {
      alert("Could not create Deal Room: " + error.message);
      setCreatingRoom(false);
      return;
    }

    await supabase.from("messages").insert({
      deal_id: newId,
      sender_role: "System",
      sender_name: "Deal Shield",
      sender_email: creatorEmail,
      content: `🛡️ Protected Deal Room "${payload.title}" created by ${payload.customer_name}.`
    });

    localStorage.setItem("ds_verified_email", creatorEmail);
    sessionStorage.setItem(`ds_confirmed_${newId}`, "1");
    window.location.href = `${window.location.origin}/?room=${newId}&created=1`;
  };

  const getSenderIdentity = () => {
    if (isAdminUser) {
      return { name: adminDisplayName || "Urjitam Admin", role: "Admin" };
    }
    const member = getAuthorizedParticipant(deal, userEmail);
    if (member) {
      return { name: member.name, role: member.role };
    }
    return { name: "Participant", role: "Member" };
  };
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!deal || deal.status === "closed" || deal.status === "archived") return;
    const text = msgText.trim();
    if (!text && !selectedFile) return;

    setSendingMsg(true);
    let uploadedUrl = "";
    let uploadedName = "";

    if (selectedFile) {
      const safeName = `${Date.now()}_${selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const path = `${roomId}/${safeName}`;
      const { error: upErr } = await supabase.storage.from("deal-files").upload(path, selectedFile);
      if (upErr) {
        alert("File upload failed: " + upErr.message);
        setSendingMsg(false);
        return;
      }
      const { data: pubData } = supabase.storage.from("deal-files").getPublicUrl(path);
      uploadedUrl = pubData?.publicUrl || "";
      uploadedName = selectedFile.name;
    }

    let finalContent = text;
    if (replyingTo) {
      finalContent = `[REPLY_JSON]${JSON.stringify(replyingTo)}\n${text}`;
    }

    const identity = getSenderIdentity();
    const { error } = await supabase.from("messages").insert({
      deal_id: roomId,
      sender_name: identity.name,
      sender_role: identity.role,
      sender_email: userEmail,
      content: finalContent,
      file_name: uploadedName || null,
      file_url: uploadedUrl || null
    });

    if (error) {
      alert("Error sending message: " + error.message);
    } else {
      setMsgText("");
      setReplyingTo(null);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
    setSendingMsg(false);
  };

  const handlePinMessage = async (msg, cleanBody) => {
    const identity = getSenderIdentity();
    const pinMeta = {
      id: msg.id,
      sender: msg.sender_name || identity.name,
      snippet: (cleanBody || msg.file_name || "Attachment").slice(0, 120)
    };

    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_name: identity.name,
      sender_role: "System",
      sender_email: userEmail,
      content: `[PIN_MSG]${JSON.stringify(pinMeta)}`
    });
  };

  const handleUnpinMessage = async () => {
    const identity = getSenderIdentity();
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_name: identity.name,
      sender_role: "System",
      sender_email: userEmail,
      content: `[UNPIN_MSG]`
    });
  };

  const jumpToMessage = (targetId) => {
    const el = msgRefs.current[targetId];
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedMsgId(targetId);
    setTimeout(() => setHighlightedMsgId(null), 1800);
  };

  const startReplyTo = (msg, cleanBody) => {
    setReplyingTo({
      id: msg.id,
      sender: msg.sender_name || "Participant",
      snippet: (cleanBody || msg.file_name || "Attachment").slice(0, 110)
    });
    msgInputRef.current?.focus();
  };

  const handleUniversalShareLink = async () => {
    const url = `${window.location.origin}/?room=${roomId}`;
    const shareTitle = `Urjitam Deal Shield — ${deal?.title || roomId}`;
    const shareText = `Join our protected Deal Room "${deal?.title || roomId}" on Urjitam Deal Shield:`;

    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url });
        setOpenMenu("");
        return;
      } catch {}
    }
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleAddParticipant = async (e) => {
    e.preventDefault();
    const cleanName = newMemberName.trim();
    const cleanEmail = newMemberEmail.trim().toLowerCase();
    if (!cleanName || !cleanEmail || !deal) return;

    const identity = getSenderIdentity();
    const existingList = Array.isArray(deal.participants) ? deal.participants : [];

    if (
      deal.customer_email?.toLowerCase() === cleanEmail ||
      deal.party_b_email?.toLowerCase() === cleanEmail ||
      existingList.some((p) => p.email?.toLowerCase() === cleanEmail)
    ) {
      alert("This email ID is already part of this Deal Room.");
      return;
    }

    setSavingMember(true);
    const updatedList = [
      ...existingList,
      {
        name: cleanName,
        email: cleanEmail,
        role: `${identity.role} Member`,
        addedBy: identity.role // "Party A" | "Party B" | "Admin"
      }
    ];

    const { error } = await supabase
      .from("deals")
      .update({ participants: updatedList })
      .eq("id", roomId);

    if (error) {
      alert("Could not add member: " + error.message);
    } else {
      await supabase.from("messages").insert({
        deal_id: roomId,
        sender_name: "Deal Shield",
        sender_role: "System",
        sender_email: userEmail,
        content: `👤 ${cleanName} was added to the group by ${identity.name} (${identity.role}).`
      });
      setDeal({ ...deal, participants: updatedList });
      setNewMemberName("");
      setNewMemberEmail("");
    }
    setSavingMember(false);
  };

  const handleRemoveParticipant = async (member) => {
    if (!deal) return;
    const identity = getSenderIdentity();

    // Enforce removal permissions: Admins can remove anyone; Party A only Party A's additions; Party B only Party B's additions
    const canRemove =
      isAdminUser ||
      (identity.role === "Party A" && member.addedBy === "Party A") ||
      (identity.role === "Party B" && member.addedBy === "Party B");

    if (!canRemove) {
      alert(`Permission Denied: Only ${member.addedBy} or an Urjitam Admin can remove ${member.name}.`);
      return;
    }

    if (!window.confirm(`Remove ${member.name} from this Deal Room?`)) return;

    setSavingMember(true);
    const existingList = Array.isArray(deal.participants) ? deal.participants : [];
    const updatedList = existingList.filter((p) => p.email?.toLowerCase() !== member.email?.toLowerCase());

    const { error } = await supabase
      .from("deals")
      .update({ participants: updatedList })
      .eq("id", roomId);

    if (error) {
      alert("Could not remove member: " + error.message);
    } else {
      await supabase.from("messages").insert({
        deal_id: roomId,
        sender_name: "Deal Shield",
        sender_role: "System",
        sender_email: userEmail,
        content: `🚫 ${member.name} was removed from the group by ${identity.name} (${identity.role}).`
      });
      setDeal({ ...deal, participants: updatedList });
    }
    setSavingMember(false);
  };

  const handleRaiseTicketSubmit = async (e) => {
    e.preventDefault();
    if (!ticketPhone.trim() || !ticketQuery.trim()) return;
    setSubmittingTicket(true);

    const identity = getSenderIdentity();
    const ticketPayload = [
      `[SUPPORT TICKET]`,
      `Company: ${ticketCompany.trim() || "Not Specified"}`,
      `Email: ${userEmail}`,
      `Phone: ${ticketPhone.trim()}`,
      `Query: ${ticketQuery.trim()}`
    ].join("\n");

    const { error } = await supabase.from("messages").insert({
      deal_id: roomId,
      sender_name: identity.name,
      sender_role: identity.role,
      sender_email: userEmail,
      content: ticketPayload
    });

    setSubmittingTicket(false);
    if (error) {
      alert("Failed to submit support ticket: " + error.message);
    } else {
      setTicketModalOpen(false);
      setTicketCompany("");
      setTicketPhone("");
      setTicketQuery("");
    }
  };

  const downloadChatRoomBackup = () => {
    const visible = messages.filter((m) => {
      const c = String(m.content || "");
      return !c.startsWith("[PIN_MSG]") && !c.startsWith("[UNPIN_MSG]");
    });

    const rowsHtml = visible.map((m) => {
      const { replyTo, body } = parseMessagePayload(m.content);
      const cleanBody = stripEmails(body);
      return `
        <div style="border-bottom:1px solid #e2e8f0;padding:10px 0;">
          <div style="font-size:12px;color:#475569;"><strong>${m.sender_name || "Participant"}</strong> (${m.sender_role}) • ${formatDateTime(m.created_at)}</div>
          ${replyTo ? `<div style="font-size:12px;color:#1d4ed8;background:#eff6ff;padding:4px 8px;border-left:3px solid #2563eb;margin:4px 0;">↩ Replying to ${replyTo.sender}: ${replyTo.snippet}</div>` : ""}
          <div style="font-size:14px;color:#0f172a;margin-top:4px;white-space:pre-wrap;">${cleanBody}</div>
          ${m.file_name ? `<div style="font-size:12px;color:#2563eb;margin-top:4px;">📎 Attachment: ${m.file_name} (${m.file_url || ""})</div>` : ""}
        </div>
      `;
    }).join("");

    const htmlDoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Deal Shield Chat Backup - ${roomId}</title></head>
      <body style="font-family:Arial,sans-serif;max-width:800px;margin:30px auto;padding:20px;color:#0f172a;">
        <h2 style="color:#1d4ed8;margin-bottom:4px;">🛡️ Urjitam Deal Shield — Official Chat Transcript</h2>
        <p style="font-size:13px;color:#475569;"><strong>Project:</strong> ${deal?.title || roomId} | <strong>Room ID:</strong> ${roomId} | <strong>Backup Generated:</strong> ${formatDateTime(new Date().toISOString())}</p>
        <p style="font-size:13px;color:#475569;"><strong>Party A:</strong> ${deal?.customer_name || "Party A"} | <strong>Party B:</strong> ${deal?.party_b_name || "Party B"}</p>
        <hr style="margin:18px 0;border:none;border-top:2px solid #1d4ed8;" />
        ${rowsHtml || "<p>No messages recorded yet.</p>"}
      </body></html>`;

    const blob = new Blob([htmlDoc], { type: "text/html" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `DealShield_${roomId}_ChatBackup.html`;
    a.click();
  };
  let activePin = null;
  for (const m of messages) {
    const raw = String(m.content || "");
    if (raw.startsWith("[PIN_MSG]")) {
      try {
        activePin = JSON.parse(raw.slice(9));
      } catch {}
    } else if (raw.startsWith("[UNPIN_MSG]")) {
      activePin = null;
    }
  }

  const isLight = theme === "light";
  const isLocked = deal?.status === "closed" || deal?.status === "archived";
  const currentIdentity = getSenderIdentity();

  const groupMembersList = deal
    ? [
        { name: deal.customer_name || "Party A", role: "Party A", email: deal.customer_email, addedBy: "System", removable: false },
        ...(deal.party_b_email ? [{ name: deal.party_b_name || "Party B", role: "Party B", email: deal.party_b_email, addedBy: "System", removable: false }] : []),
        ...(Array.isArray(deal.participants) ? deal.participants : []).map((p) => ({
          name: p.name || "Member",
          role: p.role || "Member",
          email: p.email,
          addedBy: p.addedBy || "Admin",
          removable:
            isAdminUser ||
            (currentIdentity.role === "Party A" && p.addedBy === "Party A") ||
            (currentIdentity.role === "Party B" && p.addedBy === "Party B")
        }))
      ]
    : [];

  const PAGE_STYLES = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: ${isLight ? "#f1f5f9" : "#060e21"}; color: ${isLight ? "#0f172a" : "#f1f5f9"}; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .ds-shell { min-height: 100vh; display: flex; flex-direction: column; }
    .ds-header { background: ${isLight ? "linear-gradient(135deg, #1e3a8a 0%, #2563eb 75%, #0284c7 100%)" : "linear-gradient(135deg, #0b2254 0%, #1d4ed8 75%, #0284c7 100%)"}; color: #ffffff; padding: 14px 20px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; box-shadow: 0 8px 25px rgba(2, 8, 23, 0.28); position: relative; z-index: 40; }
    .ds-subribbon { background: ${isLight ? "#e0e7ff" : "#0b1a38"}; border-bottom: 1px solid ${isLight ? "#c7d2fe" : "#1e3a6e"}; color: ${isLight ? "#1e3a8a" : "#bae6fd"}; padding: 8px 20px; font-size: 12px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; overflow: hidden; max-height: 90px; opacity: 1; transition: max-height 0.28s ease, opacity 0.22s ease, padding 0.28s ease; }
    .ds-subribbon.hidden { max-height: 0; opacity: 0; padding-top: 0; padding-bottom: 0; border-bottom-width: 0; }
    .ds-card { background: ${isLight ? "#ffffff" : "#0b1833"}; border: 1px solid ${isLight ? "#cbd5e1" : "#1e3a6e"}; border-radius: 18px; padding: 26px; box-shadow: ${isLight ? "0 14px 34px rgba(15, 23, 42, 0.08)" : "0 18px 45px rgba(2, 8, 23, 0.65)"}; }
    .ds-input { width: 100%; background: ${isLight ? "#f8fafc" : "#081226"}; border: 1.5px solid ${isLight ? "#cbd5e1" : "#2d5599"}; color: ${isLight ? "#0f172a" : "#f8fafc"}; padding: 11px 14px; border-radius: 11px; font-size: 14px; outline: none; }
    .ds-input:focus { border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2); }
    .ds-btn { background: ${isLight ? "#f1f5f9" : "#163163"}; border: 1px solid ${isLight ? "#cbd5e1" : "#2d5599"}; color: ${isLight ? "#1e293b" : "#e0f2fe"}; padding: 8px 13px; border-radius: 10px; font-size: 12px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; text-decoration: none; white-space: nowrap; }
    .ds-btn:hover { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .ds-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .ds-btn-primary { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .ds-btn-header { background: rgba(255, 255, 255, 0.14); border: 1px solid rgba(255, 255, 255, 0.28); color: #ffffff; padding: 8px 13px; border-radius: 10px; font-size: 12px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
    .ds-btn-header:hover { background: rgba(255, 255, 255, 0.24); }
    .ds-dropdown { position: absolute; right: 0; top: calc(100% + 8px); min-width: 235px; background: ${isLight ? "#ffffff" : "#0b1833"}; border: 1.5px solid ${isLight ? "#cbd5e1" : "#2d5599"}; border-radius: 14px; padding: 8px; box-shadow: 0 18px 42px rgba(2, 8, 23, 0.55); z-index: 90; display: flex; flex-direction: column; gap: 4px; }
    .ds-dd-item { width: 100%; background: transparent; border: none; color: ${isLight ? "#0f172a" : "#e2e8f0"}; padding: 10px 12px; border-radius: 9px; font-size: 13px; font-weight: 600; text-align: left; cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .ds-dd-item:hover { background: ${isLight ? "#eff6ff" : "#163163"}; color: ${isLight ? "#1d4ed8" : "#ffffff"}; }
    .ds-pin-bar { background: ${isLight ? "#eff6ff" : "#0d1f44"}; border-bottom: 1px solid ${isLight ? "#bfdbfe" : "#234275"}; padding: 9px 20px; display: flex; align-items: center; justify-content: space-between; gap: 12px; cursor: pointer; }
    .ds-chat-stream { flex: 1; max-width: 960px; width: 100%; margin: 0 auto; padding: 18px 16px; display: flex; flex-direction: column; gap: 10px; overflow-y: auto; }
    .ds-msg { max-width: 78%; border-radius: 14px; padding: 11px 14px; font-size: 14px; line-height: 1.48; position: relative; transition: box-shadow 0.25s, border-color 0.25s; }
    .ds-msg.mine { align-self: flex-end; background: ${isLight ? "#2563eb" : "#1d4ed8"}; color: #ffffff; border-bottom-right-radius: 4px; }
    .ds-msg.other { align-self: flex-start; background: ${isLight ? "#ffffff" : "#0e1f42"}; border: 1px solid ${isLight ? "#cbd5e1" : "#234275"}; color: ${isLight ? "#0f172a" : "#f1f5f9"}; border-bottom-left-radius: 4px; }
    .ds-msg.system { align-self: center; max-width: 90%; background: ${isLight ? "#e2e8f0" : "rgba(30, 58, 110, 0.45)"}; color: ${isLight ? "#334155" : "#bae6fd"}; font-size: 12px; text-align: center; border-radius: 999px; padding: 6px 16px; }
    .ds-msg.resolved { align-self: center; max-width: 92%; background: ${isLight ? "#dcfce7" : "rgba(16, 185, 129, 0.16)"}; border: 1px solid #10b981; color: ${isLight ? "#15803d" : "#6ee7b7"}; font-size: 12.5px; font-weight: 600; text-align: center; border-radius: 12px; padding: 10px 16px; }
    .ds-msg.flash { box-shadow: 0 0 0 3px #f59e0b, 0 0 22px rgba(245, 158, 11, 0.45); }
    .ds-quote-box { background: rgba(0, 0, 0, 0.16); border-left: 3px solid #38bdf8; border-radius: 7px; padding: 6px 10px; margin-bottom: 6px; font-size: 12px; cursor: pointer; }
    .ds-msg-actions { display: flex; gap: 8px; margin-top: 6px; opacity: 0.78; font-size: 11px; }
    .ds-msg-actions:hover { opacity: 1; }
    .ds-msg-action-btn { background: none; border: none; color: inherit; cursor: pointer; font-size: 11px; font-weight: 600; padding: 0; }
    .ds-msg-action-btn:hover { text-decoration: underline; }
    .ds-composer { background: ${isLight ? "#ffffff" : "#0b1833"}; border-top: 1px solid ${isLight ? "#cbd5e1" : "#1e3a6e"}; padding: 12px 16px; position: sticky; bottom: 0; z-index: 30; }
  `;
  if (authLoading) {
    return (
      <div style={{ minHeight: "100vh", background: isLight ? "#f1f5f9" : "#060e21", color: isLight ? "#1d4ed8" : "#93c5fd", display: "flex", alignItems: "center", justifyContent: "center" }}>
        Loading Urjitam Deal Shield...
      </div>
    );
  }

  if (!userEmail) {
    return (
      <>
        <style>{PAGE_STYLES}</style>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div className="ds-card" style={{ width: "100%", maxWidth: 430 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <h2 style={{ fontSize: 20, fontWeight: 800 }}>🛡️ Urjitam Deal Shield</h2>
              <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="ds-btn">
                {isLight ? "🌙 Dark" : "☀️ Light"}
              </button>
            </div>
            <p style={{ fontSize: 13, color: isLight ? "#475569" : "#93c5fd", marginBottom: 18, lineHeight: 1.5 }}>
              {roomId
                ? <>Enter your registered email ID to verify access for Room <strong>{roomId}</strong>.</>
                : "Enter your email ID to create a protected Deal Room."}
            </p>
            {loginError && (
              <div style={{ background: "rgba(239, 68, 68, 0.14)", border: "1px solid #ef4444", color: isLight ? "#b91c1c" : "#fca5a5", padding: "10px 12px", borderRadius: 10, fontSize: 12.5, marginBottom: 14, lineHeight: 1.45 }}>
                {loginError}
              </div>
            )}
            <form onSubmit={handleDirectEmailVerify} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <input
                type="email"
                required
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                placeholder="Enter your authorized email ID..."
                className="ds-input"
              />
              <button disabled={verifyingLogin} type="submit" className="ds-btn ds-btn-primary" style={{ justifyContent: "center", padding: 12, fontSize: 14 }}>
                {verifyingLogin ? "Verifying Access..." : "Continue →"}
              </button>
            </form>
          </div>
        </div>
      </>
    );
  }

  if (roomId && deal && !isAdminUser && !entryConfirmed) {
    const memberInfo = getAuthorizedParticipant(deal, userEmail);
    return (
      <>
        <style>{PAGE_STYLES}</style>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div className="ds-card" style={{ width: "100%", maxWidth: 460 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#3b82f6" }}>
                🛡️ Protected Deal Room Verification
              </span>
              <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="ds-btn">
                {isLight ? "🌙 Dark" : "☀️ Light"}
              </button>
            </div>
            <h2 style={{ fontSize: 21, fontWeight: 800, marginBottom: 8 }}>{deal.title || `Room ${roomId}`}</h2>
            <p style={{ fontSize: 13.5, color: isLight ? "#334155" : "#cbd5e1", lineHeight: 1.55, marginBottom: 16 }}>
              You are verified to enter this confidential Deal Room as <strong>{memberInfo?.name || "Participant"}</strong> ({memberInfo?.role || "Member"}). All messages and uploaded files are timestamped for audit protection.
            </p>
            <div style={{ background: isLight ? "#f8fafc" : "#081226", border: `1px solid ${isLight ? "#cbd5e1" : "#234275"}`, borderRadius: 12, padding: 12, fontSize: 12.5, marginBottom: 18 }}>
              <div><strong>Project:</strong> {deal.title || "Untitled Project"}</div>
              <div style={{ marginTop: 4 }}><strong>Parties:</strong> {deal.customer_name || "Party A"} &amp; {deal.party_b_name || "Party B"}</div>
              <div style={{ marginTop: 4 }}><strong>Room Status:</strong> {String(deal.status || "active").toUpperCase()}</div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" onClick={handleSignOut} className="ds-btn" style={{ flex: 1, justifyContent: "center", padding: 11 }}>
                Switch Email
              </button>
              <button type="button" onClick={confirmAndEnterRoom} className="ds-btn ds-btn-primary" style={{ flex: 2, justifyContent: "center", padding: 11, fontSize: 14 }}>
                ✓ Confirm &amp; Enter Deal Room
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (!roomId) {
    return (
      <>
        <style>{PAGE_STYLES}</style>
        <div className="ds-shell">
          <div className="ds-header">
            <div>
              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", color: "#bae6fd" }}>🛡️ URJITAM DEAL SHIELD</span>
              <h1 style={{ fontSize: 19, fontWeight: 800 }}>Create Protected Deal Room</h1>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="ds-btn-header">
                {isLight ? "🌙 Dark" : "☀️ Light"}
              </button>
              {isAdminUser && (
                <a href="/admin" className="ds-btn-header" style={{ textDecoration: "none" }}>Admin Console →</a>
              )}
              <button type="button" onClick={handleSignOut} className="ds-btn-header">Sign Out</button>
            </div>
          </div>

          <div style={{ maxWidth: 560, width: "100%", margin: "32px auto", padding: "0 16px" }}>
            <div className="ds-card">
              <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>New Deal Room Details</h2>
              <p style={{ fontSize: 12.5, color: isLight ? "#475569" : "#93c5fd", marginBottom: 16 }}>
                Verified ID: <strong>{userEmail}</strong>
              </p>
              <form onSubmit={handleCreateRoom} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 5 }}>Project / Deal Name *</label>
                  <input type="text" required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. Solar EPC Supply Agreement" className="ds-input" />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 5 }}>Party A Name *</label>
                    <input type="text" required value={partyAName} onChange={(e) => setPartyAName(e.target.value)} placeholder="Your Name / Company" className="ds-input" />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 5 }}>Party A Email *</label>
                    <input type="email" required value={partyAEmail || userEmail} onChange={(e) => setPartyAEmail(e.target.value)} className="ds-input" />
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 5 }}>Party B Name *</label>
                    <input type="text" required value={partyBName} onChange={(e) => setPartyBName(e.target.value)} placeholder="Counterparty Name" className="ds-input" />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 5 }}>Party B Email *</label>
                    <input type="email" required value={partyBEmail} onChange={(e) => setPartyBEmail(e.target.value)} placeholder="partyb@company.com" className="ds-input" />
                  </div>
                </div>
                <button disabled={creatingRoom} type="submit" className="ds-btn ds-btn-primary" style={{ justifyContent: "center", padding: 12, fontSize: 14, marginTop: 6 }}>
                  {creatingRoom ? "Creating Deal Room..." : "🛡️ Launch Protected Deal Room"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      <style>{PAGE_STYLES}</style>
      <div className="ds-shell" onClick={() => openMenu && setOpenMenu("")}>
        {/* Main Header with Highlighted Project Name */}
        <div className="ds-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", color: "#bae6fd" }}>
                🛡️ URJITAM DEAL SHIELD
              </span>
              {isAdminUser && (
                <span style={{ background: "rgba(16, 185, 129, 0.25)", border: "1px solid #34d399", color: "#a7f3d0", fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 999 }}>
                  ADMIN MODE
                </span>
              )}
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 800, marginTop: 2, color: "#ffffff", letterSpacing: "-0.01em" }}>
              {deal?.title || (dealLoading ? "Loading Project..." : `Deal Room ${roomId}`)}
            </h1>
          </div>

          {/* 2 Clean Dropdown Tabs: Quick Actions (1-click) & Deal Actions (Confirmation-based) */}
          <div style={{ display: "flex", gap: 10, alignItems: "center" }} onClick={(e) => e.stopPropagation()}>
            {/* Dropdown 1: Quick Actions (Single-Click) */}
            <div style={{ position: "relative" }}>
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === "quick" ? "" : "quick")}
                className="ds-btn-header"
              >
                ⚡ Quick Actions ▾
              </button>
              {openMenu === "quick" && (
                <div className="ds-dropdown">
                  <div style={{ padding: "4px 10px", fontSize: 11, fontWeight: 700, color: "#3b82f6", textTransform: "uppercase" }}>
                    Invite Link
                  </div>
                  <button type="button" onClick={handleUniversalShareLink} className="ds-dd-item">
                    <span>{copiedLink ? "✓ Link Copied!" : "🔗 Share / Copy Invite Link"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu("");
                      setMembersModalOpen(true);
                    }}
                    className="ds-dd-item"
                  >
                    <span>👥 Group Members ({groupMembersList.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toggleThemeMode(isLight ? "dark" : "light");
                      setOpenMenu("");
                    }}
                    className="ds-dd-item"
                  >
                    <span>{isLight ? "🌙 Switch to Dark Theme" : "☀️ Switch to Light Theme"}</span>
                  </button>
                  {isAdminUser && (
                    <a href="/admin" className="ds-dd-item" style={{ textDecoration: "none" }}>
                      <span>🛡️ Admin Command Center</span>
                    </a>
                  )}
                  <button type="button" onClick={handleSignOut} className="ds-dd-item" style={{ color: "#ef4444" }}>
                    <span>🚪 Sign Out</span>
                  </button>
                </div>
              )}
            </div>

            {/* Dropdown 2: Deal Actions (Requires Confirmation) */}
            <div style={{ position: "relative" }}>
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === "deal" ? "" : "deal")}
                className="ds-btn-header"
              >
                🛡️ Deal Actions ▾
              </button>
              {openMenu === "deal" && (
                <div className="ds-dropdown">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu("");
                      setMembersModalOpen(true);
                    }}
                    className="ds-dd-item"
                  >
                    <span>➕ Add / Remove Members</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu("");
                      setBackupConfirmModal(true);
                    }}
                    className="ds-dd-item"
                  >
                    <span>📥 Backup Chat Transcript</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu("");
                      setTicketModalOpen(true);
                    }}
                    className="ds-dd-item"
                  >
                    <span>🎫 Raise Support Ticket</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        {/* Auto-Hiding Sub-Ribbon (Hides when typing or scrolling, reappears when idle) */}
        {deal && (
          <div className={`ds-subribbon ${ribbonHidden ? "hidden" : ""}`}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center" }}>
              <span><strong>Room ID:</strong> <code>{roomId}</code></span>
              <span>
                <strong>Status:</strong>{" "}
                <span style={{ fontWeight: 700, color: isLocked ? "#ef4444" : "#10b981" }}>
                  {String(deal.status || "active").toUpperCase()}
                </span>
              </span>
              <span>
                <strong>Parties:</strong> {deal.customer_name || "Party A"} &amp; {deal.party_b_name || "Party B"}
              </span>
            </div>
            <div>
              <span><strong>Signed in:</strong> {currentIdentity.name} ({currentIdentity.role})</span>
            </div>
          </div>
        )}

        {/* Resolved Ticket Banner (Admin Name only — no email ID) */}
        {resolvedBannerText && (
          <div style={{ background: isLight ? "#dcfce7" : "rgba(16, 185, 129, 0.16)", borderBottom: "1px solid #10b981", color: isLight ? "#15803d" : "#6ee7b7", padding: "8px 20px", fontSize: 12.5, fontWeight: 600, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>✅ {resolvedBannerText}</span>
            <button type="button" onClick={() => setResolvedBannerText("")} style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", fontSize: 14 }}>✕</button>
          </div>
        )}

        {/* Pinned Message Banner */}
        {activePin && (
          <div className="ds-pin-bar" onClick={() => jumpToMessage(activePin.id)} title="Click to jump to pinned message">
            <div style={{ minWidth: 0 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#2563eb", display: "block" }}>
                📌 Pinned by {activePin.sender}
              </span>
              <span style={{ fontSize: 13, color: isLight ? "#1e293b" : "#e2e8f0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" }}>
                {activePin.snippet}
              </span>
            </div>
            {!isLocked && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleUnpinMessage();
                }}
                className="ds-btn"
                style={{ padding: "4px 9px", fontSize: 11 }}
              >
                Unpin
              </button>
            )}
          </div>
        )}

        {/* Chat Stream (Hides Sub-Ribbon smoothly while scrolling) */}
        {!dealLoading && !deal ? (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 32, textAlign: "center" }}>
            <h3 style={{ color: "#ef4444", marginBottom: 8, fontSize: 18 }}>Deal Room Not Found</h3>
            <p style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8", marginBottom: 16 }}>Room ID <code>{roomId}</code> may be invalid or may have been deleted.</p>
            <a href="/" className="ds-btn ds-btn-primary">Create a New Deal Room</a>
          </div>
        ) : (
          <>
            <div className="ds-chat-stream" onScroll={triggerRibbonHide}>
              {messages.length === 0 && (
                <div style={{ textAlign: "center", color: "#64748b", fontSize: 13, margin: "auto 0" }}>
                  No messages yet in <strong>{deal?.title || roomId}</strong>. Start the conversation below.
                </div>
              )}

              {messages.map((m) => {
                const raw = String(m.content || "");
                if (raw.startsWith("[PIN_MSG]") || raw.startsWith("[UNPIN_MSG]")) return null;

                const { replyTo, body } = parseMessagePayload(raw);
                const isResolvedMsg = body.includes("[TICKET RESOLVED]");
                const isSys = m.sender_role === "System";
                const isMine = m.sender_email?.toLowerCase() === userEmail && !isSys && !isResolvedMsg;

                let displayBody = stripEmails(body);
                if (body.includes("[SUPPORT TICKET]")) {
                  displayBody = "🎫 Support ticket raised with Urjitam Deal Shield Team.";
                } else if (isResolvedMsg) {
                  displayBody = stripEmails(body.replace("[TICKET RESOLVED]", "").trim());
                }

                return (
                  <div
                    key={m.id}
                    ref={(el) => { msgRefs.current[m.id] = el; }}
                    className={`ds-msg ${isResolvedMsg ? "resolved" : isSys ? "system" : isMine ? "mine" : "other"} ${highlightedMsgId === m.id ? "flash" : ""}`}
                  >
                    {!isSys && !isResolvedMsg && (
                      <div style={{ fontSize: 11, opacity: 0.85, marginBottom: 4 }}>
                        <strong>{m.sender_name || "Participant"}</strong> ({m.sender_role}) • {formatDateTime(m.created_at)}
                      </div>
                    )}

                    {replyTo && (
                      <div className="ds-quote-box" onClick={() => jumpToMessage(replyTo.id)} title="Click to jump to replied message">
                        <div style={{ fontWeight: 700, fontSize: 11 }}>↩ {replyTo.sender}</div>
                        <div style={{ opacity: 0.9, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {replyTo.snippet}
                        </div>
                      </div>
                    )}

                    {displayBody && <div style={{ whiteSpace: "pre-wrap" }}>{displayBody}</div>}

                    {m.file_name && m.file_url && (
                      <div style={{ marginTop: 6 }}>
                        <a
                          href={m.file_url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: isMine ? "#bae6fd" : "#2563eb", fontSize: 12, fontWeight: 600, textDecoration: "underline" }}
                        >
                          📎 {m.file_name}
                        </a>
                      </div>
                    )}

                    {!isSys && !isResolvedMsg && !isLocked && (
                      <div className="ds-msg-actions">
                        <button type="button" onClick={() => startReplyTo(m, displayBody)} className="ds-msg-action-btn">
                          ↩ Reply
                        </button>
                        <span>•</span>
                        <button type="button" onClick={() => handlePinMessage(m, displayBody)} className="ds-msg-action-btn">
                          📌 Pin
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={chatBottomRef} />
            </div>
            {/* Composer (Hides Sub-Ribbon smoothly while typing) */}
            <div className="ds-composer">
              {isLocked ? (
                <div style={{ background: "rgba(245,158,11,0.16)", border: "1px solid #f59e0b", color: isLight ? "#b45309" : "#fcd34d", padding: 12, borderRadius: 11, textAlign: "center", fontSize: 13, fontWeight: 600 }}>
                  🔒 {deal?.title || `Room ${roomId}`} is {String(deal.status).toUpperCase()} and read-only.
                </div>
              ) : (
                <form onSubmit={handleSendMessage} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {replyingTo && (
                    <div style={{ background: isLight ? "#eff6ff" : "#0f2147", borderLeft: "3px solid #2563eb", padding: "7px 12px", borderRadius: 8, fontSize: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, color: "#2563eb" }}>↩ Replying to {replyingTo.sender}</div>
                        <div style={{ color: isLight ? "#475569" : "#cbd5e1", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {replyingTo.snippet}
                        </div>
                      </div>
                      <button type="button" onClick={() => setReplyingTo(null)} style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer", fontSize: 15, marginLeft: 10 }}>✕</button>
                    </div>
                  )}

                  {selectedFile && (
                    <div style={{ background: isLight ? "#f1f5f9" : "#0f2147", border: "1px solid #2563eb", padding: "6px 12px", borderRadius: 8, fontSize: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span>📎 Ready to upload: <strong>{selectedFile.name}</strong></span>
                      <button type="button" onClick={() => { setSelectedFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }} style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer" }}>✕</button>
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 10 }}>
                    <input
                      ref={fileInputRef}
                      type="file"
                      onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                      style={{ display: "none" }}
                    />
                    <button type="button" onClick={() => fileInputRef.current?.click()} className="ds-btn" title="Attach file or document">
                      📎 Attach
                    </button>
                    <input
                      ref={msgInputRef}
                      type="text"
                      value={msgText}
                      onFocus={triggerRibbonHide}
                      onChange={(e) => {
                        setMsgText(e.target.value);
                        triggerRibbonHide();
                      }}
                      placeholder="Type a timestamped message..."
                      className="ds-input"
                    />
                    <button disabled={sendingMsg} type="submit" className="ds-btn ds-btn-primary" style={{ padding: "0 20px", fontSize: 13 }}>
                      {sendingMsg ? "Sending..." : "Send"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </>
        )}

        {/* Onboarding Popup Pointing to Invite Link After Room Creation */}
        {showInviteGuide && (
          <div
            onClick={() => setShowInviteGuide(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.72)", zIndex: 9998, display: "flex", alignItems: "flex-start", justifyContent: "flex-end", padding: "76px 24px 20px" }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="ds-card"
              style={{ maxWidth: 380, width: "100%", border: "2px solid #38bdf8", position: "relative" }}
            >
              <div style={{ fontSize: 13, fontWeight: 800, color: "#3b82f6", marginBottom: 6 }}>
                ☝️ Next Step: Share Your Secure Invite Link
              </div>
              <p style={{ fontSize: 13, color: isLight ? "#334155" : "#cbd5e1", lineHeight: 1.55, marginBottom: 14 }}>
                Your protected Deal Room is ready! No automatic emails are sent—please share the secure room link with <strong>{deal?.party_b_name || "Party B"}</strong> and invite any additional team members via <strong>Deal Actions → Add / Remove Members</strong>.
              </p>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setShowInviteGuide(false)} className="ds-btn">
                  Got it
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleUniversalShareLink();
                    setShowInviteGuide(false);
                  }}
                  className="ds-btn ds-btn-primary"
                >
                  🔗 Share / Copy Invite Link
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Group Members & Role-Based Add/Remove Modal (Names Only — No Emails Shown) */}
        {membersModalOpen && (
          <div
            onClick={() => setMembersModalOpen(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.82)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}
          >
            <div onClick={(e) => e.stopPropagation()} className="ds-card" style={{ width: "100%", maxWidth: 460 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <h3 style={{ fontSize: 18, fontWeight: 800 }}>👥 Group Members ({groupMembersList.length})</h3>
                <button type="button" onClick={() => setMembersModalOpen(false)} className="ds-btn" style={{ padding: "4px 9px" }}>✕</button>
              </div>
              <p style={{ fontSize: 12, color: isLight ? "#475569" : "#93c5fd", marginBottom: 14 }}>
                Email addresses are hidden for privacy. Parties can add members and remove those they added; Admins can manage everyone.
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 220, overflowY: "auto", marginBottom: 16 }}>
                {groupMembersList.map((m, idx) => (
                  <div
                    key={`${m.name}-${idx}`}
                    style={{ background: isLight ? "#f8fafc" : "#081226", border: `1px solid ${isLight ? "#cbd5e1" : "#234275"}`, borderRadius: 10, padding: "9px 12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}
                  >
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>{m.name}</div>
                      <div style={{ fontSize: 11, color: isLight ? "#64748b" : "#94a3b8" }}>
                        {m.role} {m.addedBy && m.addedBy !== "System" ? `• Added by ${m.addedBy}` : ""}
                      </div>
                    </div>
                    {m.removable && !isLocked && (
                      <button
                        disabled={savingMember}
                        type="button"
                        onClick={() => handleRemoveParticipant(m)}
                        className="ds-btn"
                        style={{ color: "#ef4444", borderColor: "rgba(239, 68, 68, 0.45)", padding: "5px 9px", fontSize: 11 }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {!isLocked && (
                <form onSubmit={handleAddParticipant} style={{ borderTop: `1px solid ${isLight ? "#e2e8f0" : "#1e3a6e"}`, paddingTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>➕ Authorize New Member</div>
                  <input
                    type="text"
                    required
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    placeholder="Member Full Name *"
                    className="ds-input"
                  />
                  <input
                    type="email"
                    required
                    value={newMemberEmail}
                    onChange={(e) => setNewMemberEmail(e.target.value)}
                    placeholder="Member Email ID (for login access) *"
                    className="ds-input"
                  />
                  <button disabled={savingMember} type="submit" className="ds-btn ds-btn-primary" style={{ justifyContent: "center", padding: 10 }}>
                    {savingMember ? "Adding Member..." : "✓ Confirm & Add to Room"}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* Raise Support Ticket Modal */}
        {ticketModalOpen && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.85)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}>
            <div className="ds-card" style={{ width: "100%", maxWidth: 440, border: "1.5px solid #2563eb" }}>
              <h3 style={{ fontSize: 18, marginBottom: 6 }}>🎫 Raise Support Ticket</h3>
              <p style={{ fontSize: 12, color: isLight ? "#475569" : "#93c5fd", marginBottom: 14 }}>
                Project: <strong>{deal?.title || roomId}</strong> • Room ID: <code>{roomId}</code>
              </p>
              <form onSubmit={handleRaiseTicketSubmit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Company Name</label>
                  <input type="text" value={ticketCompany} onChange={(e) => setTicketCompany(e.target.value)} placeholder="Your company name..." className="ds-input" />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Phone Number *</label>
                  <input type="tel" required value={ticketPhone} onChange={(e) => setTicketPhone(e.target.value)} placeholder="+91 98765 43210" className="ds-input" />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Describe Your Query *</label>
                  <textarea
                    required
                    rows={3}
                    value={ticketQuery}
                    onChange={(e) => setTicketQuery(e.target.value)}
                    placeholder="How can Urjitam Deal Shield Team assist you?"
                    className="ds-input"
                    style={{ resize: "vertical" }}
                  />
                </div>
                <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 6 }}>
                  <button type="button" onClick={() => setTicketModalOpen(false)} className="ds-btn">Cancel</button>
                  <button disabled={submittingTicket} type="submit" className="ds-btn ds-btn-primary">
                    {submittingTicket ? "Submitting..." : "Submit Ticket"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Chat Backup Confirmation Modal */}
        {backupConfirmModal && (
          <div
            onClick={() => setBackupConfirmModal(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.78)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="ds-card"
              style={{ width: "100%", maxWidth: 420, border: `1.5px solid ${isLight ? "#cbd5e1" : "#2d5599"}` }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                <span style={{ width: 36, height: 36, borderRadius: 10, background: isLight ? "#dbeafe" : "rgba(37, 99, 235, 0.22)", color: "#3b82f6", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>
                  🛡️
                </span>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 800, margin: 0 }}>Download Chat Room Backup?</h3>
                  <span style={{ fontSize: 11, fontWeight: 600, color: "#3b82f6" }}>
                    Official HTML Audit Transcript • {deal?.title || roomId}
                  </span>
                </div>
              </div>
              <p style={{ fontSize: 13, color: isLight ? "#475569" : "#cbd5e1", lineHeight: 1.55, marginBottom: 20 }}>
                This will save a timestamped offline copy of all messages, replies, and shared file links in <strong>{deal?.title || roomId}</strong> to your device.
              </p>
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setBackupConfirmModal(false)} className="ds-btn">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBackupConfirmModal(false);
                    downloadChatRoomBackup();
                  }}
                  className="ds-btn ds-btn-primary"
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
