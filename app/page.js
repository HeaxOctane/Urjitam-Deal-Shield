"use client";

export const dynamic = "force-dynamic";

import { useEffect, useMemo, useRef, useState } from "react";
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

const WELCOME_GREETING_MESSAGE = `👋 *Welcome to Urjitam Deal Shield!*

Dear Parties,

Your deal room is now active.

Please use this group for all deal-related communication, updates, confirmations, and discussions.

Both parties are requested to keep Urjitam Deal Shield informed about any changes, concerns, or issues throughout the project.

Urjitam Deal Shield will act as a Project Observer to ensure clear communication and proper coordination.

Let's keep this deal transparent and smooth!

Team Urjitam Deal Shield
By Urjitam Group`;

function formatDateTime(ts) {
  if (!ts) return "";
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
  if (!text) return "";
  return String(text).replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[Protected]");
}

function getAuthorizedParticipant(deal, email) {
  if (!deal || !email) return null;
  const clean = email.trim().toLowerCase();

  if (deal.customer_email && deal.customer_email.trim().toLowerCase() === clean) {
    return { name: deal.customer_name || "Party A", role: "Party A", isMainParty: true };
  }
  if (deal.party_b_email && deal.party_b_email.trim().toLowerCase() === clean) {
    return { name: deal.party_b_name || "Party B", role: "Party B", isMainParty: true };
  }
  if (Array.isArray(deal.participants)) {
    const found = deal.participants.find(
      (p) => p && p.email && p.email.trim().toLowerCase() === clean
    );
    if (found) {
      return { name: found.name || "Member", role: "Member", isMainParty: false };
    }
  }
  return null;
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
  let raisedBy = "Member";
  let role = "Participant";
  let query = "";

  lines.forEach((line) => {
    if (line.startsWith("Company:")) company = line.replace("Company:", "").trim();
    else if (line.startsWith("Raised By:")) raisedBy = line.replace("Raised By:", "").trim();
    else if (line.startsWith("Role:")) role = line.replace("Role:", "").trim();
    else if (line.startsWith("Details:")) query = line.replace("Details:", "").trim();
  });

  return { company, raisedBy, role, query };
}

