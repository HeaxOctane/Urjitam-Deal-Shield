"use client";

export const dynamic = "force-dynamic";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key"
);

const ADMIN_EMAILS = [
  "tohexaoctane@gmail.com",
  "admin@urjitam.com"
];

const ADMIN_NAMES = {
  "tohexaoctane@gmail.com": "Urjitam Super Admin",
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

function stripEmails(text) {
  return String(text || "").replace(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    "[Protected Contact]"
  );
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

function parseTicketMessage(body) {
  const lines = String(body || "").split("\n");
  let company = "Not Specified";
  let raisedBy = "Participant";
  let role = "Member";
  const queryLines = [];

  for (const line of lines) {
    if (line.startsWith("[SUPPORT TICKET]")) continue;
    if (line.startsWith("Company:")) company = line.replace("Company:", "").trim();
    else if (line.startsWith("Raised By:")) raisedBy = line.replace("Raised By:", "").trim();
    else if (line.startsWith("Role:")) role = line.replace("Role:", "").trim();
    else if (line.startsWith("Details:")) queryLines.push(line.replace("Details:", "").trim());
    else if (line.trim()) queryLines.push(line.trim());
  }

  return { company, raisedBy, role, query: queryLines.join("\n") };
}

function getAuthorizedParticipant(dealObj, email) {
  if (!dealObj || !email) return null;
  const clean = email.trim().toLowerCase();

  if (dealObj.customer_email?.toLowerCase() === clean) {
    return {
      name: dealObj.customer_name || "Party A",
      email: clean,
      role: "Party A",
      isMainParty: true
    };
  }
  if (dealObj.party_b_email?.toLowerCase() === clean) {
    return {
      name: dealObj.party_b_name || "Party B",
      email: clean,
      role: "Party B",
      isMainParty: true
    };
  }

  const list = Array.isArray(dealObj.participants) ? dealObj.participants : [];
  const found = list.find((p) => p?.email?.toLowerCase() === clean);
  if (found) {
    return {
      name: found.name || "Member",
      email: clean,
      role: "Member",
      isMainParty: false
    };
  }
  return null;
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
export default function DealShieldApp() {
  const [theme, setTheme] = useState("light");
  const [roomId, setRoomId] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [loginInput, setLoginInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [verifyingLogin, setVerifyingLogin] = useState(false);

  const [workspaceTab, setWorkspaceTab] = useState("rooms");
  const [myRooms, setMyRooms] = useState([]);
  const [loadingMyRooms, setLoadingMyRooms] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [partyAName, setPartyAName] = useState("");
  const [partyAEmail, setPartyAEmail] = useState("");
  const [partyBName, setPartyBName] = useState("");
  const [partyBEmail, setPartyBEmail] = useState("");
  const [creatingRoom, setCreatingRoom] = useState(false);

  const [deal, setDeal] = useState(null);
  const [dealLoading, setDealLoading] = useState(false);
  const [messages, setMessages] = useState([]);
  const [msgText, setMsgText] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);
  const [acceptingTerms, setAcceptingTerms] = useState(false);

  const [openMenu, setOpenMenu] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [ribbonHidden, setRibbonHidden] = useState(false);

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

  const chatBottomRef = useRef(null);
  const msgRefs = useRef({});
  const msgInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const ribbonTimerRef = useRef(null);

  const isAdminUser = ADMIN_EMAILS.includes(userEmail);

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

    const params = new URLSearchParams(window.location.search);
    const urlRoom = (params.get("room") || "").trim();
    if (urlRoom) setRoomId(urlRoom);

    const savedEmail = (localStorage.getItem("ds_verified_email") || "").trim().toLowerCase();
    if (savedEmail) {
      setUserEmail(savedEmail);
      setPartyAEmail(savedEmail);
    }
    setAuthLoading(false);
  }, []);

  useEffect(() => {
    if (!userEmail) return;
    if (roomId) loadProtectedRoom(roomId, userEmail);
    else fetchUserAuthorizedRooms(userEmail, ADMIN_EMAILS.includes(userEmail));
  }, [userEmail, roomId]);

  useEffect(() => {
    if (!roomId || !deal) return;

    const channel = supabase
      .channel("room-live-" + roomId)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: "deal_id=eq." + roomId },
        (payload) => {
          setMessages((prev) =>
            prev.some((m) => m.id === payload.new.id) ? prev : [...prev, payload.new]
          );
          setTimeout(() => chatBottomRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "deals", filter: "id=eq." + roomId },
        (payload) => {
          setDeal(payload.new);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, deal?.id]);

  const handleChatScrollAndIdle = () => {
    setRibbonHidden(true);
    if (ribbonTimerRef.current) clearTimeout(ribbonTimerRef.current);
    ribbonTimerRef.current = setTimeout(() => {
      setRibbonHidden(false);
    }, 1500);
  };

  useEffect(() => {
    return () => {
      if (ribbonTimerRef.current) clearTimeout(ribbonTimerRef.current);
    };
  }, []);
  const toggleThemeMode = (nextTheme) => {
    setTheme(nextTheme);
    localStorage.setItem("ds_theme", nextTheme);
  };

  const fetchUserAuthorizedRooms = async (emailToUse, isAdminFlag) => {
    setLoadingMyRooms(true);
    const { data, error } = await supabase
      .from("deals")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      if (isAdminFlag) {
        setMyRooms(data);
      } else {
        const clean = emailToUse.trim().toLowerCase();
        setMyRooms(data.filter((d) => Boolean(getAuthorizedParticipant(d, clean))));
      }
    }
    setLoadingMyRooms(false);
  };

  const loadProtectedRoom = async (targetRoomId, emailToVerify) => {
    setDealLoading(true);
    setLoginError("");
    const { data: dealData, error } = await supabase
      .from("deals")
      .select("*")
      .eq("id", targetRoomId)
      .single();

    if (error || !dealData) {
      setDeal(null);
      setDealLoading(false);
      setLoginError('Deal Room "' + targetRoomId + '" was not found.');
      return;
    }

    const isAdminFlag = ADMIN_EMAILS.includes(emailToVerify.toLowerCase());
    const participant = getAuthorizedParticipant(dealData, emailToVerify);

    if (!isAdminFlag && !participant) {
      setDeal(null);
      setDealLoading(false);
      setUserEmail("");
      localStorage.removeItem("ds_verified_email");
      setLoginError("Access Denied: Your email ID is not registered in this Deal Room.");
      return;
    }

    setDeal(dealData);
    const { data: msgData } = await supabase
      .from("messages")
      .select("*")
      .eq("deal_id", targetRoomId)
      .order("created_at", { ascending: true });

    if (msgData) setMessages(msgData);
    setDealLoading(false);
    setTimeout(() => chatBottomRef.current?.scrollIntoView({ behavior: "auto" }), 120);
  };

  const handleDirectEmailVerify = async (e) => {
    e.preventDefault();
    const clean = loginInput.trim().toLowerCase();
    if (!clean || !clean.includes("@")) {
      setLoginError("Please enter a valid personal or business email address.");
      return;
    }

    setVerifyingLogin(true);
    setLoginError("");

    const isAdminFlag = ADMIN_EMAILS.includes(clean);

    if (roomId) {
      const { data: dealData } = await supabase
        .from("deals")
        .select("*")
        .eq("id", roomId)
        .single();

      if (!dealData) {
        setLoginError('Deal Room "' + roomId + '" was not found.');
        setVerifyingLogin(false);
        return;
      }

      if (!isAdminFlag && !getAuthorizedParticipant(dealData, clean)) {
        setLoginError("This email ID is not authorized for this Deal Room. Ask Party A, Party B, or Urjitam Admin to add your email.");
        setVerifyingLogin(false);
        return;
      }
    }

    localStorage.setItem("ds_verified_email", clean);
    setUserEmail(clean);
    setPartyAEmail(clean);
    setVerifyingLogin(false);
  };

  const handleSignOut = () => {
    localStorage.removeItem("ds_verified_email");
    setUserEmail("");
    setDeal(null);
    setMessages([]);
    setOpenMenu("");
  };

  const enterSpecificRoom = (targetId) => {
    const url = new URL(window.location.href);
    url.searchParams.set("room", targetId);
    window.history.pushState({}, "", url.toString());
    setRoomId(targetId);
    setOpenMenu("");
  };

  const returnToWorkspace = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    window.history.pushState({}, "", url.toString());
    setRoomId("");
    setDeal(null);
    setMessages([]);
    setOpenMenu("");
    fetchUserAuthorizedRooms(userEmail, isAdminUser);
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !partyAEmail.trim() || !partyBEmail.trim()) return;
    setCreatingRoom(true);

    const newRoomId = "DS-" + Math.floor(100000 + Math.random() * 900000);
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
      alert("Could not create Deal Room: " + error.message);
      setCreatingRoom(false);
      return;
    }

    await supabase.from("messages").insert({
      deal_id: newRoomId,
      sender_role: "System",
      sender_name: "Deal Shield",
      sender_email: userEmail,
      content: '🛡️ Protected Deal Room "' + payload.title + '" initialized. Both Party A and Party B must accept the Urjitam Deal Shield Terms & Conditions to unlock messaging.'
    });

    setCreatingRoom(false);
    setNewTitle("");
    setPartyBName("");
    setPartyBEmail("");
    enterSpecificRoom(newRoomId);
  };

  const currentIdentity = useMemo(() => {
    if (isAdminUser) {
      return {
        name: ADMIN_NAMES[userEmail] || "Urjitam Admin",
        role: "Admin Mode",
        isMainParty: false
      };
    }
    return (
      getAuthorizedParticipant(deal, userEmail) || {
        name: "Member",
        role: "Member",
        isMainParty: false
      }
    );
  }, [deal, userEmail, isAdminUser]);

  const termsStatus = useMemo(() => computeTermsStatus(deal, messages), [deal, messages]);

  const canUserAcceptTerms =
    !isAdminUser &&
    deal &&
    deal.status === "active" &&
    ((currentIdentity.role === "Party A" && !termsStatus.partyAAccepted) ||
      (currentIdentity.role === "Party B" && !termsStatus.partyBAccepted));

  const handleAcceptTermsAndConditions = async () => {
    if (!canUserAcceptTerms || acceptingTerms) return;
    setAcceptingTerms(true);

    const acceptedAt = new Date().toISOString();
    const roleLabel = currentIdentity.role;
    const willUnlockBoth =
      (roleLabel === "Party A" && termsStatus.partyBAccepted) ||
      (roleLabel === "Party B" && termsStatus.partyAAccepted);

    const updateFields =
      roleLabel === "Party A"
        ? { party_a_tc_accepted: true }
        : { party_b_tc_accepted: true };

    await supabase.from("deals").update(updateFields).eq("id", roomId);

    const tcLogPayload = JSON.stringify({
      role: roleLabel,
      name: currentIdentity.name,
      acceptedAt
    });

    await supabase.from("messages").insert([
      {
        deal_id: roomId,
        sender_role: "System",
        sender_name: "Deal Shield",
        sender_email: userEmail,
        content: "[TC_ACCEPT]" + tcLogPayload
      },
      {
        deal_id: roomId,
        sender_role: "System",
        sender_name: "Deal Shield",
        sender_email: userEmail,
        content: willUnlockBoth
          ? '[TC_NOTIFY]✓ Accepted by ' + roleLabel + ' (' + currentIdentity.name + ') on ' + formatDateTime(acceptedAt) + '. Both parties have now accepted — Deal Room "' + deal.title + '" is now ACTIVE!'
          : "[TC_NOTIFY]✓ Accepted by " + roleLabel + " (" + currentIdentity.name + ") on " + formatDateTime(acceptedAt) + ". Awaiting acceptance from " + (roleLabel === "Party A" ? "Party B" : "Party A") + "."
      }
    ]);

    setDeal((prev) => (prev ? { ...prev, ...updateFields } : prev));
    setAcceptingTerms(false);
  };

  const activePin = useMemo(() => {
    let current = null;
    for (const m of messages) {
      const raw = String(m.content || "");
      if (raw.startsWith("[PIN_MSG]")) {
        try {
          current = JSON.parse(raw.slice(9));
        } catch {}
      } else if (raw.startsWith("[UNPIN_MSG]")) {
        current = null;
      }
    }
    return current;
  }, [messages]);

  const groupMembersList = useMemo(() => {
    if (!deal) return [];
    const list = [
      {
        name: deal.customer_name || "Party A",
        email: deal.customer_email,
        role: "Party A",
        isMainParty: true,
        removable: false
      },
      {
        name: deal.party_b_name || "Party B",
        email: deal.party_b_email,
        role: "Party B",
        isMainParty: true,
        removable: false
      }
    ];

    const extra = Array.isArray(deal.participants) ? deal.participants : [];
    extra.forEach((p) => {
      if (p?.email) {
        list.push({
          name: p.name || "Member",
          email: p.email,
          role: "Member",
          isMainParty: false,
          addedBy: p.addedBy || "Participant",
          removable: true
        });
      }
    });
    return list;
  }, [deal]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!deal || deal.status !== "active") return;
    if (!isAdminUser && !termsStatus.bothAccepted) return;
    if (!msgText.trim() && !selectedFile) return;

    setSendingMsg(true);
    let uploadedUrl = null;
    let uploadedName = null;

    if (selectedFile) {
      const safeName = Date.now() + "_" + selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filePath = roomId + "/" + safeName;
      const { error: upErr } = await supabase.storage
        .from("deal-attachments")
        .upload(filePath, selectedFile);

      if (!upErr) {
        const { data: pubData } = supabase.storage
          .from("deal-attachments")
          .getPublicUrl(filePath);
        uploadedUrl = pubData?.publicUrl || null;
        uploadedName = selectedFile.name;
      }
    }

    let finalContent = msgText.trim();
    if (replyingTo) {
      finalContent = "[REPLY_JSON]" + JSON.stringify(replyingTo) + "\n" + finalContent;
    }

    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: currentIdentity.role,
      sender_name: currentIdentity.name,
      sender_email: userEmail,
      content: finalContent,
      file_url: uploadedUrl,
      file_name: uploadedName
    });

    setMsgText("");
    setSelectedFile(null);
    setReplyingTo(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setSendingMsg(false);
    setTimeout(() => chatBottomRef.current?.scrollIntoView({ behavior: "smooth" }), 90);
  };

  const startReplyTo = (m, cleanText) => {
    setReplyingTo({
      id: m.id,
      sender: m.sender_name || m.sender_role,
      snippet: (cleanText || m.file_name || "Attachment").slice(0, 95)
    });
    msgInputRef.current?.focus();
  };

  const jumpToMessage = (targetId) => {
    const el = msgRefs.current[targetId];
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedMsgId(targetId);
    setTimeout(() => setHighlightedMsgId(null), 1800);
  };

  const handlePinMessage = async (m, cleanText) => {
    const pinObj = {
      id: m.id,
      sender: m.sender_name || m.sender_role,
      snippet: (cleanText || m.file_name || "Attachment").slice(0, 110)
    };
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: "System",
      sender_name: "Deal Shield",
      sender_email: userEmail,
      content: "[PIN_MSG]" + JSON.stringify(pinObj)
    });
  };

  const handleUnpinMessage = async () => {
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: "System",
      sender_name: "Deal Shield",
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
    const existing = Array.isArray(deal.participants) ? deal.participants : [];

    if (
      deal.customer_email?.toLowerCase() === cleanEmail ||
      deal.party_b_email?.toLowerCase() === cleanEmail ||
      existing.some((p) => p.email?.toLowerCase() === cleanEmail)
    ) {
      alert("This email is already authorized in this Deal Room.");
      setSavingMember(false);
      return;
    }

    const updatedList = [
      ...existing,
      {
        name: cleanName,
        email: cleanEmail,
        role: "Member",
        addedBy: isAdminUser ? "Admin" : currentIdentity.name
      }
    ];

    const { error } = await supabase
      .from("deals")
      .update({ participants: updatedList })
      .eq("id", roomId);

    if (!error) {
      setDeal((prev) => (prev ? { ...prev, participants: updatedList } : prev));
      if (!isAdminUser) {
        await supabase.from("messages").insert({
          deal_id: roomId,
          sender_role: "System",
          sender_name: "Deal Shield",
          sender_email: userEmail,
          content: "👤 " + currentIdentity.name + " (" + currentIdentity.role + ") authorized " + cleanName + " as a Member."
        });
      }
      setNewMemberName("");
      setNewMemberEmail("");
    }
    setSavingMember(false);
  };

  const handleRemoveParticipant = async (memberObj) => {
    if (!deal || !memberObj.removable) return;
    if (!window.confirm("Remove " + memberObj.name + " from this Deal Room?")) return;
    setSavingMember(true);

    const existing = Array.isArray(deal.participants) ? deal.participants : [];
    const updatedList = existing.filter(
      (p) => p.email?.toLowerCase() !== memberObj.email.toLowerCase()
    );

    const { error } = await supabase
      .from("deals")
      .update({ participants: updatedList })
      .eq("id", roomId);

    if (!error) {
      setDeal((prev) => (prev ? { ...prev, participants: updatedList } : prev));
      if (!isAdminUser) {
        await supabase.from("messages").insert({
          deal_id: roomId,
          sender_role: "System",
          sender_name: "Deal Shield",
          sender_email: userEmail,
          content: "🚫 " + currentIdentity.name + " removed Member " + memberObj.name + " from this Deal Room."
        });
      }
    }
    setSavingMember(false);
  };

  const handleRaiseTicketSubmit = async (e) => {
    e.preventDefault();
    if (!ticketPhone.trim() || !ticketQuery.trim()) return;
    setSubmittingTicket(true);

    const ticketBlock = [
      "[SUPPORT TICKET]",
      "Company: " + (ticketCompany.trim() || "Not Specified"),
      "Raised By: " + currentIdentity.name,
      "Role: " + currentIdentity.role,
      "Details: " + ticketQuery.trim()
    ].join("\n");

    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: currentIdentity.role,
      sender_name: currentIdentity.name,
      sender_email: userEmail,
      content: ticketBlock
    });

    setTicketModalOpen(false);
    setTicketCompany("");
    setTicketPhone("");
    setTicketQuery("");
    setSubmittingTicket(false);
  };

  const handleUniversalShareLink = () => {
    const shareUrl = window.location.origin + "/?room=" + roomId;
    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2200);
  };

  const downloadReadOnlyChatBackup = () => {
    const stamp = formatDateTime(new Date().toISOString());
    const visibleMsgs = messages.filter((m) => {
      const c = String(m.content || "");
      return (
        m.sender_role !== "AdminSilentLog" &&
        !c.startsWith("[PIN_MSG]") &&
        !c.startsWith("[UNPIN_MSG]") &&
        !c.startsWith("[TC_ACCEPT]")
      );
    });

    const lines = [
      "====================================================================",
      "URJITAM DEAL SHIELD (UDS) — LOCKED READ-ONLY BACKUP TRANSCRIPT",
      "Generated On: " + stamp + " (Read-Only Certified Record)",
      "====================================================================",
      "Project Name: " + (deal?.title || roomId),
      "Created On: " + formatDateTime(deal?.created_at),
      "Party A (Main): " + (deal?.customer_name || "Party A"),
      "Party B (Main): " + (deal?.party_b_name || "Party B"),
      "Terms & Conditions Status: " + termsStatus.label,
      "--------------------------------------------------------------------",
      ""
    ];

    visibleMsgs.forEach((m) => {
      const { replyTo, body } = parseMessagePayload(m.content);
      const cleanBody = stripEmails(body.replace("[TC_NOTIFY]", ""));
      lines.push("[" + formatDateTime(m.created_at) + "] " + (m.sender_name || "Member") + " (" + m.sender_role + "):");
      if (replyTo) lines.push("   -> Replying to " + replyTo.sender + ": " + replyTo.snippet);
      lines.push("   " + cleanBody);
      if (m.file_name) lines.push("   [Attachment: " + m.file_name + "]");
      lines.push("");
    });

    lines.push("====================================================================");
    lines.push("END OF READ-ONLY BACKUP RECORD • " + stamp);

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const safeTitle = (deal?.title || roomId).replace(/[^a-zA-Z0-9_-]/g, "_");
    a.download = safeTitle + "_Backup_READ_ONLY.txt";
    a.click();
  };
  const isLight = theme === "light";
  const isLocked = deal && deal.status !== "active";

  const PAGE_STYLES = [
    "* { box-sizing: border-box; margin: 0; padding: 0; }",
    "body { background: " + (isLight ? "#f4f6fb" : "#071024") + "; color: " + (isLight ? "#1e293b" : "#e2e8f0") + "; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }",
    ".ds-watermark { position: fixed; top: 52%; left: 50%; transform: translate(-50%, -50%); width: min(500px, 78vw); opacity: " + (isLight ? "0.065" : "0.055") + "; pointer-events: none; z-index: 0; user-select: none; }",
    ".ds-shell { display: flex; flex-direction: column; height: 100vh; max-height: 100vh; overflow: hidden; position: relative; z-index: 1; }",
    ".ds-header { background: linear-gradient(135deg, #0b193d 0%, #1d4ed8 60%, #2b83ea 100%); color: #ffffff; padding: 12px 20px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; box-shadow: 0 6px 20px rgba(2, 6, 23, 0.28); z-index: 30; }",
    ".ds-subribbon { background: " + (isLight ? "#e8eef7" : "#111b33") + "; border-bottom: 1px solid " + (isLight ? "#cbd5e1" : "#263659") + "; padding: 8px 20px; font-size: 12px; color: " + (isLight ? "#334155" : "#cbd5e1") + "; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; transition: max-height 0.25s ease, opacity 0.22s ease, padding 0.25s ease; max-height: 90px; overflow: hidden; }",
    ".ds-subribbon.hidden { max-height: 0; opacity: 0; padding-top: 0; padding-bottom: 0; border-bottom: none; }",
    ".ds-pin-bar { background: " + (isLight ? "#eff6ff" : "#16223d") + "; border-bottom: 1px solid " + (isLight ? "#bfdbfe" : "#2d4270") + "; padding: 8px 20px; display: flex; justify-content: space-between; align-items: center; gap: 12px; cursor: pointer; }",
    ".ds-chat-stream { flex: 1; overflow-y: auto; padding: 18px 20px; display: flex; flex-direction: column; gap: 12px; position: relative; z-index: 2; }",
    ".ds-msg { max-width: 78%; padding: 11px 15px; border-radius: 14px; font-size: 14px; line-height: 1.5; word-break: break-word; box-shadow: 0 3px 12px rgba(2, 6, 23, 0.08); }",
    ".ds-msg.mine { align-self: flex-end; background: linear-gradient(135deg, #1d4ed8 0%, #2b83ea 100%); color: #ffffff; border-bottom-right-radius: 4px; }",
    ".ds-msg.other { align-self: flex-start; background: " + (isLight ? "#ffffff" : "#112047") + "; border: 1px solid " + (isLight ? "#cbd8f5" : "#22376e") + "; color: " + (isLight ? "#1e293b" : "#f1f5f9") + "; border-bottom-left-radius: 4px; }",
    ".ds-msg.system { align-self: center; max-width: 90%; background: " + (isLight ? "#e2e8f0" : "#152038") + "; border: 1px solid " + (isLight ? "#cbd5e1" : "#293a5e") + "; color: " + (isLight ? "#334155" : "#cbd5e1") + "; font-size: 12.5px; text-align: center; border-radius: 11px; }",
    ".ds-msg.tc-accepted { align-self: center; max-width: 90%; background: " + (isLight ? "#ecfdf5" : "rgba(16, 185, 129, 0.16)") + "; border: 1.5px solid #10b981; color: " + (isLight ? "#065f46" : "#6ee7b7") + "; font-size: 13px; font-weight: 700; text-align: center; border-radius: 12px; padding: 10px 16px; }",
    ".ds-msg.ticket { align-self: center; width: 100%; max-width: 680px; background: " + (isLight ? "#fffbeb" : "#262016") + "; border: 1.5px solid #f59e0b; color: " + (isLight ? "#78350f" : "#fde68a") + "; border-radius: 14px; }",
    ".ds-msg.flash { outline: 2.5px solid #38bdf8; box-shadow: 0 0 0 6px rgba(56, 189, 248, 0.25); }",
    ".ds-party-pill-green { display: inline-flex; align-items: center; gap: 4px; background: rgba(16, 185, 129, 0.18); border: 1px solid #10b981; color: " + (isLight ? "#047857" : "#34d399") + "; font-size: 10.5px; font-weight: 800; padding: 2px 8px; border-radius: 999px; }",
    ".ds-member-pill { display: inline-flex; align-items: center; background: " + (isLight ? "#e2e8f0" : "#1e2d4f") + "; color: " + (isLight ? "#475569" : "#94a3b8") + "; font-size: 10.5px; font-weight: 700; padding: 2px 8px; border-radius: 999px; }",
    ".ds-quote-box { background: rgba(15, 23, 42, 0.24); border-left: 3px solid #38bdf8; padding: 6px 10px; border-radius: 7px; margin-bottom: 7px; font-size: 12px; cursor: pointer; }",
    ".ds-msg-actions { display: flex; gap: 10px; margin-top: 6px; font-size: 11px; opacity: 0.85; }",
    ".ds-msg-action-btn { background: none; border: none; color: inherit; cursor: pointer; font-size: 11px; font-weight: 600; padding: 0; }",
    ".ds-composer { background: " + (isLight ? "#ffffff" : "#0f1c3d") + "; border-top: 1px solid " + (isLight ? "#cbd8f5" : "#22376e") + "; padding: 12px 20px; z-index: 20; }",
    ".ds-input { width: 100%; background: " + (isLight ? "#f8faff" : "#0b1530") + "; border: 1.5px solid " + (isLight ? "#cbd8f5" : "#243b73") + "; color: " + (isLight ? "#0f172a" : "#f1f5f9") + "; padding: 10px 14px; border-radius: 10px; font-size: 14px; outline: none; }",
    ".ds-input:focus { border-color: #2b83ea; }",
    ".ds-btn { background: " + (isLight ? "#eef4ff" : "#13234d") + "; border: 1px solid " + (isLight ? "#cbd8f5" : "#243b73") + "; color: " + (isLight ? "#0b193d" : "#e2e8f0") + "; padding: 8px 13px; border-radius: 9px; font-size: 12.5px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; text-decoration: none; }",
    ".ds-btn:hover { background: #2b83ea; border-color: #2b83ea; color: #ffffff; }",
    ".ds-btn-primary { background: linear-gradient(135deg, #1d4ed8 0%, #2b83ea 100%); border-color: #2b83ea; color: #ffffff; }",
    ".ds-btn-green { background: linear-gradient(135deg, #10b981 0%, #059669 100%); border-color: #10b981; color: #ffffff; }",
    ".ds-btn-header { background: rgba(255, 255, 255, 0.16); border: 1px solid rgba(255, 255, 255, 0.28); color: #ffffff; padding: 8px 13px; border-radius: 9px; font-size: 12.5px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; text-decoration: none; }",
    ".ds-btn-header:hover { background: rgba(255, 255, 255, 0.28); }",
    ".ds-dropdown { position: absolute; right: 0; top: calc(100% + 6px); background: " + (isLight ? "#ffffff" : "#0f1c3d") + "; border: 1px solid " + (isLight ? "#cbd8f5" : "#22376e") + "; border-radius: 12px; min-width: 225px; padding: 6px; box-shadow: 0 14px 34px rgba(2, 6, 23, 0.35); z-index: 60; }",
    ".ds-dd-item { width: 100%; background: transparent; border: none; color: " + (isLight ? "#1e293b" : "#e2e8f0") + "; padding: 9px 11px; border-radius: 8px; font-size: 13px; text-align: left; cursor: pointer; display: flex; justify-content: space-between; align-items: center; text-decoration: none; }",
    ".ds-dd-item:hover { background: " + (isLight ? "#eff6ff" : "#223257") + "; }",
    ".ds-card { background: " + (isLight ? "#ffffff" : "#0f1c3d") + "; border: 1px solid " + (isLight ? "#cbd8f5" : "#22376e") + "; border-radius: 16px; padding: 24px; box-shadow: " + (isLight ? "0 10px 28px rgba(15, 23, 42, 0.06)" : "0 14px 36px rgba(2, 6, 23, 0.45)") + "; position: relative; z-index: 2; }"
  ].join("\n");

  if (authLoading) {
    return (
      <div style={{ minHeight: "100vh", background: isLight ? "#f4f6fb" : "#071024", color: isLight ? "#0b193d" : "#93c5fd", display: "flex", alignItems: "center", justifyContent: "center" }}>
        Loading Urjitam Deal Shield...
      </div>
    );
  }

  if (!userEmail) {
    return (
      <>
        <style>{PAGE_STYLES}</style>
        <div onContextMenu={(e) => e.preventDefault()} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, position: "relative" }}>
          <img src="/deal-shield-logo.png" alt="" aria-hidden="true" className="ds-watermark" />
          <div className="ds-card" style={{ width: "100%", maxWidth: 440 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <img src="/deal-shield-logo.png" alt="Deal Shield By Urjitam Group" style={{ height: 48, objectFit: "contain" }} />
              <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="ds-btn">
                {isLight ? "🌙 Dark" : "☀️ Light"}
              </button>
            </div>
            <p style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8", marginBottom: 18, lineHeight: 1.55 }}>
              {roomId
                ? "Enter your verified personal or business email ID to enter this protected Deal Room directly."
                : "Sign in with your personal or corporate email ID to access your Deal Rooms or start a new deal."}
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
                placeholder="name@company.com or personal email..."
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
        <div onContextMenu={(e) => e.preventDefault()} className="ds-shell" style={{ overflowY: "auto" }}>
          <img src="/deal-shield-logo.png" alt="" aria-hidden="true" className="ds-watermark" />
          <div className="ds-header">
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <img src="/deal-shield-logo.png" alt="Deal Shield" style={{ height: 42, objectFit: "contain", background: "rgba(255,255,255,0.92)", padding: "3px 8px", borderRadius: 9 }} />
              <div>
                <h1 style={{ fontSize: 18, fontWeight: 800 }}>Deal Room Workspace</h1>
                <span style={{ fontSize: 11.5, color: "#bae6fd" }}>By Urjitam Group</span>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="ds-btn-header">
                {isLight ? "🌙 Dark" : "☀️ Light"}
              </button>
              {isAdminUser && (
                <a href="/admin" className="ds-btn-header" style={{ background: "#f59e0b", borderColor: "#fbbf24", color: "#0f172a", fontWeight: 800 }}>
                  🛡️ Admin Console →
                </a>
              )}
              <button type="button" onClick={handleSignOut} className="ds-btn-header">Sign Out</button>
            </div>
          </div>

          <div style={{ maxWidth: 780, width: "100%", margin: "28px auto", padding: "0 16px", position: "relative", zIndex: 2 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
              <div style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8" }}>
                Signed in as <strong>{userEmail}</strong>{" "}
                {isAdminUser && (
                  <span style={{ background: "#f59e0b", color: "#0f172a", fontWeight: 800, fontSize: 10.5, padding: "2px 8px", borderRadius: 999, marginLeft: 4 }}>
                    ADMIN MODE
                  </span>
                )}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => {
                    setWorkspaceTab("rooms");
                    fetchUserAuthorizedRooms(userEmail, isAdminUser);
                  }}
                  className={"ds-btn " + (workspaceTab === "rooms" ? "ds-btn-primary" : "")}
                >
                  📂 My Deal Rooms ({myRooms.length})
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceTab("create")}
                  className={"ds-btn " + (workspaceTab === "create" ? "ds-btn-primary" : "")}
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
                      You have not been added to any Deal Rooms yet. Start a new protected Deal Room below.
                    </p>
                    <button type="button" onClick={() => setWorkspaceTab("create")} className="ds-btn ds-btn-primary" style={{ padding: "10px 18px" }}>
                      + Create Your First Deal Room
                    </button>
                  </div>
                ) : (
                  myRooms.map((r) => {
                    const roleInfo = isAdminUser
                      ? { role: "Admin Mode", isMainParty: false }
                      : getAuthorizedParticipant(r, userEmail) || { role: "Member", isMainParty: false };
                    return (
                      <div key={r.id} className="ds-card" style={{ padding: "18px 20px", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <h3 style={{ fontSize: 17, fontWeight: 800 }}>{r.title || "Untitled Project"}</h3>
                            {roleInfo.isMainParty ? (
                              <span className="ds-party-pill-green">★ {roleInfo.role}</span>
                            ) : (
                              <span className="ds-member-pill">{roleInfo.role}</span>
                            )}
                            <span style={{ fontSize: 10.5, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: r.status === "active" ? "rgba(16,185,129,0.18)" : "rgba(239,68,68,0.18)", color: r.status === "active" ? "#10b981" : "#ef4444" }}>
                              {String(r.status || "active").toUpperCase()}
                            </span>
                          </div>
                          <div style={{ fontSize: 12.5, color: isLight ? "#475569" : "#94a3b8", marginTop: 6 }}>
                            <span className="ds-party-pill-green">Party A: {r.customer_name || "Party A"}</span>{" "}
                            <span className="ds-party-pill-green">Party B: {r.party_b_name || "Party B"}</span>
                            <div style={{ marginTop: 4 }}><strong>Created:</strong> {formatDateTime(r.created_at)}</div>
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
                  Enter the Project Name and Party A / Party B details. Both personal and corporate email domains are supported.
                </p>
                <form onSubmit={handleCreateRoom} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 5 }}>Project Name *</label>
                    <input type="text" required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. Solar EPC Supply Contract" className="ds-input" />
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <div>
                      <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 5 }}>Party A Name (Main) *</label>
                      <input type="text" required value={partyAName} onChange={(e) => setPartyAName(e.target.value)} placeholder="Your Name / Company" className="ds-input" />
                    </div>
                    <div>
                      <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 5 }}>Party A Email *</label>
                      <input type="email" required value={partyAEmail || userEmail} onChange={(e) => setPartyAEmail(e.target.value)} placeholder="partya@company.com" className="ds-input" />
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <div>
                      <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 5 }}>Party B Name (Main) *</label>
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
      <div
        onContextMenu={(e) => e.preventDefault()}
        className="ds-shell"
        onClick={() => openMenu && setOpenMenu("")}
      >
        <img src="/deal-shield-logo.png" alt="" aria-hidden="true" className="ds-watermark" />

        <div className="ds-header">
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <img
              src="/deal-shield-logo.png"
              alt="Deal Shield"
              style={{ height: 42, objectFit: "contain", background: "rgba(255,255,255,0.94)", padding: "3px 8px", borderRadius: 9, flexShrink: 0 }}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.05em", color: "#bae6fd" }}>
                  DEAL SHIELD • BY URJITAM GROUP
                </span>
                {isAdminUser && (
                  <span style={{ background: "#f59e0b", border: "1.5px solid #fef08a", color: "#0f172a", fontSize: 10.5, fontWeight: 900, padding: "2px 10px", borderRadius: 999, boxShadow: "0 0 12px rgba(245, 158, 11, 0.5)" }}>
                    🛡️ ADMIN MODE
                  </span>
                )}
              </div>
              <h1 style={{ fontSize: 20, fontWeight: 800, marginTop: 2, color: "#ffffff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {deal?.title || (dealLoading ? "Loading Project..." : "Protected Deal Room")}
              </h1>
            </div>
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
                  <button type="button" onClick={() => { setOpenMenu(""); setMembersModalOpen(true); }} className="ds-dd-item">
                    <span>👥 Group Members ({groupMembersList.length})</span>
                  </button>
                  <button type="button" onClick={() => { toggleThemeMode(isLight ? "dark" : "light"); setOpenMenu(""); }} className="ds-dd-item">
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
                  <button type="button" onClick={() => { setOpenMenu(""); setMembersModalOpen(true); }} className="ds-dd-item">
                    <span>➕ Add / Remove Members</span>
                  </button>
                  <button type="button" onClick={() => { setOpenMenu(""); setBackupConfirmModal(true); }} className="ds-dd-item">
                    <span>🔒 Backup</span>
                  </button>
                  <button type="button" onClick={() => { setOpenMenu(""); setTicketModalOpen(true); }} className="ds-dd-item">
                    <span>🎫 Raise Support Ticket</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {deal && (
          <div className={"ds-subribbon " + (ribbonHidden ? "hidden" : "")}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
              <span><strong>Project:</strong> {deal.title}</span>
              <span>•</span>
              <span><strong>Created:</strong> {formatDateTime(deal.created_at)}</span>
              <span>•</span>
              <span className="ds-party-pill-green">Party A: {deal.customer_name || "Party A"}</span>
              <span className="ds-party-pill-green">Party B: {deal.party_b_name || "Party B"}</span>
            </div>
            <div>
              <span>
                <strong>Signed in:</strong> {currentIdentity.name}{" "}
                {currentIdentity.isMainParty ? (
                  <span className="ds-party-pill-green">{currentIdentity.role}</span>
                ) : (
                  <span className="ds-member-pill">{currentIdentity.role}</span>
                )}
              </span>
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
        <div
          className="ds-chat-stream"
          onScroll={handleChatScrollAndIdle}
          onMouseMove={handleChatScrollAndIdle}
          onTouchMove={handleChatScrollAndIdle}
        >
          {deal && !termsStatus.bothAccepted && !isLocked && (
            <div style={{ alignSelf: "center", width: "100%", maxWidth: 680, background: isLight ? "#eff6ff" : "#152342", border: "1.5px solid #3b82f6", borderRadius: 14, padding: "14px 18px", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div style={{ flex: 1, minWidth: 220 }}>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: isLight ? "#1e3a8a" : "#93c5fd", marginBottom: 4 }}>
                  📜 Deal Terms &amp; Conditions Acceptance Required
                </div>
                <div style={{ fontSize: 12.5, color: isLight ? "#334155" : "#cbd5e1", lineHeight: 1.5 }}>
                  Both <strong>Party A ({deal.customer_name})</strong> and <strong>Party B ({deal.party_b_name})</strong> must accept the official Urjitam Deal Shield Terms &amp; Conditions before messaging is unlocked.
                </div>
                <div style={{ marginTop: 6, display: "flex", gap: 10, flexWrap: "wrap", fontSize: 11.5, fontWeight: 700 }}>
                  <span style={{ color: termsStatus.partyAAccepted ? "#10b981" : "#f59e0b" }}>
                    {termsStatus.partyAAccepted ? "✓ Party A Accepted" : "⏳ Party A Pending"}
                  </span>
                  <span style={{ color: termsStatus.partyBAccepted ? "#10b981" : "#f59e0b" }}>
                    {termsStatus.partyBAccepted ? "✓ Party B Accepted" : "⏳ Party B Pending"}
                  </span>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <a href="/terms" target="_blank" rel="noreferrer" className="ds-btn">
                  📄 Read T&amp;C ↗
                </a>
                {canUserAcceptTerms && (
                  <button
                    type="button"
                    disabled={acceptingTerms}
                    onClick={handleAcceptTermsAndConditions}
                    className="ds-btn ds-btn-green"
                    style={{ padding: "9px 15px", fontSize: 13 }}
                  >
                    {acceptingTerms ? "Recording Acceptance..." : "✓ Accept Terms & Conditions"}
                  </button>
                )}
              </div>
            </div>
          )}

          {messages.map((m) => {
            const raw = String(m.content || "");
            if (
              m.sender_role === "AdminSilentLog" ||
              raw.startsWith("[PIN_MSG]") ||
              raw.startsWith("[UNPIN_MSG]") ||
              raw.startsWith("[TC_ACCEPT]")
            ) {
              return null;
            }

            const { replyTo, body } = parseMessagePayload(raw);
            const isTcNotify = body.startsWith("[TC_NOTIFY]");
            const cleanBody = stripEmails(body.replace("[TC_NOTIFY]", ""));
            const isSystem = m.sender_role === "System";
            const isTicket = cleanBody.startsWith("[SUPPORT TICKET]");
            const isMine =
              !isSystem &&
              (m.sender_email?.toLowerCase() === userEmail ||
                (isAdminUser && m.sender_role === "Admin Mode"));

            const isMainSender = m.sender_role === "Party A" || m.sender_role === "Party B";

            if (isTcNotify) {
              return (
                <div key={m.id} ref={(el) => { msgRefs.current[m.id] = el; }} className="ds-msg tc-accepted">
                  {cleanBody}
                  <div style={{ fontSize: 10.5, opacity: 0.78, marginTop: 3 }}>
                    {formatDateTime(m.created_at)}
                  </div>
                </div>
              );
            }

            if (isSystem) {
              return (
                <div key={m.id} ref={(el) => { msgRefs.current[m.id] = el; }} className="ds-msg system">
                  {cleanBody}
                  <div style={{ fontSize: 10.5, opacity: 0.7, marginTop: 3 }}>
                    {formatDateTime(m.created_at)}
                  </div>
                </div>
              );
            }

            if (isTicket) {
              const tInfo = parseTicketMessage(cleanBody);
              return (
                <div
                  key={m.id}
                  ref={(el) => { msgRefs.current[m.id] = el; }}
                  className={"ds-msg ticket " + (highlightedMsgId === m.id ? "flash" : "")}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8, borderBottom: "1px solid rgba(245,158,11,0.3)", paddingBottom: 6 }}>
                    <strong style={{ fontSize: 13 }}>🎫 Support Ticket • Urjitam Deal Shield Desk</strong>
                    <span style={{ fontSize: 11, opacity: 0.8 }}>{formatDateTime(m.created_at)}</span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 6, fontSize: 12.5, marginBottom: 8 }}>
                    <div><strong>Company:</strong> {tInfo.company}</div>
                    <div><strong>Raised By:</strong> {tInfo.raisedBy} ({tInfo.role})</div>
                  </div>
                  <div style={{ fontSize: 13.5, background: "rgba(0,0,0,0.08)", padding: "8px 10px", borderRadius: 8 }}>
                    <strong>Query:</strong> {tInfo.query}
                  </div>
                </div>
              );
            }
            return (
              <div
                key={m.id}
                ref={(el) => { msgRefs.current[m.id] = el; }}
                className={"ds-msg " + (isMine ? "mine" : "other") + " " + (highlightedMsgId === m.id ? "flash" : "")}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, fontSize: 11.5, marginBottom: 5, opacity: 0.92 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <strong>{m.sender_name || m.sender_role}</strong>
                    {isMainSender ? (
                      <span className="ds-party-pill-green" style={isMine ? { background: "rgba(16,185,129,0.28)", color: "#ecfdf5", borderColor: "#6ee7b7" } : undefined}>
                        ★ {m.sender_role}
                      </span>
                    ) : (
                      <span className="ds-member-pill" style={isMine ? { background: "rgba(255,255,255,0.2)", color: "#fff" } : undefined}>
                        {m.sender_role}
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: 10.5, opacity: 0.82 }}>
                    {formatDateTime(m.created_at)}
                  </span>
                </div>

                {replyTo && (
                  <div className="ds-quote-box" onClick={() => jumpToMessage(replyTo.id)}>
                    <div style={{ fontWeight: 700, fontSize: 11 }}>↩ {replyTo.sender}</div>
                    <div style={{ opacity: 0.9, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {replyTo.snippet}
                    </div>
                  </div>
                )}

                {cleanBody && <div style={{ whiteSpace: "pre-wrap" }}>{cleanBody}</div>}

                {m.file_url && (
                  <div style={{ marginTop: 8, paddingTop: 7, borderTop: "1px solid rgba(148,163,184,0.28)" }}>
                    <a
                      href={m.file_url}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: isMine ? "#e0f2fe" : "#3b82f6", fontSize: 12.5, fontWeight: 600, textDecoration: "none" }}
                    >
                      📎 {m.file_name || "View Attachment"} ↗
                    </a>
                  </div>
                )}

                {!isLocked && (
                  <div className="ds-msg-actions">
                    <button type="button" onClick={() => startReplyTo(m, cleanBody)} className="ds-msg-action-btn">
                      ↩ Reply
                    </button>
                    <button type="button" onClick={() => handlePinMessage(m, cleanBody)} className="ds-msg-action-btn">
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
            <div style={{ textAlign: "center", fontSize: 13, color: "#ef4444", fontWeight: 700, padding: 6 }}>
              🔒 This Deal Room is {String(deal.status).toUpperCase()} — Read-Only Archive Mode.
            </div>
          ) : !isAdminUser && !termsStatus.bothAccepted ? (
            <div style={{ textAlign: "center", fontSize: 13, color: isLight ? "#1d4ed8" : "#93c5fd", fontWeight: 700, padding: 6 }}>
              ⏳ Messaging is locked until both Party A and Party B accept the Deal Terms &amp; Conditions above.
            </div>
          ) : (
            <form onSubmit={handleSendMessage} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {replyingTo && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: isLight ? "#eff6ff" : "#16223d", borderLeft: "3px solid #3b82f6", padding: "6px 12px", borderRadius: 8, fontSize: 12 }}>
                  <span>
                    Replying to <strong>{replyingTo.sender}</strong>: {replyingTo.snippet}
                  </span>
                  <button type="button" onClick={() => setReplyingTo(null)} style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer", fontWeight: 800 }}>
                    ✕
                  </button>
                </div>
              )}

              {selectedFile && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: isLight ? "#f1f5f9" : "#16223d", padding: "6px 12px", borderRadius: 8, fontSize: 12 }}>
                  <span>📎 Attached: <strong>{selectedFile.name}</strong></span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer", fontWeight: 800 }}
                  >
                    Remove
                  </button>
                </div>
              )}

              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const files = e.target.files;
                    setSelectedFile(files && files.length > 0 ? files[0] : null);
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="ds-btn"
                  title="Attach Document, Quote, or Receipt"
                >
                  📎 File
                </button>
                <input
                  ref={msgInputRef}
                  type="text"
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder="Write a protected message for this deal..."
                  className="ds-input"
                />
                <button disabled={sendingMsg} type="submit" className="ds-btn ds-btn-primary" style={{ padding: "10px 18px" }}>
                  {sendingMsg ? "Sending..." : "Send ➤"}
                </button>
              </div>
            </form>
          )}
        </div>
        {membersModalOpen && (
          <div
            onClick={() => setMembersModalOpen(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(2,6,23,0.78)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}
          >
            <div onClick={(e) => e.stopPropagation()} className="ds-card" style={{ width: "100%", maxWidth: 490, maxHeight: "88vh", overflowY: "auto" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <h3 style={{ fontSize: 17, fontWeight: 800 }}>👥 Group Members ({groupMembersList.length})</h3>
                <button type="button" onClick={() => setMembersModalOpen(false)} className="ds-btn" style={{ padding: "4px 10px" }}>
                  ✕
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
                {groupMembersList.map((m, idx) => (
                  <div
                    key={(m.email || "member") + "-" + idx}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                      padding: "10px 12px",
                      borderRadius: 10,
                      background: m.isMainParty ? (isLight ? "#ecfdf5" : "rgba(16,185,129,0.1)") : (isLight ? "#f8fafc" : "#0c1324"),
                      border: m.isMainParty ? "1.5px solid #10b981" : ("1px solid " + (isLight ? "#cbd5e1" : "#243456"))
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <span>{m.name}</span>
                        {m.isMainParty ? (
                          <span className="ds-party-pill-green">★ {m.role} (Main)</span>
                        ) : (
                          <span className="ds-member-pill">{m.role}</span>
                        )}
                      </div>
                      {!m.isMainParty && m.addedBy && (
                        <div style={{ fontSize: 11.5, color: isLight ? "#64748b" : "#94a3b8", marginTop: 2 }}>
                          Added by {m.addedBy}
                        </div>
                      )}
                    </div>
                    {m.removable && !isLocked && (
                      <button
                        disabled={savingMember}
                        type="button"
                        onClick={() => handleRemoveParticipant(m)}
                        className="ds-btn"
                        style={{ color: "#ef4444", borderColor: "rgba(239,68,68,0.45)", padding: "5px 9px", fontSize: 11.5 }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {!isLocked && (
                <form onSubmit={handleAddParticipant} style={{ borderTop: "1px solid " + (isLight ? "#e2e8f0" : "#243456"), paddingTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>➕ Authorize New Member</div>
                  <input type="text" required value={newMemberName} onChange={(e) => setNewMemberName(e.target.value)} placeholder="Member Full Name *" className="ds-input" />
                  <input type="email" required value={newMemberEmail} onChange={(e) => setNewMemberEmail(e.target.value)} placeholder="Member Personal or Corporate Email *" className="ds-input" />
                  <button disabled={savingMember} type="submit" className="ds-btn ds-btn-primary" style={{ justifyContent: "center", padding: 11 }}>
                    {savingMember ? "Adding Member..." : "Add to Deal Room"}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {ticketModalOpen && (
          <div
            onClick={() => setTicketModalOpen(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(2,6,23,0.78)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}
          >
            <div onClick={(e) => e.stopPropagation()} className="ds-card" style={{ width: "100%", maxWidth: 460 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <h3 style={{ fontSize: 17, fontWeight: 800 }}>🎫 Raise Support Ticket</h3>
                <button type="button" onClick={() => setTicketModalOpen(false)} className="ds-btn" style={{ padding: "4px 10px" }}>
                  ✕
                </button>
              </div>
              <form onSubmit={handleRaiseTicketSubmit} style={{ display: "flex", flexDirection: "column", gap: 11 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Company Name</label>
                  <input type="text" value={ticketCompany} onChange={(e) => setTicketCompany(e.target.value)} placeholder="Your Registered Company Name" className="ds-input" />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Phone Number (Private — Admin Only) *</label>
                  <input type="tel" required value={ticketPhone} onChange={(e) => setTicketPhone(e.target.value)} placeholder="+91 98765 43210" className="ds-input" />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Query / Escalation Details *</label>
                  <textarea required rows={4} value={ticketQuery} onChange={(e) => setTicketQuery(e.target.value)} placeholder="Describe your query for Urjitam Group Support..." className="ds-input" style={{ resize: "vertical" }} />
                </div>
                <button disabled={submittingTicket} type="submit" className="ds-btn ds-btn-primary" style={{ justifyContent: "center", padding: 11 }}>
                  {submittingTicket ? "Submitting Ticket..." : "Submit Support Ticket"}
                </button>
              </form>
            </div>
          </div>
        )}

        {backupConfirmModal && (
          <div
            onClick={() => setBackupConfirmModal(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(2,6,23,0.78)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}
          >
            <div onClick={(e) => e.stopPropagation()} className="ds-card" style={{ width: "100%", maxWidth: 420 }}>
              <h3 style={{ fontSize: 17, fontWeight: 800, marginBottom: 8 }}>🔒 Backup</h3>
              <p style={{ fontSize: 13.5, color: isLight ? "#475569" : "#cbd5e1", lineHeight: 1.55, marginBottom: 18 }}>
                Your backup will be downloaded as a locked <strong>Read-Only file</strong> stamped with the current date and time so it cannot be edited.
              </p>
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setBackupConfirmModal(false)} className="ds-btn">
                  Cancel
                </button>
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
