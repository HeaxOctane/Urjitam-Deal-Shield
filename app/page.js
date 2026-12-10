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

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function stripEmails(text) {
  return String(text || "").replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[Protected]");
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

function getAuthorizedParticipant(dealObj, email) {
  if (!dealObj || !email) return null;
  const clean = email.toLowerCase().trim();
  if (dealObj.customer_email?.toLowerCase().trim() === clean) {
    return { name: dealObj.customer_name || "Party A", role: "Party A", email: clean };
  }
  if (dealObj.party_b_email?.toLowerCase().trim() === clean) {
    return { name: dealObj.party_b_name || "Party B", role: "Party B", email: clean };
  }
  const extra = Array.isArray(dealObj.participants)
    ? dealObj.participants.find((p) => p.email?.toLowerCase().trim() === clean)
    : null;
  if (extra) {
    return { name: extra.name || "Member", role: extra.role || "Member", email: clean, addedBy: extra.addedBy || "" };
  }
  return null;
}

function computeTermsStatus(dealObj, msgs) {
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
  if (bothAccepted) label = "Terms & Conditions Accepted";
  else if (partyAAccepted) label = "Party A Accepted • Party B Pending";
  else if (partyBAccepted) label = "Party B Accepted • Party A Pending";

  return { partyAAccepted, partyBAccepted, partyATime, partyBTime, bothAccepted, label };
}
export default function DealShieldRoom() {
  const [roomId, setRoomId] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userDisplayName, setUserDisplayName] = useState("");
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [observerAdminName, setObserverAdminName] = useState("Urjitam Admin");
  const [authLoading, setAuthLoading] = useState(true);

  const [loginInput, setLoginInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [verifyingLogin, setVerifyingLogin] = useState(false);

  // User's Workspace Rooms (#8 & #9 — Direct access to all rooms without waiting for invite link)
  const [myRooms, setMyRooms] = useState([]);
  const [loadingMyRooms, setLoadingMyRooms] = useState(false);
  const [workspaceTab, setWorkspaceTab] = useState("rooms"); // "rooms" | "create"

  // Theme state (#6 — Eye-friendly Dark & Light themes)
  const [theme, setTheme] = useState("dark");

  // Room & Messages state
  const [deal, setDeal] = useState(null);
  const [dealLoading, setDealLoading] = useState(false);
  const [messages, setMessages] = useState([]);
  const [msgText, setMsgText] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [acceptingTerms, setAcceptingTerms] = useState(false);

  // Header Dropdowns & Auto-hiding Sub-Ribbon
  const [openMenu, setOpenMenu] = useState("");
  const [ribbonHidden, setRibbonHidden] = useState(false);
  const ribbonTimerRef = useRef(null);

  // Reply, Pin & Jump state
  const [replyingTo, setReplyingTo] = useState(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState("");
  const msgRefs = useRef({});
  const msgInputRef = useRef(null);

  // Modals
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [savingMember, setSavingMember] = useState(false);

  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [ticketCompany, setTicketCompany] = useState("");
  const [ticketPhone, setTicketPhone] = useState("");
  const [ticketQuery, setTicketQuery] = useState("");
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [backupConfirmModal, setBackupConfirmModal] = useState(false);

  // Room creation state
  const [newTitle, setNewTitle] = useState("");
  const [partyAName, setPartyAName] = useState("");
  const [partyAEmail, setPartyAEmail] = useState("");
  const [partyBName, setPartyBName] = useState("");
  const [partyBEmail, setPartyBEmail] = useState("");
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const chatBottomRef = useRef(null);
  const fileInputRef = useRef(null);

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

  const triggerRibbonHide = () => {
    setRibbonHidden(true);
    if (ribbonTimerRef.current) clearTimeout(ribbonTimerRef.current);
    ribbonTimerRef.current = setTimeout(() => {
      setRibbonHidden(false);
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (ribbonTimerRef.current) clearTimeout(ribbonTimerRef.current);
    };
  }, []);

  const checkAdminProfile = async (email) => {
    const clean = email.toLowerCase().trim();
    const { data } = await supabase.from("observer_team").select("email, name").eq("email", clean).maybeSingle();
    if (MASTER_ADMINS.includes(clean)) {
      return { isAdmin: true, name: data?.name || "Urjitam Admin" };
    }
    if (data) {
      return { isAdmin: true, name: data.name || "Urjitam Admin" };
    }
    return { isAdmin: false, name: "" };
  };

  const loadDefaultObserverName = async () => {
    const { data } = await supabase.from("observer_team").select("name").limit(1).maybeSingle();
    if (data?.name) setObserverAdminName(data.name);
  };

  const fetchUserAuthorizedRooms = async (email, adminFlag) => {
    if (!email) return;
    setLoadingMyRooms(true);
    const clean = email.toLowerCase().trim();
    const { data: allDeals } = await supabase.from("deals").select("*").order("created_at", { ascending: false });
    const list = allDeals || [];

    const filtered = adminFlag
      ? list
      : list.filter((d) => Boolean(getAuthorizedParticipant(d, clean)));

    setMyRooms(filtered);
    setLoadingMyRooms(false);
    return filtered;
  };
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rid = params.get("room")?.trim().toUpperCase() || "";
    setRoomId(rid);
    loadDefaultObserverName();

    const savedEmail = localStorage.getItem("ds_verified_email")?.toLowerCase().trim() || "";
    if (savedEmail) {
      verifyAndRestoreSession(savedEmail, rid);
    } else {
      setAuthLoading(false);
    }
  }, []);

  const verifyAndRestoreSession = async (email, targetRoomId) => {
    const clean = email.toLowerCase().trim();
    const adminInfo = await checkAdminProfile(clean);

    if (targetRoomId) {
      const { data: roomData } = await supabase.from("deals").select("*").eq("id", targetRoomId).maybeSingle();
      if (!roomData) {
        setLoginError(`Room ${targetRoomId} was not found.`);
        setAuthLoading(false);
        return false;
      }
      const member = getAuthorizedParticipant(roomData, clean);
      if (!adminInfo.isAdmin && !member) {
        localStorage.removeItem("ds_verified_email");
        setUserEmail("");
        setLoginError(`Access Denied: "${clean}" is not registered or invited in this Deal Room.`);
        setAuthLoading(false);
        return false;
      }
      setUserDisplayName(adminInfo.isAdmin ? adminInfo.name : member.name);
    } else {
      setUserDisplayName(adminInfo.isAdmin ? adminInfo.name : clean.split("@")[0]);
    }

    localStorage.setItem("ds_verified_email", clean);
    setUserEmail(clean);
    setIsAdminUser(adminInfo.isAdmin);
    if (adminInfo.isAdmin) setObserverAdminName(adminInfo.name);
    setPartyAEmail(clean);

    const roomsList = await fetchUserAuthorizedRooms(clean, adminInfo.isAdmin);
    if (!targetRoomId && (!roomsList || roomsList.length === 0)) {
      setWorkspaceTab("create");
    }
    setAuthLoading(false);
    return true;
  };

  const handleDirectEmailVerify = async (e) => {
    e.preventDefault();
    const target = loginInput.trim().toLowerCase();
    if (!target) return;
    setVerifyingLogin(true);
    setLoginError("");

    const ok = await verifyAndRestoreSession(target, roomId);
    setVerifyingLogin(false);
    if (!ok && !roomId) {
      setLoginError("Could not verify email. Please check and try again.");
    }
  };

  const handleSignOut = () => {
    localStorage.removeItem("ds_verified_email");
    setUserEmail("");
    setIsAdminUser(false);
    setMyRooms([]);
    setOpenMenu("");
  };

  const enterSpecificRoom = (targetId) => {
    const cleanId = targetId.trim().toUpperCase();
    setRoomId(cleanId);
    setOpenMenu("");
    window.history.pushState({}, "", `/?room=${cleanId}`);
  };

  const returnToWorkspace = () => {
    setRoomId("");
    setDeal(null);
    setMessages([]);
    setOpenMenu("");
    window.history.pushState({}, "", "/");
    if (userEmail) {
      fetchUserAuthorizedRooms(userEmail, isAdminUser);
    }
  };

  const logSilentAdminAction = async (dealObj, actionType, detailsText) => {
    if (!isAdminUser) return;
    await supabase.from("admin_audit_logs").insert({
      admin_email: userEmail,
      admin_name: observerAdminName || "Urjitam Admin",
      deal_id: dealObj?.id || roomId || "",
      project_title: dealObj?.title || "",
      action_type: actionType,
      details: detailsText
    });
  };
  const loadRoomAndMessages = async (rid, currentEmail, adminFlag) => {
    setDealLoading(true);
    const { data: dealData } = await supabase.from("deals").select("*").eq("id", rid).maybeSingle();
    if (!dealData) {
      setDeal(null);
      setDealLoading(false);
      return;
    }

    const member = getAuthorizedParticipant(dealData, currentEmail);
    if (!adminFlag && !member) {
      setDeal(null);
      setDealLoading(false);
      setLoginError(`Access Denied: "${currentEmail}" is not authorized for this Deal Room.`);
      return;
    }

    setDeal(dealData);
    const { data: msgData } = await supabase
      .from("messages")
      .select("*")
      .eq("deal_id", rid)
      .order("created_at", { ascending: true });

    setMessages(msgData || []);
    setDealLoading(false);
  };

  useEffect(() => {
    if (!roomId || !userEmail) return;
    loadRoomAndMessages(roomId, userEmail, isAdminUser);

    const channel = supabase
      .channel(`room-live-${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "deals", filter: `id=eq.${roomId}` }, (payload) => {
        if (payload.new) {
          setDeal(payload.new);
        }
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `deal_id=eq.${roomId}` }, (payload) => {
        setMessages((prev) => {
          if (prev.some((m) => m.id === payload.new.id)) return prev;
          return [...prev, payload.new];
        });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, userEmail, isAdminUser]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const getSenderIdentity = () => {
    if (isAdminUser) {
      return { name: observerAdminName || "Urjitam Admin", role: "Admin" };
    }
    const member = getAuthorizedParticipant(deal, userEmail);
    if (member) {
      return { name: member.name, role: member.role };
    }
    return { name: userDisplayName || "Participant", role: "Member" };
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !partyAName.trim() || !partyBName.trim() || !partyBEmail.trim()) return;
    setCreatingRoom(true);

    const newId = generateRoomCode();
    const pAEmail = (partyAEmail || userEmail).trim().toLowerCase();
    const pBEmail = partyBEmail.trim().toLowerCase();
    const projectTitle = newTitle.trim();
    const nowIso = new Date().toISOString();

    const { error } = await supabase.from("deals").insert({
      id: newId,
      title: projectTitle,
      customer_name: partyAName.trim(),
      customer_email: pAEmail,
      party_b_name: partyBName.trim(),
      party_b_email: pBEmail,
      participants: [],
      status: "active",
      created_at: nowIso
    });

    if (error) {
      alert("Error creating room: " + error.message);
      setCreatingRoom(false);
      return;
    }

    // #1 & #5: Automated Room Creation Welcome Message with Project Name + Creation Date & Time
    await supabase.from("messages").insert({
      deal_id: newId,
      sender_role: "System",
      sender_name: "Deal Shield",
      sender_email: pAEmail,
      content: `🛡️ Welcome to "${projectTitle}" — Protected Deal Room created by ${partyAName.trim()} on ${formatDateTime(nowIso)}. Both ${partyAName.trim()} (Party A) and ${partyBName.trim()} (Party B) must accept the Deal Shield Terms & Conditions before messaging begins.`
    });

    setCreatingRoom(false);
    setNewTitle("");
    setPartyBName("");
    setPartyBEmail("");
    enterSpecificRoom(newId);
  };

  const handleAcceptTermsAndConditions = async () => {
    if (!deal || acceptingTerms) return;
    const identity = getSenderIdentity();
    if (identity.role !== "Party A" && identity.role !== "Party B") return;

    setAcceptingTerms(true);
    const nowStr = formatDateTime(new Date().toISOString());

    await supabase.from("messages").insert([
      {
        deal_id: deal.id,
        sender_role: "System",
        sender_name: "Deal Shield",
        sender_email: userEmail,
        content: `[TC_ACCEPT]${JSON.stringify({ role: identity.role, name: identity.name, time: nowStr })}`
      },
      {
        deal_id: deal.id,
        sender_role: "System",
        sender_name: "Deal Shield",
        sender_email: userEmail,
        content: `✅ ${identity.name} (${identity.role}) accepted the Deal Shield Terms & Conditions on ${nowStr}.`
      }
    ]);

    setAcceptingTerms(false);
  };
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!deal || sendingMsg) return;
    if (deal.status === "closed" || deal.status === "archived") return;

    const terms = computeTermsStatus(deal, messages);
    if (!isAdminUser && !terms.bothAccepted) {
      alert("Both Party A and Party B must accept the Terms & Conditions before sending messages.");
      return;
    }

    const cleanText = msgText.trim();
    if (!cleanText && !selectedFile) return;

    setSendingMsg(true);
    const identity = getSenderIdentity();
    let uploadedUrl = "";
    let uploadedName = "";

    if (selectedFile) {
      const safeName = `${Date.now()}_${selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const path = `${deal.id}/${safeName}`;
      const { error: upErr } = await supabase.storage.from("deal-files").upload(path, selectedFile, { upsert: true });
      if (upErr) {
        alert("File upload failed: " + upErr.message);
        setSendingMsg(false);
        return;
      }
      const { data: pubData } = supabase.storage.from("deal-files").getPublicUrl(path);
      uploadedUrl = pubData?.publicUrl || "";
      uploadedName = selectedFile.name;
    }

    let finalContent = cleanText;
    if (replyingTo) {
      finalContent = `[REPLY_JSON]${JSON.stringify(replyingTo)}\n${cleanText}`;
    }

    const { error } = await supabase.from("messages").insert({
      deal_id: deal.id,
      sender_name: identity.name,
      sender_role: identity.role,
      sender_email: userEmail,
      content: finalContent,
      file_name: uploadedName || null,
      file_url: uploadedUrl || null
    });

    if (error) {
      alert("Failed to send message: " + error.message);
    } else {
      setMsgText("");
      setReplyingTo(null);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
    setSendingMsg(false);
  };

  const startReplyTo = (msgObj, cleanDisplayText) => {
    setReplyingTo({
      id: msgObj.id,
      sender: msgObj.sender_name || "Participant",
      snippet: (cleanDisplayText || msgObj.file_name || "Attachment").slice(0, 95)
    });
    msgInputRef.current?.focus();
  };

  const jumpToMessage = (targetId) => {
    const el = msgRefs.current[targetId];
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedMsgId(targetId);
    setTimeout(() => setHighlightedMsgId(""), 1800);
  };

  const handlePinMessage = async (msgObj, cleanDisplayText) => {
    if (!deal) return;
    const identity = getSenderIdentity();
    const pinPayload = {
      id: msgObj.id,
      sender: msgObj.sender_name || "Participant",
      snippet: (cleanDisplayText || msgObj.file_name || "Pinned Item").slice(0, 110),
      pinnedBy: identity.name
    };
    await supabase.from("messages").insert({
      deal_id: deal.id,
      sender_role: "System",
      sender_name: identity.name,
      sender_email: userEmail,
      content: `[PIN_MSG]${JSON.stringify(pinPayload)}`
    });
  };

  const handleUnpinMessage = async () => {
    if (!deal) return;
    const identity = getSenderIdentity();
    await supabase.from("messages").insert({
      deal_id: deal.id,
      sender_role: "System",
      sender_name: identity.name,
      sender_email: userEmail,
      content: "[UNPIN_MSG]"
    });
  };
  const handleAddParticipant = async (e) => {
    e.preventDefault();
    if (!deal || !newMemberName.trim() || !newMemberEmail.trim()) return;
    setSavingMember(true);

    const cleanEmail = newMemberEmail.trim().toLowerCase();
    const cleanName = newMemberName.trim();
    const identity = getSenderIdentity();

    if (
      deal.customer_email?.toLowerCase() === cleanEmail ||
      deal.party_b_email?.toLowerCase() === cleanEmail ||
      (Array.isArray(deal.participants) && deal.participants.some((p) => p.email?.toLowerCase() === cleanEmail))
    ) {
      alert("This email ID is already authorized in this Deal Room.");
      setSavingMember(false);
      return;
    }

    const existing = Array.isArray(deal.participants) ? deal.participants : [];
    const updatedList = [
      ...existing,
      { name: cleanName, email: cleanEmail, role: "Member", addedBy: identity.role }
    ];

    const { error } = await supabase.from("deals").update({ participants: updatedList }).eq("id", deal.id);
    if (error) {
      alert("Could not add member: " + error.message);
    } else {
      setDeal({ ...deal, participants: updatedList });
      if (isAdminUser) {
        await logSilentAdminAction(deal, "ADD_MEMBER", `Authorized new member ${cleanName} (${cleanEmail}) in "${deal.title}".`);
      } else {
        await supabase.from("messages").insert({
          deal_id: deal.id,
          sender_role: "System",
          sender_name: "Deal Shield",
          sender_email: userEmail,
          content: `👤 ${identity.name} (${identity.role}) authorized ${cleanName} to join "${deal.title}".`
        });
      }
      setNewMemberName("");
      setNewMemberEmail("");
    }
    setSavingMember(false);
  };

  const handleRemoveParticipant = async (memberObj) => {
    if (!deal) return;
    if (!window.confirm(`Remove ${memberObj.name} from "${deal.title}"?`)) return;
    setSavingMember(true);

    const existing = Array.isArray(deal.participants) ? deal.participants : [];
    const updatedList = existing.filter((p) => p.email?.toLowerCase() !== memberObj.email?.toLowerCase());

    const { error } = await supabase.from("deals").update({ participants: updatedList }).eq("id", deal.id);
    if (!error) {
      setDeal({ ...deal, participants: updatedList });
      if (isAdminUser) {
        await logSilentAdminAction(deal, "REMOVE_MEMBER", `Removed member ${memberObj.name} (${memberObj.email}) from "${deal.title}".`);
      } else {
        const identity = getSenderIdentity();
        await supabase.from("messages").insert({
          deal_id: deal.id,
          sender_role: "System",
          sender_name: "Deal Shield",
          sender_email: userEmail,
          content: `🚫 ${identity.name} removed ${memberObj.name} from "${deal.title}".`
        });
      }
    }
    setSavingMember(false);
  };

  const handleRaiseTicketSubmit = async (e) => {
    e.preventDefault();
    if (!deal || !ticketPhone.trim() || !ticketQuery.trim()) return;
    setSubmittingTicket(true);

    const identity = getSenderIdentity();
    const ticketText = [
      "[SUPPORT TICKET]",
      `Project: ${deal.title || deal.id}`,
      `Company: ${ticketCompany.trim() || "Not Specified"}`,
      `Raised By: ${identity.name}`,
      `Role: ${identity.role}`,
      `Email: ${userEmail}`,
      `Phone: ${ticketPhone.trim()}`,
      `Query: ${ticketQuery.trim()}`
    ].join("\n");

    const { error } = await supabase.from("messages").insert({
      deal_id: deal.id,
      sender_name: identity.name,
      sender_role: identity.role,
      sender_email: userEmail,
      content: ticketText
    });

    if (error) {
      alert("Failed to raise ticket: " + error.message);
    } else {
      setTicketModalOpen(false);
      setTicketCompany("");
      setTicketPhone("");
      setTicketQuery("");
    }
    setSubmittingTicket(false);
  };
  const downloadReadOnlyChatBackup = () => {
    if (!deal) return;
    const downloadStamp = formatDateTime(new Date().toISOString());
    const terms = computeTermsStatus(deal, messages);
    const cleanMsgs = messages.filter((m) => {
      const c = String(m.content || "");
      return !c.startsWith("[PIN_MSG]") && !c.startsWith("[UNPIN_MSG]") && !c.startsWith("[TC_ACCEPT]");
    });

    const lines = [
      "====================================================================",
      "URJITAM DEAL SHIELD — LOCKED READ-ONLY AUDIT TRANSCRIPT",
      `Downloaded On: ${downloadStamp} (Non-Editable Security Format)`,
      "====================================================================",
      `Project Name: ${deal.title || "Protected Deal Room"}`,
      `Room Reference: ${deal.id}`,
      `Room Created: ${formatDateTime(deal.created_at)}`,
      `Party A: ${deal.customer_name || "Party A"}`,
      `Party B: ${deal.party_b_name || "Party B"}`,
      `Terms & Conditions Status: ${terms.label}`,
      "--------------------------------------------------------------------",
      ""
    ];

    if (cleanMsgs.length === 0) {
      lines.push("No messages recorded in this Deal Room.");
    } else {
      cleanMsgs.forEach((m) => {
        const { replyTo, body } = parseMessagePayload(m.content);
        let displayBody = stripEmails(body);
        if (body.includes("[SUPPORT TICKET]")) {
          const t = parseTicketMessage(body);
          displayBody = `[SUPPORT TICKET - ${t.company}] Raised by ${t.raisedBy}: ${t.query}`;
        }
        lines.push(`[${formatDateTime(m.created_at)}] ${m.sender_name || "Participant"} (${m.sender_role}):`);
        if (replyTo) {
          lines.push(`   -> Replying to ${replyTo.sender}: ${replyTo.snippet}`);
        }
        lines.push(`   ${displayBody}`);
        if (m.file_name) {
          lines.push(`   [Attachment: ${m.file_name}]`);
        }
        lines.push("");
      });
    }

    lines.push("====================================================================");
    lines.push(`END OF READ-ONLY TRANSCRIPT • ${downloadStamp}`);

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const safeProject = (deal.title || deal.id).replace(/[^a-zA-Z0-9_-]/g, "_");
    a.download = `DealShield_${safeProject}_READ_ONLY.txt`;
    a.click();

    if (isAdminUser) {
      logSilentAdminAction(deal, "DOWNLOAD_BACKUP", `Downloaded Read-Only transcript for "${deal.title}" on ${downloadStamp}.`);
    }
  };

  const handleUniversalShareLink = async () => {
    const shareUrl = `${window.location.origin}/?room=${roomId}`;
    const shareTitle = `Urjitam Deal Shield — ${deal?.title || roomId}`;
    const shareText = `Join our protected Deal Room "${deal?.title || roomId}" on Urjitam Deal Shield.`;

    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        setOpenMenu("");
        return;
      } catch {}
    }

    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2400);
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

  const termsStatus = computeTermsStatus(deal, messages);
  const isLight = theme === "light";
  const isLocked = deal?.status === "closed" || deal?.status === "archived";
  const currentIdentity = getSenderIdentity();
  const canUserAcceptTerms =
    !isAdminUser &&
    ((currentIdentity.role === "Party A" && !termsStatus.partyAAccepted) ||
      (currentIdentity.role === "Party B" && !termsStatus.partyBAccepted));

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
    body {
      background: ${isLight ? "#f4f6f9" : "#0b1120"};
      color: ${isLight ? "#1e293b" : "#e2e8f0"};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      transition: background 0.2s ease, color 0.2s ease;
    }
    .ds-shell { min-height: 100vh; display: flex; flex-direction: column; }
    .ds-header {
      background: ${isLight ? "linear-gradient(135deg, #1e3a8a 0%, #2563eb 78%, #0284c7 100%)" : "linear-gradient(135deg, #111c38 0%, #1e3a8a 78%, #0369a1 100%)"};
      color: #f8fafc;
      padding: 14px 20px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      box-shadow: 0 6px 20px rgba(2, 6, 23, 0.28);
      position: relative;
      z-index: 40;
    }
    .ds-subribbon {
      background: ${isLight ? "#e8eef7" : "#131e36"};
      border-bottom: 1px solid ${isLight ? "#cbd5e1" : "#263659"};
      color: ${isLight ? "#1e3a8a" : "#cbd5e1"};
      padding: 8px 20px;
      font-size: 12px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      overflow: hidden;
      max-height: 110px;
      opacity: 1;
      transition: max-height 0.28s ease, opacity 0.22s ease, padding 0.28s ease;
    }
    .ds-subribbon.hidden { max-height: 0; opacity: 0; padding-top: 0; padding-bottom: 0; border-bottom-width: 0; }
    .ds-card {
      background: ${isLight ? "#ffffff" : "#131c31"};
      border: 1px solid ${isLight ? "#cbd5e1" : "#263659"};
      color: ${isLight ? "#1e293b" : "#e2e8f0"};
      border-radius: 18px;
      padding: 24px;
      box-shadow: ${isLight ? "0 10px 28px rgba(15, 23, 42, 0.06)" : "0 14px 36px rgba(2, 6, 23, 0.5)"};
    }
    .ds-input {
      width: 100%;
      background: ${isLight ? "#f8fafc" : "#0b1120"};
      border: 1.5px solid ${isLight ? "#cbd5e1" : "#334770"};
      color: ${isLight ? "#0f172a" : "#f1f5f9"};
      padding: 11px 14px;
      border-radius: 11px;
      font-size: 14px;
      outline: none;
    }
    .ds-input::placeholder { color: ${isLight ? "#94a3b8" : "#64748b"}; }
    .ds-input:focus { border-color: #3b82f6; box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.2); }
    .ds-btn {
      background: ${isLight ? "#f1f5f9" : "#1b2847"};
      border: 1px solid ${isLight ? "#cbd5e1" : "#334770"};
      color: ${isLight ? "#1e293b" : "#e2e8f0"};
      padding: 8px 13px;
      border-radius: 10px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      text-decoration: none;
      white-space: nowrap;
    }
    .ds-btn:hover { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .ds-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .ds-btn-primary { background: #2563eb; border-color: #3b82f6; color: #ffffff; }
    .ds-btn-header {
      background: rgba(255, 255, 255, 0.14);
      border: 1px solid rgba(255, 255, 255, 0.28);
      color: #ffffff;
      padding: 8px 13px;
      border-radius: 10px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      text-decoration: none;
    }
    .ds-btn-header:hover { background: rgba(255, 255, 255, 0.24); }
    .ds-dropdown {
      position: absolute;
      right: 0;
      top: calc(100% + 8px);
      min-width: 240px;
      background: ${isLight ? "#ffffff" : "#131c31"};
      border: 1.5px solid ${isLight ? "#cbd5e1" : "#334770"};
      border-radius: 14px;
      padding: 8px;
      box-shadow: 0 18px 42px rgba(2, 6, 23, 0.55);
      z-index: 90;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .ds-dd-item {
      width: 100%;
      background: transparent;
      border: none;
      color: ${isLight ? "#1e293b" : "#e2e8f0"};
      padding: 10px 12px;
      border-radius: 9px;
      font-size: 13px;
      font-weight: 600;
      text-align: left;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      text-decoration: none;
    }
    .ds-dd-item:hover { background: ${isLight ? "#eff6ff" : "#1e2d4f"}; color: ${isLight ? "#1d4ed8" : "#ffffff"}; }
    .ds-pin-bar {
      background: ${isLight ? "#eff6ff" : "#15223d"};
      border-bottom: 1px solid ${isLight ? "#bfdbfe" : "#263659"};
      padding: 9px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      cursor: pointer;
    }
    .ds-chat-stream { flex: 1; max-width: 960px; width: 100%; margin: 0 auto; padding: 18px 16px; display: flex; flex-direction: column; gap: 11px; overflow-y: auto; }
    .ds-msg { max-width: 80%; border-radius: 14px; padding: 11px 14px; font-size: 14px; line-height: 1.5; position: relative; transition: box-shadow 0.25s; }
    .ds-msg.mine { align-self: flex-end; background: ${isLight ? "#2563eb" : "#1d4ed8"}; color: #f8fafc; border-bottom-right-radius: 4px; }
    .ds-msg.other { align-self: flex-start; background: ${isLight ? "#ffffff" : "#16213a"}; border: 1px solid ${isLight ? "#cbd5e1" : "#2b3d63"}; color: ${isLight ? "#1e293b" : "#e2e8f0"}; border-bottom-left-radius: 4px; }
    .ds-msg.system { align-self: center; max-width: 92%; background: ${isLight ? "#e2e8f0" : "#182440"}; border: 1px solid ${isLight ? "#cbd5e1" : "#2b3d63"}; color: ${isLight ? "#334155" : "#cbd5e1"}; font-size: 12.5px; text-align: center; border-radius: 12px; padding: 8px 16px; }
    .ds-msg.ticket { align-self: center; max-width: 94%; width: 100%; background: ${isLight ? "#fffbeb" : "#262016"}; border: 1.5px solid #f59e0b; color: ${isLight ? "#78350f" : "#fde68a"}; font-size: 13px; border-radius: 14px; padding: 13px 16px; }
    .ds-msg.flash { box-shadow: 0 0 0 3px #f59e0b, 0 0 22px rgba(245, 158, 11, 0.45); }
    .ds-quote-box { background: rgba(0, 0, 0, 0.16); border-left: 3px solid #38bdf8; border-radius: 7px; padding: 6px 10px; margin-bottom: 6px; font-size: 12px; cursor: pointer; }
    .ds-msg-actions { display: flex; gap: 8px; margin-top: 6px; opacity: 0.8; font-size: 11px; }
    .ds-msg-actions:hover { opacity: 1; }
    .ds-msg-action-btn { background: none; border: none; color: inherit; cursor: pointer; font-size: 11px; font-weight: 600; padding: 0; }
    .ds-msg-action-btn:hover { text-decoration: underline; }
    .ds-composer { background: ${isLight ? "#ffffff" : "#131c31"}; border-top: 1px solid ${isLight ? "#cbd5e1" : "#263659"}; padding: 12px 16px; position: sticky; bottom: 0; z-index: 30; }
  `;
  if (authLoading) {
    return (
      <div style={{ minHeight: "100vh", background: isLight ? "#f4f6f9" : "#0b1120", color: isLight ? "#1e3a8a" : "#93c5fd", display: "flex", alignItems: "center", justifyContent: "center" }}>
        Loading Urjitam Deal Shield...
      </div>
    );
  }

  if (!userEmail) {
    return (
      <>
        <style>{PAGE_STYLES}</style>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div className="ds-card" style={{ width: "100%", maxWidth: 440 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <h2 style={{ fontSize: 20, fontWeight: 800 }}>🛡️ Urjitam Deal Shield</h2>
              <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="ds-btn">
                {isLight ? "🌙 Dark" : "☀️ Light"}
              </button>
            </div>
            <p style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8", marginBottom: 18, lineHeight: 1.55 }}>
              {roomId
                ? "Enter your verified or invited email ID to enter this protected Deal Room directly."
                : "Sign in with your registered email ID to access your active Deal Rooms or start a new deal."}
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
                placeholder="Enter your email ID..."
                className="ds-input"
              />
              <button disabled={verifyingLogin} type="submit" className="ds-btn ds-btn-primary" style={{ justifyContent: "center", padding: 12, fontSize: 14 }}>
                {verifyingLogin ? "Verifying Access..." : "Continue to Deal Shield →"}
              </button>
            </form>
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
              <h1 style={{ fontSize: 19, fontWeight: 800 }}>Deal Room Workspace</h1>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="ds-btn-header">
                {isLight ? "🌙 Dark" : "☀️ Light"}
              </button>
              {isAdminUser && (
                <a href="/admin" className="ds-btn-header">Admin Console →</a>
              )}
              <button type="button" onClick={handleSignOut} className="ds-btn-header">Sign Out</button>
            </div>
          </div>

          <div style={{ maxWidth: 760, width: "100%", margin: "28px auto", padding: "0 16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
              <div style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8" }}>
                Signed in as <strong>{userEmail}</strong> {isAdminUser ? "(Admin)" : ""}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => {
                    setWorkspaceTab("rooms");
                    fetchUserAuthorizedRooms(userEmail, isAdminUser);
                  }}
                  className={`ds-btn ${workspaceTab === "rooms" ? "ds-btn-primary" : ""}`}
                >
                  📂 My Deal Rooms ({myRooms.length})
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceTab("create")}
                  className={`ds-btn ${workspaceTab === "create" ? "ds-btn-primary" : ""}`}
                >
                  + Create New Deal Room
                </button>
              </div>
            </div>

            {workspaceTab === "rooms" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {loadingMyRooms ? (
                  <div className="ds-card" style={{ textAlign: "center" }}>Loading your authorized Deal Rooms...</div>
                ) : myRooms.length === 0 ? (
                  <div className="ds-card" style={{ textAlign: "center", padding: 36 }}>
                    <h3 style={{ fontSize: 17, marginBottom: 8 }}>No Active Deal Rooms Found</h3>
                    <p style={{ fontSize: 13, color: isLight ? "#64748b" : "#94a3b8", marginBottom: 16 }}>
                      You have not been invited to any Deal Rooms yet. Start a new protected Deal Room below.
                    </p>
                    <button type="button" onClick={() => setWorkspaceTab("create")} className="ds-btn ds-btn-primary" style={{ padding: "10px 18px" }}>
                      + Create Your First Deal Room
                    </button>
                  </div>
                ) : (
                  myRooms.map((r) => {
                    const roleBadge = isAdminUser
                      ? "Admin Observer"
                      : getAuthorizedParticipant(r, userEmail)?.role || "Member";
                    return (
                      <div key={r.id} className="ds-card" style={{ padding: "18px 20px", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <h3 style={{ fontSize: 17, fontWeight: 800 }}>{r.title || `Room ${r.id}`}</h3>
                            <span style={{ fontSize: 10.5, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: isLight ? "#e0e7ff" : "#1e2d4f", color: isLight ? "#1d4ed8" : "#93c5fd" }}>
                              {roleBadge}
                            </span>
                            <span style={{ fontSize: 10.5, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: r.status === "active" ? "rgba(16,185,129,0.18)" : "rgba(239,68,68,0.18)", color: r.status === "active" ? "#10b981" : "#ef4444" }}>
                              {String(r.status || "active").toUpperCase()}
                            </span>
                          </div>
                          <div style={{ fontSize: 12.5, color: isLight ? "#475569" : "#94a3b8", marginTop: 5 }}>
                            <strong>Parties:</strong> {r.customer_name || "Party A"} &amp; {r.party_b_name || "Party B"} &nbsp;•&nbsp;
                            <strong>Created:</strong> {formatDateTime(r.created_at)}
                          </div>
                        </div>
                        <button type="button" onClick={() => enterSpecificRoom(r.id)} className="ds-btn ds-btn-primary" style={{ padding: "10px 16px" }}>
                          Enter Room →
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              <div className="ds-card">
                <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>Create New Deal Room</h2>
                <p style={{ fontSize: 12.5, color: isLight ? "#475569" : "#94a3b8", marginBottom: 16 }}>
                  Once created, both Party A and Party B can sign in directly using their email IDs—no invitation link required.
                </p>
                <form onSubmit={handleCreateRoom} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 5 }}>Project Name *</label>
                    <input type="text" required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. Solar EPC Supply Contract" className="ds-input" />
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
            )}
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      <style>{PAGE_STYLES}</style>
      <div className="ds-shell" onClick={() => openMenu && setOpenMenu("")}>
        <div className="ds-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", color: "#bae6fd" }}>
                🛡️ URJITAM DEAL SHIELD
              </span>
              <span style={{ background: "rgba(16, 185, 129, 0.22)", border: "1px solid #34d399", color: "#d1fae5", fontSize: 10.5, fontWeight: 700, padding: "2px 9px", borderRadius: 999 }}>
                👁️ Observed by Urjitam Admin ({observerAdminName})
              </span>
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 800, marginTop: 3, color: "#ffffff" }}>
              {deal?.title || (dealLoading ? "Loading Project..." : `Deal Room ${roomId}`)}
            </h1>
          </div>

          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }} onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={returnToWorkspace} className="ds-btn-header">
              ← All Rooms
            </button>

            <div style={{ position: "relative" }}>
              <button type="button" onClick={() => setOpenMenu(openMenu === "quick" ? "" : "quick")} className="ds-btn-header">
                ⚡ Quick Actions ▾
              </button>
              {openMenu === "quick" && (
                <div className="ds-dropdown">
                  <button type="button" onClick={handleUniversalShareLink} className="ds-dd-item">
                    <span>{copiedLink ? "✓ Room Link Copied!" : "🔗 Copy Direct Room Link"}</span>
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
                    <a href="/admin" className="ds-dd-item">
                      <span>🛡️ Admin Command Center</span>
                    </a>
                  )}
                  <button type="button" onClick={handleSignOut} className="ds-dd-item" style={{ color: "#ef4444" }}>
                    <span>🚪 Sign Out</span>
                  </button>
                </div>
              )}
            </div>

            <div style={{ position: "relative" }}>
              <button type="button" onClick={() => setOpenMenu(openMenu === "deal" ? "" : "deal")} className="ds-btn-header">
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
                    <span>🔒 Download Read-Only Backup</span>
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
        {deal && (
          <div className={`ds-subribbon ${ribbonHidden ? "hidden" : ""}`}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center" }}>
              <span><strong>Created:</strong> {formatDateTime(deal.created_at)}</span>
              <span>
                <strong>T&amp;C Status:</strong>{" "}
                <span style={{ fontWeight: 700, color: termsStatus.bothAccepted ? "#10b981" : "#f59e0b" }}>
                  {termsStatus.label}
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

        {deal && !termsStatus.bothAccepted && (
          <div style={{ background: isLight ? "#fffbeb" : "#1f1b13", borderBottom: "1.5px solid #f59e0b", padding: "14px 20px" }}>
            <div style={{ maxWidth: 960, margin: "0 auto", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div style={{ flex: 1, minWidth: 260 }}>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: isLight ? "#b45309" : "#fbbf24", marginBottom: 4 }}>
                  📜 Mandatory Deal Shield Terms &amp; Conditions — Acceptance Required
                </div>
                <p style={{ fontSize: 12.5, color: isLight ? "#78350f" : "#fde68a", lineHeight: 1.5 }}>
                  All messages, commitments, and uploaded documents in <strong>{deal.title}</strong> are permanently timestamped and audited by Urjitam Deal Shield. Chatting remains locked until both <strong>{deal.customer_name || "Party A"}</strong> ({termsStatus.partyAAccepted ? "✓ Accepted" : "Pending"}) and <strong>{deal.party_b_name || "Party B"}</strong> ({termsStatus.partyBAccepted ? "✓ Accepted" : "Pending"}) accept these terms.
                </p>
              </div>
              {canUserAcceptTerms && (
                <button
                  disabled={acceptingTerms}
                  type="button"
                  onClick={handleAcceptTermsAndConditions}
                  className="ds-btn ds-btn-primary"
                  style={{ padding: "10px 18px", fontSize: 13 }}
                >
                  {acceptingTerms ? "Recording Acceptance..." : "✓ I Accept Terms & Conditions"}
                </button>
              )}
            </div>
          </div>
        )}

        {activePin && (
          <div className="ds-pin-bar" onClick={() => jumpToMessage(activePin.id)} title="Click to jump to pinned message">
            <div style={{ minWidth: 0 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#3b82f6", display: "block" }}>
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
        {!dealLoading && !deal ? (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 32, textAlign: "center" }}>
            <h3 style={{ color: "#ef4444", marginBottom: 8, fontSize: 18 }}>Deal Room Not Accessible</h3>
            <p style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8", marginBottom: 16 }}>
              {loginError || `Room ${roomId} was not found or your email is not authorized.`}
            </p>
            <button type="button" onClick={returnToWorkspace} className="ds-btn ds-btn-primary">Return to Workspace</button>
          </div>
        ) : (
          <>
            <div className="ds-chat-stream" onScroll={triggerRibbonHide}>
              {deal && (
                <div style={{ alignSelf: "center", fontSize: 11.5, color: isLight ? "#64748b" : "#94a3b8", padding: "4px 12px", borderRadius: 999, background: isLight ? "#e2e8f0" : "#152038" }}>
                  🗓️ Deal Room <strong>{deal.title}</strong> created on <strong>{formatDateTime(deal.created_at)}</strong>
                </div>
              )}

              {messages.map((m) => {
                const raw = String(m.content || "");
                if (raw.startsWith("[PIN_MSG]") || raw.startsWith("[UNPIN_MSG]") || raw.startsWith("[TC_ACCEPT]")) return null;

                const { replyTo, body } = parseMessagePayload(raw);
                const isTicketMsg = body.includes("[SUPPORT TICKET]");
                const isSys = m.sender_role === "System";
                const isMine = m.sender_email?.toLowerCase() === userEmail && !isSys && !isTicketMsg;

                if (isTicketMsg) {
                  const tInfo = parseTicketMessage(body);
                  return (
                    <div
                      key={m.id}
                      ref={(el) => { msgRefs.current[m.id] = el; }}
                      className={`ds-msg ticket ${highlightedMsgId === m.id ? "flash" : ""}`}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6, marginBottom: 6 }}>
                        <strong style={{ fontSize: 13.5 }}>🎫 Support Ticket Raised — {tInfo.company}</strong>
                        <span style={{ fontSize: 11, opacity: 0.85 }}>{formatDateTime(m.created_at)}</span>
                      </div>
                      <div style={{ fontSize: 12, marginBottom: 6 }}>
                        <strong>Raised By:</strong> {tInfo.raisedBy} ({tInfo.role})
                      </div>
                      <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
                        <strong>Details / Query:</strong> {stripEmails(tInfo.query)}
                      </div>
                    </div>
                  );
                }

                const displayBody = stripEmails(body);

                return (
                  <div
                    key={m.id}
                    ref={(el) => { msgRefs.current[m.id] = el; }}
                    className={`ds-msg ${isSys ? "system" : isMine ? "mine" : "other"} ${highlightedMsgId === m.id ? "flash" : ""}`}
                  >
                    {!isSys && (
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
                          style={{ color: isMine ? "#bae6fd" : "#3b82f6", fontSize: 12, fontWeight: 600, textDecoration: "underline" }}
                        >
                          📎 {m.file_name}
                        </a>
                      </div>
                    )}

                    {!isSys && !isLocked && termsStatus.bothAccepted && (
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
            <div className="ds-composer">
              {isLocked ? (
                <div style={{ background: "rgba(239,68,68,0.14)", border: "1px solid #ef4444", color: isLight ? "#b91c1c" : "#fca5a5", padding: 12, borderRadius: 11, textAlign: "center", fontSize: 13, fontWeight: 600 }}>
                  🔒 {deal?.title || `Room ${roomId}`} is {String(deal.status).toUpperCase()} and read-only.
                </div>
              ) : !isAdminUser && !termsStatus.bothAccepted ? (
                <div style={{ background: isLight ? "#fef3c7" : "#262016", border: "1px solid #f59e0b", color: isLight ? "#92400e" : "#fcd34d", padding: 12, borderRadius: 11, textAlign: "center", fontSize: 13, fontWeight: 600 }}>
                  ⏳ Chatting is locked until both <strong>{deal?.customer_name || "Party A"}</strong> and <strong>{deal?.party_b_name || "Party B"}</strong> accept the Terms &amp; Conditions above.
                </div>
              ) : (
                <form onSubmit={handleSendMessage} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {replyingTo && (
                    <div style={{ background: isLight ? "#eff6ff" : "#182440", borderLeft: "3px solid #3b82f6", padding: "7px 12px", borderRadius: 8, fontSize: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, color: "#3b82f6" }}>↩ Replying to {replyingTo.sender}</div>
                        <div style={{ color: isLight ? "#475569" : "#cbd5e1", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {replyingTo.snippet}
                        </div>
                      </div>
                      <button type="button" onClick={() => setReplyingTo(null)} style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer", fontSize: 15, marginLeft: 10 }}>✕</button>
                    </div>
                  )}

                  {selectedFile && (
                    <div style={{ background: isLight ? "#f1f5f9" : "#182440", border: "1px solid #3b82f6", padding: "6px 12px", borderRadius: 8, fontSize: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span>📎 Ready to upload: <strong>{selectedFile.name}</strong></span>
                      <button type="button" onClick={() => { setSelectedFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }} style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer" }}>✕</button>
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 10 }}>
                    <input
                      ref={fileInputRef}
                      type="file"
                      onChange={(e) => {
                        const fileList = e.target.files;
                        setSelectedFile(fileList && fileList.length > 0 ? fileList.item(0) : null);
                      }}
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
        {membersModalOpen && (
          <div
            onClick={() => setMembersModalOpen(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}
          >
            <div onClick={(e) => e.stopPropagation()} className="ds-card" style={{ width: "100%", maxWidth: 460 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <h3 style={{ fontSize: 18, fontWeight: 800 }}>👥 Group Members ({groupMembersList.length})</h3>
                <button type="button" onClick={() => setMembersModalOpen(false)} className="ds-btn" style={{ padding: "4px 9px" }}>✕</button>
              </div>
              <p style={{ fontSize: 12.5, color: isLight ? "#475569" : "#94a3b8", marginBottom: 14 }}>
                Authorized members can sign in directly using their email ID—no invitation link required.
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 220, overflowY: "auto", marginBottom: 16 }}>
                {groupMembersList.map((m, idx) => (
                  <div
                    key={`${m.name}-${idx}`}
                    style={{ background: isLight ? "#f8fafc" : "#0b1120", border: `1px solid ${isLight ? "#cbd5e1" : "#263659"}`, borderRadius: 10, padding: "9px 12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}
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
                <form onSubmit={handleAddParticipant} style={{ borderTop: `1px solid ${isLight ? "#e2e8f0" : "#263659"}`, paddingTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>➕ Authorize New Member</div>
                  <input type="text" required value={newMemberName} onChange={(e) => setNewMemberName(e.target.value)} placeholder="Member Full Name *" className="ds-input" />
                  <input type="email" required value={newMemberEmail} onChange={(e) => setNewMemberEmail(e.target.value)} placeholder="Member Email ID *" className="ds-input" />
                  <button disabled={savingMember} type="submit" className="ds-btn ds-btn-primary" style={{ justifyContent: "center", padding: 10 }}>
                    {savingMember ? "Adding Member..." : "✓ Authorize Member"}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {ticketModalOpen && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.82)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}>
            <div className="ds-card" style={{ width: "100%", maxWidth: 440, border: "1.5px solid #3b82f6" }}>
              <h3 style={{ fontSize: 18, marginBottom: 6 }}>🎫 Raise Support Ticket</h3>
              <p style={{ fontSize: 12.5, color: isLight ? "#475569" : "#94a3b8", marginBottom: 14 }}>
                Project: <strong>{deal?.title || roomId}</strong>
              </p>
              <form onSubmit={handleRaiseTicketSubmit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Company Name</label>
                  <input type="text" value={ticketCompany} onChange={(e) => setTicketCompany(e.target.value)} placeholder="Your company name..." className="ds-input" />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Contact Phone Number *</label>
                  <input type="tel" required value={ticketPhone} onChange={(e) => setTicketPhone(e.target.value)} placeholder="+91 98765 43210" className="ds-input" />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Support Details / Query *</label>
                  <textarea
                    required
                    rows={3}
                    value={ticketQuery}
                    onChange={(e) => setTicketQuery(e.target.value)}
                    placeholder="Describe your issue or request for Urjitam Deal Shield Team..."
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

        {backupConfirmModal && (
          <div
            onClick={() => setBackupConfirmModal(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(2, 6, 23, 0.78)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}
          >
            <div onClick={(e) => e.stopPropagation()} className="ds-card" style={{ width: "100%", maxWidth: 420 }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 8 }}>🔒 Download Read-Only Chat Backup</h3>
              <p style={{ fontSize: 13, color: isLight ? "#475569" : "#cbd5e1", lineHeight: 1.55, marginBottom: 18 }}>
                For audit security, this backup is generated in a locked <strong>Read-Only format</strong> stamped with the current date and time and cannot be edited.
              </p>
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setBackupConfirmModal(false)} className="ds-btn">Cancel</button>
                <button
                  type="button"
                  onClick={() => {
                    setBackupConfirmModal(false);
                    downloadReadOnlyChatBackup();
                  }}
                  className="ds-btn ds-btn-primary"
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