function computeTermsStatus(dealObj, msgList) {
  if (!dealObj) {
    return { partyAAccepted: false, partyBAccepted: false, bothAccepted: false, label: "Pending Both Parties" };
  }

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
export default function DealRoomApp() {
  const [theme, setTheme] = useState("light");
  const [userEmail, setUserEmail] = useState("");
  const [loginInput, setLoginInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [verifyingLogin, setVerifyingLogin] = useState(false);

  const [roomId, setRoomId] = useState("");
  const [workspaceTab, setWorkspaceTab] = useState("rooms");
  const [myRooms, setMyRooms] = useState([]);
  const [loadingMyRooms, setLoadingMyRooms] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [partyAName, setPartyAName] = useState("");
  const [partyAEmail, setPartyAEmail] = useState("");
  const [partyBName, setPartyBName] = useState("");
  const [partyBEmail, setPartyBEmail] = useState("");
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoError, setPromoError] = useState("");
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
  const [showTermsModal, setShowTermsModal] = useState(false);

  const [openMenu, setOpenMenu] = useState("");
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
  const [copiedLink, setCopiedLink] = useState(false);
  const [ribbonHidden, setRibbonHidden] = useState(false);

  const chatBottomRef = useRef(null);
  const fileInputRef = useRef(null);
  const msgInputRef = useRef(null);
  const msgRefs = useRef({});
  const idleTimerRef = useRef(null);

  const isAdminUser = useMemo(() => ADMIN_EMAILS.includes(userEmail), [userEmail]);

  const handleChatScrollAndIdle = () => {
    setRibbonHidden(true);
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      setRibbonHidden(false);
    }, 3000);
  };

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
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem("ds_theme");
    if (savedTheme === "light" || savedTheme === "dark") setTheme(savedTheme);

    const params = new URLSearchParams(window.location.search);
    const urlRoom = (params.get("room") || "").trim();
    if (urlRoom) setRoomId(urlRoom);

    const saved = (localStorage.getItem("ds_verified_email") || "").trim().toLowerCase();
    if (saved) {
      setUserEmail(saved);
      setPartyAEmail(saved);
    }
    setAuthLoading(false);
  }, []);
  const toggleThemeMode = (nextTheme) => {
    setTheme(nextTheme);
    localStorage.setItem("ds_theme", nextTheme);
  };

  const handleApplyPromoCode = () => {
    const code = promoCodeInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromo(null);
      setPromoError("Enter a promo code first.");
      return;
    }
    if (code === "DOWNTOWN") {
      setAppliedPromo({
        code: "DOWNTOWN",
        amount: 0,
        label: "FREE Room Access (₹0 — 100% Off)"
      });
      setPromoError("");
    } else if (code === "CHAVANNI") {
      setAppliedPromo({
        code: "CHAVANNI",
        amount: 1,
        label: "Special Access at ₹1 Only"
      });
      setPromoError("");
    } else {
      setAppliedPromo(null);
      setPromoError("Invalid promo code. Use DOWNTOWN (Free) or CHAVANNI (₹1).");
    }
  };

  const fetchUserAuthorizedRooms = async (emailToUse, adminFlag) => {
    setLoadingMyRooms(true);
    const { data, error } = await supabase
      .from("deals")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      if (adminFlag) {
        setMyRooms(data);
      } else {
        const filtered = data.filter((d) => Boolean(getAuthorizedParticipant(d, emailToUse)));
        setMyRooms(filtered);
      }
    }
    setLoadingMyRooms(false);
  };

  useEffect(() => {
    if (!userEmail) return;
    if (roomId) {
      loadAuthorizedRoom(roomId, userEmail, isAdminUser);
    } else {
      fetchUserAuthorizedRooms(userEmail, isAdminUser);
    }
  }, [userEmail, roomId, isAdminUser]);

  const handleDirectEmailVerify = async (e) => {
    e.preventDefault();
    const clean = loginInput.trim().toLowerCase();
    if (!clean || !clean.includes("@")) {
      setLoginError("Please enter a valid personal or business email address.");
      return;
    }
    setVerifyingLogin(true);
    setLoginError("");

    const adminFlag = ADMIN_EMAILS.includes(clean);

    if (roomId && !adminFlag) {
      const { data: roomData, error } = await supabase
        .from("deals")
        .select("*")
        .eq("id", roomId)
        .single();

      if (error || !roomData) {
        setLoginError("Deal Room not found. Check your invite link.");
        setVerifyingLogin(false);
        return;
      }

      const authMatch = getAuthorizedParticipant(roomData, clean);
      if (!authMatch) {
        setLoginError("Access Denied: Your email ID is not registered as Party A, Party B, or an authorized Member in this Deal Room.");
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
  };

  const loadAuthorizedRoom = async (targetRoomId, currentEmail, adminFlag) => {
    setDealLoading(true);
    setLoginError("");

    const { data: roomData, error } = await supabase
      .from("deals")
      .select("*")
      .eq("id", targetRoomId)
      .single();

    if (error || !roomData) {
      setDeal(null);
      setDealLoading(false);
      return;
    }

    if (!adminFlag) {
      const authMatch = getAuthorizedParticipant(roomData, currentEmail);
      if (!authMatch) {
        setDeal(null);
        setLoginError("Access Restricted: Your email is not authorized for this Deal Room.");
        setDealLoading(false);
        return;
      }
    }

    setDeal(roomData);

    const { data: msgList } = await supabase
      .from("messages")
      .select("*")
      .eq("deal_id", targetRoomId)
      .order("created_at", { ascending: true });

    setMessages(msgList || []);
    setDealLoading(false);
    setTimeout(() => chatBottomRef.current?.scrollIntoView({ behavior: "auto" }), 120);
  };

  useEffect(() => {
    if (!roomId || !deal) return;

    const channel = supabase
      .channel(`room-live-${roomId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `deal_id=eq.${roomId}` },
        (payload) => {
          setMessages((prev) =>
            prev.some((m) => m.id === payload.new.id) ? prev : [...prev, payload.new]
          );
          setTimeout(() => chatBottomRef.current?.scrollIntoView({ behavior: "smooth" }), 90);
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "deals", filter: `id=eq.${roomId}` },
        (payload) => setDeal(payload.new)
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, deal?.id]);

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !partyAName.trim() || !partyBName.trim() || !partyBEmail.trim()) return;

    if (!appliedPromo) {
      setPromoError("Please apply promo code DOWNTOWN (Free) or CHAVANNI (₹1) to create a Deal Room.");
      return;
    }

    setCreatingRoom(true);
    const cleanAEmail = (partyAEmail || userEmail).trim().toLowerCase();
    const cleanBEmail = partyBEmail.trim().toLowerCase();
    const generatedId = `UDS-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    const initialParticipants = [
      { name: partyAName.trim(), email: cleanAEmail, role: "Party A", addedBy: "System" },
      { name: partyBName.trim(), email: cleanBEmail, role: "Party B", addedBy: "System" }
    ];

    const { error } = await supabase.from("deals").insert({
      id: generatedId,
      title: newTitle.trim(),
      customer_name: partyAName.trim(),
      customer_email: cleanAEmail,
      party_b_name: partyBName.trim(),
      party_b_email: cleanBEmail,
      participants: initialParticipants,
      status: "active"
    });

    if (!error) {
      await supabase.from("messages").insert([
        {
          deal_id: generatedId,
          sender_role: "System",
          sender_name: "Urjitam Deal Shield",
          sender_email: cleanAEmail,
          content: `[AUTO_GREETING]`
        },
        {
          deal_id: generatedId,
          sender_role: "System",
          sender_name: "Urjitam Deal Shield",
          sender_email: cleanAEmail,
          content: `[AUTO_TC_PROMPT]`
        }
      ]);

      const url = new URL(window.location.href);
      url.searchParams.set("room", generatedId);
      window.history.pushState({}, "", url.toString());
      setRoomId(generatedId);
      setNewTitle("");
      setPartyAName("");
      setPartyBName("");
      setPartyBEmail("");
      setAppliedPromo(null);
      setPromoCodeInput("");
    }
    setCreatingRoom(false);
  };

  const enterSpecificRoom = (targetId) => {
    const url = new URL(window.location.href);
    url.searchParams.set("room", targetId);
    window.history.pushState({}, "", url.toString());
    setRoomId(targetId);
  };

  const returnToWorkspace = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    window.history.pushState({}, "", url.toString());
    setRoomId("");
    setDeal(null);
    setMessages([]);
    setLoginError("");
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

  const canAcceptAsPartyA =
    deal &&
    deal.status === "active" &&
    !termsStatus.partyAAccepted &&
    (currentIdentity.role === "Party A" || isAdminUser);

  const canAcceptAsPartyB =
    deal &&
    deal.status === "active" &&
    !termsStatus.partyBAccepted &&
    (currentIdentity.role === "Party B" || isAdminUser);

  const handleAcceptTermsForRole = async (targetRole) => {
    if (acceptingTerms || !deal) return;
    setAcceptingTerms(true);

    const acceptedAt = new Date().toISOString();
    const acceptorName = isAdminUser
      ? `${ADMIN_NAMES[userEmail] || "Urjitam Admin"} (Admin)`
      : currentIdentity.name;

    const willUnlockBoth =
      (targetRole === "Party A" && termsStatus.partyBAccepted) ||
      (targetRole === "Party B" && termsStatus.partyAAccepted);

    const updateFields =
      targetRole === "Party A"
        ? { party_a_tc_accepted: true }
        : { party_b_tc_accepted: true };

    await supabase.from("deals").update(updateFields).eq("id", roomId);

    const tcLogPayload = JSON.stringify({
      role: targetRole,
      name: acceptorName,
      acceptedAt
    });

    const partyDisplay =
      targetRole === "Party A"
        ? deal.customer_name || "Party A"
        : deal.party_b_name || "Party B";

    await supabase.from("messages").insert([
      {
        deal_id: roomId,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield",
        sender_email: userEmail,
        content: `[TC_ACCEPT]${tcLogPayload}`
      },
      {
        deal_id: roomId,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield",
        sender_email: userEmail,
        content: willUnlockBoth
          ? `[TC_NOTIFY]✓ Terms & Conditions accepted for ${targetRole} (${partyDisplay}) on ${formatDateTime(acceptedAt)}. Both parties have now accepted — Chatting is now UNLOCKED!`
          : `[TC_NOTIFY]✓ Terms & Conditions accepted for ${targetRole} (${partyDisplay}) on ${formatDateTime(acceptedAt)}. Awaiting acceptance from ${targetRole === "Party A" ? "Party B" : "Party A"}.`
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
      const safeName = `${Date.now()}_${selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const filePath = `${roomId}/${safeName}`;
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
      finalContent = `[REPLY_JSON]${JSON.stringify(replyingTo)}\n${finalContent}`;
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
      sender_name: "Urjitam Deal Shield",
      sender_email: userEmail,
      content: `[PIN_MSG]${JSON.stringify(pinObj)}`
    });
  };

  const handleUnpinMessage = async () => {
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: "System",
      sender_name: "Urjitam Deal Shield",
      sender_email: userEmail,
      content: `[UNPIN_MSG]`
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
          sender_name: "Urjitam Deal Shield",
          sender_email: userEmail,
          content: `👤 ${currentIdentity.name} (${currentIdentity.role}) authorized ${cleanName} as a Member.`
        });
      }
      setNewMemberName("");
      setNewMemberEmail("");
    }
    setSavingMember(false);
  };

  const handleRemoveParticipant = async (memberObj) => {
    if (!deal || !memberObj.removable) return;
    if (!window.confirm(`Remove ${memberObj.name} from this Deal Room?`)) return;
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
          sender_name: "Urjitam Deal Shield",
          sender_email: userEmail,
          content: `🚫 ${currentIdentity.name} removed Member ${memberObj.name} from this Deal Room.`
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
      `[SUPPORT TICKET]`,
      `Company: ${ticketCompany.trim() || "Not Specified"}`,
      `Raised By: ${currentIdentity.name}`,
      `Role: ${currentIdentity.role}`,
      `Details: ${ticketQuery.trim()}`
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
    const shareUrl = `${window.location.origin}/?room=${roomId}`;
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
        !c.startsWith("[TC_ACCEPT]") &&
        c !== "[AUTO_GREETING]" &&
        c !== "[AUTO_TC_PROMPT]"
      );
    });

    const lines = [
      "====================================================================",
      "URJITAM DEAL SHIELD (UDS) — LOCKED READ-ONLY BACKUP TRANSCRIPT",
      `Generated On: ${stamp} (Read-Only Certified Record)`,
      "====================================================================",
      `Project Name: ${deal?.title || roomId}`,
      `Created On: ${formatDateTime(deal?.created_at)}`,
      `Party A (Main): ${deal?.customer_name || "Party A"}`,
      `Party B (Main): ${deal?.party_b_name || "Party B"}`,
      `Terms & Conditions Status: ${termsStatus.label}`,
      "--------------------------------------------------------------------",
      ""
    ];

    visibleMsgs.forEach((m) => {
      const { replyTo, body } = parseMessagePayload(m.content);
      const cleanBody = stripEmails(body.replace("[TC_NOTIFY]", ""));
      lines.push(`[${formatDateTime(m.created_at)}] ${m.sender_name || "Member"} (${m.sender_role}):`);
      if (replyTo) lines.push(`   -> Replying to ${replyTo.sender}: ${replyTo.snippet}`);
      lines.push(`   ${cleanBody}`);
      if (m.file_name) lines.push(`   [Attachment: ${m.file_name}]`);
      lines.push("");
    });

    lines.push("====================================================================");
    lines.push(`END OF READ-ONLY BACKUP RECORD • ${stamp}`);

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const safeTitle = (deal?.title || roomId).replace(/[^a-zA-Z0-9_-]/g, "_");
    a.download = `${safeTitle}_Backup_READ_ONLY.txt`;
    a.click();
  };
  const isLight = theme === "light";
  const isLocked = deal && deal.status !== "active";

  const PAGE_STYLES = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: ${isLight ? "#f4f6fb" : "#071024"};
      color: ${isLight ? "#0f172a" : "#e2e8f0"};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .ds-shell {
      display: flex;
      flex-direction: column;
      height: 100vh;
      max-height: 100vh;
      overflow: hidden;
    }
    .ds-header {
      background: linear-gradient(135deg, #0b193d 0%, #1d4ed8 65%, #2b83ea 100%);
      color: #ffffff;
      padding: 13px 20px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      box-shadow: 0 6px 20px rgba(11, 25, 61, 0.25);
      z-index: 30;
    }
    .ds-subribbon {
      background: ${isLight ? "#eef4ff" : "#0f1c3d"};
      border-bottom: 1px solid ${isLight ? "#cbd8f5" : "#1e3266"};
      padding: 8px 20px;
      font-size: 12px;
      color: ${isLight ? "#1e293b" : "#cbd5e1"};
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      transition: max-height 0.25s ease, opacity 0.22s ease, padding 0.25s ease;
      max-height: 90px;
      overflow: hidden;
    }
    .ds-subribbon.hidden {
      max-height: 0;
      opacity: 0;
      padding-top: 0;
      padding-bottom: 0;
      border-bottom: none;
    }
    .ds-pin-bar {
      background: ${isLight ? "#eff6ff" : "#13234d"};
      border-bottom: 1px solid ${isLight ? "#bfdbfe" : "#264085"};
      padding: 8px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      cursor: pointer;
    }
    .ds-chat-stream {
      flex: 1;
      overflow-y: auto;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .ds-msg {
      max-width: 78%;
      padding: 12px 16px;
      border-radius: 14px;
      font-size: 14px;
      line-height: 1.52;
      word-break: break-word;
      box-shadow: 0 3px 12px rgba(11, 25, 61, 0.08);
    }
    .ds-msg.mine {
      align-self: flex-end;
      background: linear-gradient(135deg, #1d4ed8 0%, #2b83ea 100%);
      color: #ffffff;
      border-bottom-right-radius: 4px;
    }
    .ds-msg.other {
      align-self: flex-start;
      background: ${isLight ? "#ffffff" : "#101e42"};
      border: 1px solid ${isLight ? "#d4dff7" : "#22376e"};
      color: ${isLight ? "#0f172a" : "#f1f5f9"};
      border-bottom-left-radius: 4px;
    }
    .ds-msg.bot-bubble {
      align-self: flex-start;
      width: 100%;
      max-width: 650px;
      background: ${isLight ? "#ffffff" : "#101e42"};
      border: 1.5px solid ${isLight ? "#bfdbfe" : "#2563eb"};
      border-left: 4px solid #2b83ea;
      color: ${isLight ? "#0f172a" : "#f1f5f9"};
      border-radius: 14px;
      border-bottom-left-radius: 4px;
    }
    .ds-msg.system {
      align-self: center;
      max-width: 90%;
      background: ${isLight ? "#e8effc" : "#122147"};
      border: 1px solid ${isLight ? "#cbd8f5" : "#22376e"};
      color: ${isLight ? "#1e3a8a" : "#cbd5e1"};
      font-size: 12.5px;
      text-align: center;
      border-radius: 11px;
    }
    .ds-msg.tc-accepted {
      align-self: flex-start;
      max-width: 650px;
      background: ${isLight ? "#ecfdf5" : "rgba(16, 185, 129, 0.16)"};
      border: 1.5px solid #10b981;
      border-left: 4px solid #10b981;
      color: ${isLight ? "#065f46" : "#6ee7b7"};
      font-size: 13px;
      font-weight: 700;
      border-radius: 12px;
      padding: 10px 15px;
    }
    .ds-msg.ticket {
      align-self: center;
      width: 100%;
      max-width: 680px;
      background: ${isLight ? "#fffbeb" : "#262016"};
      border: 1.5px solid #f59e0b;
      color: ${isLight ? "#78350f" : "#fde68a"};
      border-radius: 14px;
    }
    .ds-msg.flash {
      outline: 2.5px solid #38bdf8;
      box-shadow: 0 0 0 6px rgba(56, 189, 248, 0.25);
    }
    .ds-party-pill-green {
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
    .ds-member-pill {
      display: inline-flex;
      align-items: center;
      background: ${isLight ? "#e2e8f0" : "#1a2c59"};
      color: ${isLight ? "#475569" : "#94a3b8"};
      font-size: 10.5px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
    }
    .ds-quote-box {
      background: rgba(11, 25, 61, 0.24);
      border-left: 3px solid #38bdf8;
      padding: 6px 10px;
      border-radius: 7px;
      margin-bottom: 7px;
      font-size: 12px;
      cursor: pointer;
    }
    .ds-msg-actions {
      display: flex;
      gap: 10px;
      margin-top: 6px;
      font-size: 11px;
      opacity: 0.85;
    }
    .ds-msg-action-btn {
      background: none;
      border: none;
      color: inherit;
      cursor: pointer;
      font-size: 11px;
      font-weight: 600;
      padding: 0;
    }
    .ds-composer {
      background: ${isLight ? "#ffffff" : "#0d1836"};
      border-top: 1px solid ${isLight ? "#cbd8f5" : "#1e3266"};
      padding: 12px 20px;
      z-index: 20;
    }
    .ds-input {
      width: 100%;
      background: ${isLight ? "#f8faff" : "#071024"};
      border: 1.5px solid ${isLight ? "#cbd8f5" : "#264085"};
      color: ${isLight ? "#0f172a" : "#f1f5f9"};
      padding: 10px 14px;
      border-radius: 10px;
      font-size: 14px;
      outline: none;
    }
    .ds-input:focus { border-color: #2b83ea; }
    .ds-btn {
      background: ${isLight ? "#eef4ff" : "#14244d"};
      border: 1px solid ${isLight ? "#cbd8f5" : "#264085"};
      color: ${isLight ? "#0b193d" : "#e2e8f0"};
      padding: 8px 13px;
      border-radius: 9px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      text-decoration: none;
    }
    .ds-btn:hover { background: #2b83ea; border-color: #2b83ea; color: #ffffff; }
    .ds-btn-primary {
      background: linear-gradient(135deg, #1d4ed8 0%, #2b83ea 100%);
      border-color: #2b83ea;
      color: #ffffff;
    }
    .ds-btn-green {
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      border-color: #10b981;
      color: #ffffff;
    }
    .ds-btn-header {
      background: rgba(255, 255, 255, 0.14);
      border: 1px solid rgba(255, 255, 255, 0.28);
      color: #ffffff;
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
    .ds-btn-header:hover { background: rgba(255, 255, 255, 0.24); }
    .ds-dropdown {
      position: absolute;
      right: 0;
      top: calc(100% + 6px);
      background: ${isLight ? "#ffffff" : "#101e42"};
      border: 1px solid ${isLight ? "#cbd8f5" : "#264085"};
      border-radius: 12px;
      min-width: 225px;
      padding: 6px;
      box-shadow: 0 14px 34px rgba(11, 25, 61, 0.35);
      z-index: 60;
    }
    .ds-dd-item {
      width: 100%;
      background: transparent;
      border: none;
      color: ${isLight ? "#0f172a" : "#e2e8f0"};
      padding: 9px 11px;
      border-radius: 8px;
      font-size: 13px;
      text-align: left;
      cursor: pointer;
      display: flex;
      justify-content: space-between;
      align-items: center;
      text-decoration: none;
    }
    .ds-dd-item:hover { background: ${isLight ? "#eff6ff" : "#1b316b"}; }
    .ds-card {
      background: ${isLight ? "#ffffff" : "#0f1c3d"};
      border: 1px solid ${isLight ? "#cbd8f5" : "#22376e"};
      border-radius: 16px;
      padding: 24px;
      box-shadow: ${isLight ? "0 10px 28px rgba(11, 25, 61, 0.07)" : "0 14px 36px rgba(2, 6, 23, 0.45)"};
    }
  `;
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
        <div onContextMenu={(e) => e.preventDefault()} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div className="ds-card" style={{ width: "100%", maxWidth: 440 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div>
                <h1 style={{ fontSize: 20, fontWeight: 800, color: isLight ? "#0b193d" : "#ffffff" }}>
                  🛡️ Urjitam Deal Shield
                </h1>
                <span style={{ fontSize: 11.5, color: "#2b83ea", fontWeight: 700 }}>By Urjitam Group</span>
              </div>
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
          <div className="ds-header">
            <div>
              <h1 style={{ fontSize: 19, fontWeight: 800 }}>🛡️ Urjitam Deal Shield</h1>
              <span style={{ fontSize: 11.5, color: "#bfdbfe" }}>Deal Room Workspace • By Urjitam Group</span>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="ds-btn-header">
                {isLight ? "🌙 Dark" : "☀️ Light"}
              </button>
              {isAdminUser && (
                <a href="/admin" className="ds-btn-header" style={{ background: "#f59e0b", borderColor: "#fbbf24", color: "#0b193d", fontWeight: 800 }}>
                  🛡️ Admin Console →
                </a>
              )}
              <button type="button" onClick={handleSignOut} className="ds-btn-header">Sign Out</button>
            </div>
          </div>

          <div style={{ maxWidth: 780, width: "100%", margin: "28px auto", padding: "0 16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
              <div style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8" }}>
                Signed in as <strong>{userEmail}</strong>{" "}
                {isAdminUser && (
                  <span style={{ background: "#f59e0b", color: "#0b193d", fontWeight: 800, fontSize: 10.5, padding: "2px 8px", borderRadius: 999, marginLeft: 4 }}>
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
                  Enter the Project Name, Party A / Party B details, and apply your Promo Code to unlock room access.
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

                  <div style={{ padding: 14, borderRadius: 12, background: isLight ? "#eef4ff" : "#0b1530", border: `1px solid ${isLight ? "#bfdbfe" : "#264085"}` }}>
                    <label style={{ fontSize: 12, fontWeight: 800, display: "block", marginBottom: 6 }}>
                      🎟️ Apply Promo Code *
                    </label>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        type="text"
                        value={promoCodeInput}
                        onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                        placeholder="Enter DOWNTOWN or CHAVANNI"
                        className="ds-input"
                        style={{ textTransform: "uppercase", fontWeight: 700 }}
                      />
                      <button type="button" onClick={handleApplyPromoCode} className="ds-btn ds-btn-primary">
                        Apply Code
                      </button>
                    </div>
                    {appliedPromo && (
                      <div style={{ marginTop: 8, fontSize: 12.5, fontWeight: 700, color: "#10b981" }}>
                        ✓ Promo Code <strong>{appliedPromo.code}</strong> Applied — {appliedPromo.label}
                      </div>
                    )}
                                        {promoError && (
                      <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: "#ef4444" }}>
                        {promoError}
                      </div>
                    )}
                  </div>

                  <button disabled={creatingRoom} type="submit" className="ds-btn ds-btn-primary" style={{ justifyContent: "center", padding: 12, fontSize: 14, marginTop: 4 }}>
                    {creatingRoom
                      ? "Creating Deal Room..."
                      : appliedPromo
                      ? appliedPromo.amount === 0
                        ? "🛡️ Launch Deal Room (FREE with DOWNTOWN)"
                        : "💳 Confirm ₹1 Payment & Launch Deal Room (CHAVANNI)"
                      : "🛡️ Apply Promo Code to Launch Deal Room"}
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
        <div className="ds-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: "0.04em", color: "#bfdbfe" }}>
                🛡️ URJITAM DEAL SHIELD
              </span>
              {isAdminUser && (
                <span style={{ background: "#f59e0b", border: "1.5px solid #fef08a", color: "#0b193d", fontSize: 10.5, fontWeight: 900, padding: "2px 10px", borderRadius: 999 }}>
                  🛡️ ADMIN MODE
                </span>
              )}
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 800, marginTop: 2, color: "#ffffff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {deal?.title || (dealLoading ? "Loading Project..." : "Protected Deal Room")}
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
                    <span>🔒 Backup</span>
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
              <span style={{ fontSize: 11, fontWeight: 700, color: "#2b83ea", display: "block" }}>
                📌 Pinned by {activePin.sender}
              </span>
              <span style={{ fontSize: 13, color: isLight ? "#0f172a" : "#e2e8f0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" }}>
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
              {loginError || "This Deal Room was not found or your email is not authorized."}
            </p>
            <button type="button" onClick={returnToWorkspace} className="ds-btn ds-btn-primary">Return to Workspace</button>
          </div>
        ) : (
          <>
            <div className="ds-chat-stream" onScroll={handleChatScrollAndIdle}>
              {deal && (
                <>
                  <div className="ds-msg bot-bubble">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, fontSize: 11.5, color: "#2b83ea", fontWeight: 800 }}>
                      <span>🛡️ Urjitam Deal Shield Team • Automated Message</span>
                      <span style={{ opacity: 0.75, fontWeight: 600 }}>{formatDateTime(deal.created_at)}</span>
                    </div>
                    <div style={{ fontSize: 13.5, lineHeight: 1.65, display: "flex", flexDirection: "column", gap: 8 }}>
                      <div>👋 <strong>Welcome to Urjitam Deal Shield!</strong></div>
                      <div>Dear Parties,</div>
                      <div>Your deal room is now active.</div>
                      <div>Please use this group for all deal-related communication, updates, confirmations, and discussions.</div>
                      <div>Both parties are requested to keep Urjitam Deal Shield informed about any changes, concerns, or issues throughout the project.</div>
                      <div>Urjitam Deal Shield will act as a Project Observer to ensure clear communication and proper coordination.</div>
                      <div>Let&apos;s keep this deal transparent and smooth!</div>
                      <div style={{ marginTop: 4 }}>
                        <strong>Team Urjitam Deal Shield</strong><br />
                        <span style={{ fontSize: 12, color: isLight ? "#475569" : "#94a3b8" }}>By Urjitam Group</span>
                      </div>
                    </div>
                  </div>

                  <div className="ds-msg bot-bubble">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, fontSize: 11.5, color: "#2b83ea", fontWeight: 800 }}>
                      <span>📜 Urjitam Deal Shield Team • Terms &amp; Conditions</span>
                      <span style={{ opacity: 0.75, fontWeight: 600 }}>{formatDateTime(deal.created_at)}</span>
                    </div>

                    <div style={{ fontSize: 13.5, lineHeight: 1.6, marginBottom: 12 }}>
                      Before starting communication in this Deal Room, both <strong>Party A ({deal.customer_name || "Party A"})</strong> and <strong>Party B ({deal.party_b_name || "Party B"})</strong> are requested to review and accept the official <strong>Urjitam Deal Shield Terms &amp; Conditions</strong>:
                    </div>

                    <div style={{ marginBottom: 14 }}>
                      <button
                        type="button"
                        onClick={() => setShowTermsModal(true)}
                        className="ds-btn ds-btn-primary"
                        style={{ padding: "8px 14px", fontSize: 12.5 }}
                      >
                        📄 Open &amp; Read Terms &amp; Conditions
                      </button>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 10, background: isLight ? "#f4f7ff" : "#0b1530", border: `1px solid ${isLight ? "#cbd8f5" : "#1e3266"}` }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                        <span style={{ fontSize: 12.5, fontWeight: 700 }}>
                          {termsStatus.partyAAccepted
                            ? `✅ Party A (${deal.customer_name || "Party A"}) — Accepted`
                            : `⏳ Party A (${deal.customer_name || "Party A"}) — Pending`}
                        </span>
                        {canAcceptAsPartyA && (
                          <button
                            disabled={acceptingTerms}
                            type="button"
                            onClick={() => handleAcceptTermsForRole("Party A")}
                            className="ds-btn ds-btn-green"
                            style={{ padding: "6px 14px", fontSize: 12 }}
                          >
                            {acceptingTerms ? "Saving..." : "✓ Accept as Party A"}
                          </button>
                        )}
                      </div>

                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                        <span style={{ fontSize: 12.5, fontWeight: 700 }}>
                          {termsStatus.partyBAccepted
                            ? `✅ Party B (${deal.party_b_name || "Party B"}) — Accepted`
                            : `⏳ Party B (${deal.party_b_name || "Party B"}) — Pending`}
                        </span>
                        {canAcceptAsPartyB && (
                          <button
                            disabled={acceptingTerms}
                            type="button"
                            onClick={() => handleAcceptTermsForRole("Party B")}
                            className="ds-btn ds-btn-green"
                            style={{ padding: "6px 14px", fontSize: 12 }}
                          >
                            {acceptingTerms ? "Saving..." : "✓ Accept as Party B"}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}
              {messages.map((m) => {
                const raw = String(m.content || "");
                if (
                  m.sender_role === "AdminSilentLog" ||
                  raw.startsWith("[PIN_MSG]") ||
                  raw.startsWith("[UNPIN_MSG]") ||
                  raw.startsWith("[TC_ACCEPT]") ||
                  raw === "[AUTO_GREETING]" ||
                  raw === "[AUTO_TC_PROMPT]"
                ) {
                  return null;
                }

                if (raw.startsWith("[TC_NOTIFY]")) {
                  return (
                    <div
                      key={m.id}
                      ref={(el) => { msgRefs.current[m.id] = el; }}
                      className="ds-msg tc-accepted"
                    >
                      <div style={{ fontSize: 11, opacity: 0.85, marginBottom: 3 }}>
                        🛡️ Urjitam Deal Shield Team • {formatDateTime(m.created_at)}
                      </div>
                      {stripEmails(raw.slice(11))}
                    </div>
                  );
                }

                const { replyTo, body } = parseMessagePayload(raw);
                const isTicketMsg = body.includes("[SUPPORT TICKET]");
                const isSys = m.sender_role === "System";
                const isMine = m.sender_email?.toLowerCase() === userEmail && !isSys && !isTicketMsg;
                const isSenderMainParty = m.sender_role === "Party A" || m.sender_role === "Party B";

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
                      <div style={{ fontSize: 11, opacity: 0.92, marginBottom: 5, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <strong>{m.sender_name || "Participant"}</strong>
                        {isSenderMainParty ? (
                          <span style={{ background: isMine ? "rgba(16,185,129,0.35)" : "rgba(16,185,129,0.2)", border: "1px solid #34d399", color: isMine ? "#d1fae5" : (isLight ? "#047857" : "#34d399"), fontSize: 10, fontWeight: 800, padding: "1px 7px", borderRadius: 999 }}>
                            ★ {m.sender_role}
                          </span>
                        ) : (
                          <span style={{ background: "rgba(148,163,184,0.22)", fontSize: 10, fontWeight: 700, padding: "1px 7px", borderRadius: 999 }}>
                            {m.sender_role}
                          </span>
                        )}
                        <span>• {formatDateTime(m.created_at)}</span>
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
                          style={{ color: isMine ? "#bae6fd" : "#2b83ea", fontSize: 12, fontWeight: 600, textDecoration: "underline" }}
                        >
                          📎 {m.file_name}
                        </a>
                      </div>
                    )}

                    {!isSys && !isLocked && (termsStatus.bothAccepted || isAdminUser) && (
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
                  🔒 {deal?.title || "This Deal Room"} is {String(deal.status).toUpperCase()} and read-only.
                </div>
              ) : !isAdminUser && !termsStatus.bothAccepted ? (
                <div style={{ background: isLight ? "#fef3c7" : "#262016", border: "1px solid #f59e0b", color: isLight ? "#92400e" : "#fcd34d", padding: 12, borderRadius: 11, textAlign: "center", fontSize: 13, fontWeight: 600 }}>
                  ⏳ Chatting is locked until both <strong>{deal?.customer_name || "Party A"}</strong> (Party A) and <strong>{deal?.party_b_name || "Party B"}</strong> (Party B) accept the Terms &amp; Conditions above.
                </div>
              ) : (
                <form onSubmit={handleSendMessage} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {replyingTo && (
                    <div style={{ background: isLight ? "#eff6ff" : "#13234d", borderLeft: "3px solid #2b83ea", padding: "7px 12px", borderRadius: 8, fontSize: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, color: "#2b83ea" }}>↩ Replying to {replyingTo.sender}</div>
                        <div style={{ color: isLight ? "#475569" : "#cbd5e1", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {replyingTo.snippet}
                        </div>
                      </div>
                      <button type="button" onClick={() => setReplyingTo(null)} style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer", fontSize: 15, marginLeft: 10 }}>✕</button>
                    </div>
                  )}

                  {selectedFile && (
                    <div style={{ background: isLight ? "#f1f5f9" : "#13234d", border: "1px solid #2b83ea", padding: "6px 12px", borderRadius: 8, fontSize: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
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
                      onFocus={handleChatScrollAndIdle}
                      onChange={(e) => {
                        setMsgText(e.target.value);
                        handleChatScrollAndIdle();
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
        {showTermsModal && (

          <div
            onClick={() => setShowTermsModal(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(7, 16, 36, 0.85)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}
          >
            <div onClick={(e) => e.stopPropagation()} className="ds-card" style={{ width: "100%", maxWidth: 680, maxHeight: "88vh", display: "flex", flexDirection: "column", padding: 22 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 12, borderBottom: `1px solid ${isLight ? "#cbd8f5" : "#22376e"}` }}>
                <div>
                  <h3 style={{ fontSize: 17, fontWeight: 800 }}>📜 Urjitam Deal Shield — Terms &amp; Conditions</h3>
                  <span style={{ fontSize: 11.5, color: "#2b83ea", fontWeight: 700 }}>Read-Only Governance Agreement • By Urjitam Group</span>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <a href="/terms" target="_blank" rel="noreferrer" className="ds-btn" style={{ fontSize: 11.5 }}>
                    Open Full Page ↗
                  </a>
                  <button type="button" onClick={() => setShowTermsModal(false)} className="ds-btn" style={{ padding: "4px 10px" }}>✕</button>
                </div>
              </div>

              <div style={{ overflowY: "auto", padding: "14px 4px", fontSize: 13, lineHeight: 1.65, display: "flex", flexDirection: "column", gap: 10 }}>
                <p><strong>1. Platform Role &amp; Neutral Project Observer:</strong> Urjitam Deal Shield (&ldquo;UDS&rdquo;), operated by Urjitam Group, acts strictly as a neutral digital workspace and Project Observer. UDS is not a party, broker, guarantor, escrow trustee, or legal representative to any commercial transaction between Party A and Party B.</p>
                <p><strong>2. Mutual Acceptance Requirement:</strong> Both Party A and Party B must formally accept these Terms &amp; Conditions before initiating communication inside the Deal Room.</p>
                <p><strong>3. Transparency &amp; Full Disclosure:</strong> Both parties agree to use this Deal Room for all material deal-related communication, updates, confirmations, and milestones, and to keep Urjitam Deal Shield informed of any changes, delays, concerns, or issues.</p>
                <p><strong>4. Immutable Timestamped Records:</strong> All messages, files, and acceptances recorded inside the Deal Room are permanently timestamped for mutual accountability and dispute prevention.</p>
                <p><strong>5. Confidentiality &amp; Read-Only Backups:</strong> Participants shall not share unauthorized screenshots or external disclosures. Official backups are generated strictly as locked Read-Only files stamped with the exact download date and time.</p>
                <p><strong>6. Governing Law &amp; Jurisdiction:</strong> These Terms &amp; Conditions are governed by the laws of India, with exclusive jurisdiction in Pune, Maharashtra.</p>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, paddingTop: 12, borderTop: `1px solid ${isLight ? "#cbd8f5" : "#22376e"}` }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {canAcceptAsPartyA && (
                    <button
                      disabled={acceptingTerms}
                      type="button"
                      onClick={() => {
                        handleAcceptTermsForRole("Party A");
                        setShowTermsModal(false);
                      }}
                      className="ds-btn ds-btn-green"
                    >
                      ✓ Accept as Party A
                    </button>
                  )}
                  {canAcceptAsPartyB && (
                    <button
                      disabled={acceptingTerms}
                      type="button"
                      onClick={() => {
                        handleAcceptTermsForRole("Party B");
                        setShowTermsModal(false);
                      }}
                      className="ds-btn ds-btn-green"
                    >
                      ✓ Accept as Party B
                    </button>
                  )}
                </div>
                <button type="button" onClick={() => setShowTermsModal(false)} className="ds-btn">Close</button>
              </div>
            </div>
          </div>
        )}

        {membersModalOpen && (
          <div
            onClick={() => setMembersModalOpen(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(7, 16, 36, 0.82)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}
          >
            <div onClick={(e) => e.stopPropagation()} className="ds-card" style={{ width: "100%", maxWidth: 470 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <h3 style={{ fontSize: 18, fontWeight: 800 }}>👥 Group Members ({groupMembersList.length})</h3>
                <button type="button" onClick={() => setMembersModalOpen(false)} className="ds-btn" style={{ padding: "4px 9px" }}>✕</button>
              </div>
              <p style={{ fontSize: 12, color: isLight ? "#475569" : "#94a3b8", marginBottom: 14 }}>
                <strong>Party A</strong> and <strong>Party B</strong> are the primary deal parties. Additional authorized users join as Members.
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 240, overflowY: "auto", marginBottom: 16 }}>
                {groupMembersList.map((m, idx) => (
                  <div
                    key={`${m.name}-${idx}`}
                    style={{
                      background: m.isMainParty ? (isLight ? "#ecfdf5" : "rgba(16, 185, 129, 0.1)") : (isLight ? "#f8faff" : "#071024"),
                      border: `1.5px solid ${m.isMainParty ? "#10b981" : (isLight ? "#cbd8f5" : "#22376e")}`,
                      borderRadius: 10,
                      padding: "10px 12px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8
                    }}
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 13.5, fontWeight: 800 }}>{m.name}</span>
                        {m.isMainParty ? (
                          <span className="ds-party-pill-green">★ {m.role} (Main)</span>
                        ) : (
                          <span className="ds-member-pill">Member</span>
                        )}
                      </div>
                      {!m.isMainParty && m.addedBy && m.addedBy !== "System" && (
                        <div style={{ fontSize: 11, color: isLight ? "#64748b" : "#94a3b8", marginTop: 3 }}>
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
                        style={{ color: "#ef4444", borderColor: "rgba(239, 68, 68, 0.45)", padding: "5px 9px", fontSize: 11 }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {!isLocked && (
                <form onSubmit={handleAddParticipant} style={{ borderTop: `1px solid ${isLight ? "#e2e8f0" : "#22376e"}`, paddingTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>➕ Authorize New Member</div>
                  <input type="text" required value={newMemberName} onChange={(e) => setNewMemberName(e.target.value)} placeholder="Member Full Name *" className="ds-input" />
                  <input type="email" required value={newMemberEmail} onChange={(e) => setNewMemberEmail(e.target.value)} placeholder="Member Personal or Corporate Email *" className="ds-input" />
                  <button disabled={savingMember} type="submit" className="ds-btn ds-btn-primary" style={{ justifyContent: "center", padding: 10 }}>
                    {savingMember ? "Adding Member..." : "✓ Authorize Member"}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
        {ticketModalOpen && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(7, 16, 36, 0.82)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}>
            <div className="ds-card" style={{ width: "100%", maxWidth: 440, border: "1.5px solid #2b83ea" }}>
              <h3 style={{ fontSize: 18, marginBottom: 6 }}>🎫 Raise Support Ticket</h3>
              <p style={{ fontSize: 12, color: isLight ? "#64748b" : "#94a3b8", marginBottom: 14 }}>
                Project: <strong>{deal?.title || "Deal Room"}</strong>
              </p>
              <form onSubmit={handleRaiseTicketSubmit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Company Name</label>
                  <input
                    type="text"
                    value={ticketCompany}
                    onChange={(e) => setTicketCompany(e.target.value)}
                    placeholder="Your company name..."
                    className="ds-input"
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Contact Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={ticketPhone}
                    onChange={(e) => setTicketPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="ds-input"
                  />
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
                  <button type="button" onClick={() => setTicketModalOpen(false)} className="ds-btn">
                    Cancel
                  </button>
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
            style={{ position: "fixed", inset: 0, background: "rgba(7, 16, 36, 0.8)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 16 }}
          >
            <div onClick={(e) => e.stopPropagation()} className="ds-card" style={{ width: "100%", maxWidth: 420 }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 8 }}>🔒 Backup</h3>
              <p style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8", lineHeight: 1.55, marginBottom: 16 }}>
                Your backup will be generated and downloaded as a locked <strong>Read-Only file</strong> stamped with the current date and time so it cannot be edited.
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
