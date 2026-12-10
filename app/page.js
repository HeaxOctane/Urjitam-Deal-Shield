"use client";

export const dynamic = "force-dynamic";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key"
);

const ADMIN_EMAILS = [
  "ceo@urjitam.com",
  "info@urjitam.com",
  "support@urjitam.com",
  "admin@urjitam.com"
];

const ADMIN_NAMES = {
  "ceo@urjitam.com": "CEO — Urjitam Group",
  "info@urjitam.com": "Urjitam Info Desk",
  "support@urjitam.com": "Urjitam Support Team",
  "admin@urjitam.com": "Urjitam Admin"
};

const PROMO_CODES = {
  DOWNTOWN: { code: "DOWNTOWN", amount: 0, label: "100% Free Launch (₹0)" },
  CHAVANNI: { code: "CHAVANNI", amount: 1, label: "Special Promo Offer (₹1)" }
};

const TERMS_AND_CONDITIONS_TEXT = `URJITAM DEAL SHIELD (UDS) — OFFICIAL TERMS & CONDITIONS
By Urjitam Group

1. ROLE OF URJITAM DEAL SHIELD
Urjitam Deal Shield acts strictly as a neutral Project Observer and structured communication record platform. Urjitam Group does not act as a legal arbitrator, financial escrow custodian, or guarantor of commercial performance unless explicitly agreed in a separate signed contract.

2. AUTHORIZED PARTICIPANTS & PRIVACY
Only verified Main Parties (Party A & Party B) and explicitly authorized Members may access this Deal Room. Participant email addresses are masked from non-admin members to protect privacy and prevent unauthorized solicitation.

3. IMMUTABLE COMMUNICATION & AUDIT TRAIL
All messages, file attachments, Terms & Conditions acceptances, and Support Tickets inside this Deal Room are timestamped and preserved for transparency. Parties agree to conduct all material deal discussions, approvals, and scope changes inside this Deal Room.

4. MANDATORY DUAL ACCEPTANCE
Active messaging inside the Deal Room remains locked until both Party A and Party B formally review and accept these Terms & Conditions. Acceptance by an authorized Main Party (or verified Admin on documented instruction) binds that party to these platform rules.

5. SUPPORT TICKETS & ESCALATIONS
Either party may raise a Support Ticket through Deal Actions to notify the Urjitam Deal Shield team of delays, disputes, or coordination issues.

6. COMPLIANCE & LAWFUL USE
Both parties confirm that the underlying transaction, shared documents, and communications comply with all applicable laws of India and do not involve prohibited or unlawful goods or services.`;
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

function stripEmails(text) {
  if (!text) return "";
  return String(text).replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[protected]");
}

function parseMessagePayload(rawContent) {
  const raw = String(rawContent || "");
  if (raw.startsWith("[REPLY_JSON]")) {
    const nlIdx = raw.indexOf("\n");
    if (nlIdx !== -1) {
      try {
        const replyObj = JSON.parse(raw.slice(12, nlIdx));
        return { replyTo: replyObj, body: raw.slice(nlIdx + 1) };
      } catch {}
    }
  }
  return { replyTo: null, body: raw };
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
    if (line.startsWith("Company:")) {
      company = line.replace("Company:", "").trim();
    } else if (line.startsWith("Raised By:")) {
      raisedBy = line.replace("Raised By:", "").trim();
    } else if (line.startsWith("Role:")) {
      role = line.replace("Role:", "").trim();
    } else if (line.startsWith("Details:")) {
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

function computeTermsStatus(deal, messages) {
  let partyAAccepted = Boolean(deal?.party_a_tc_accepted);
  let partyBAccepted = Boolean(deal?.party_b_tc_accepted);

  for (const m of messages || []) {
    const c = String(m.content || "");
    if (c.startsWith("[TC_ACCEPT]")) {
      try {
        const data = JSON.parse(c.slice(11));
        if (data.role === "Party A") partyAAccepted = true;
        if (data.role === "Party B") partyBAccepted = true;
      } catch {}
    }
  }

  const bothAccepted = partyAAccepted && partyBAccepted;
  let label = "Pending Both Parties";
  if (bothAccepted) label = "Accepted by Both Party A & Party B";
  else if (partyAAccepted) label = "Accepted by Party A (Awaiting Party B)";
  else if (partyBAccepted) label = "Accepted by Party B (Awaiting Party A)";

  return { partyAAccepted, partyBAccepted, bothAccepted, label };
}

function getAuthorizedParticipant(deal, email, dynamicAdmins = ADMIN_EMAILS) {
  if (!deal || !email) return null;
  const clean = email.trim().toLowerCase();
  if (dynamicAdmins.includes(clean) || clean.endsWith("@urjitam.com")) {
    return {
      name: ADMIN_NAMES[clean] || "Urjitam Admin",
      role: "Admin Mode",
      isMainParty: false
    };
  }
  if (deal.customer_email?.trim().toLowerCase() === clean) {
    return {
      name: deal.customer_name || "Party A",
      role: "Party A",
      isMainParty: true
    };
  }
  if (deal.party_b_email?.trim().toLowerCase() === clean) {
    return {
      name: deal.party_b_name || "Party B",
      role: "Party B",
      isMainParty: true
    };
  }
  const extra = Array.isArray(deal.participants) ? deal.participants : [];
  const found = extra.find((p) => p?.email?.trim().toLowerCase() === clean);
  if (found) {
    return {
      name: found.name || "Member",
      role: "Member",
      isMainParty: false
    };
  }
  return null;
}
export default function DealShieldWorkspace() {
  const [themeMode, setThemeMode] = useState("light");
  const isLight = themeMode === "light";

  const [roomId, setRoomId] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [dbAdminEmails, setDbAdminEmails] = useState([]);
  const allAdminEmails = useMemo(() => {
    return Array.from(new Set([...ADMIN_EMAILS, ...dbAdminEmails]));
  }, [dbAdminEmails]);

  const [loginInput, setLoginInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [verifyingLogin, setVerifyingLogin] = useState(false);

  const [userDeals, setUserDeals] = useState([]);
  const [loadingDeals, setLoadingDeals] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [projectTitle, setProjectTitle] = useState("");
  const [partyAName, setPartyAName] = useState("");
  const [partyBName, setPartyBName] = useState("");
  const [partyBEmail, setPartyBEmail] = useState("");
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [creatingRoom, setCreatingRoom] = useState(false);

  const [deal, setDeal] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingRoom, setLoadingRoom] = useState(false);
  const [accessDeniedMsg, setAccessDeniedMsg] = useState("");

  const [newMessage, setNewMessage] = useState("");
  const [replyingTo, setReplyingTo] = useState(null);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  const [showDealActions, setShowDealActions] = useState(false);
  const [showManageMembers, setShowManageMembers] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showTicketModal, setShowTicketModal] = useState(false);

  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [savingMember, setSavingMember] = useState(false);

  const [ticketCompany, setTicketCompany] = useState("");
  const [ticketDetails, setTicketDetails] = useState("");
  const [submittingTicket, setSubmittingTicket] = useState(false);

  const [acceptingTerms, setAcceptingTerms] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const chatEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const toggleThemeMode = (nextMode) => {
    setThemeMode(nextMode);
    localStorage.setItem("uds_theme_mode", nextMode);
  };

  const isAdminUser = useMemo(() => {
    const clean = userEmail.trim().toLowerCase();
    return Boolean(clean) && (allAdminEmails.includes(clean) || clean.endsWith("@urjitam.com"));
  }, [userEmail, allAdminEmails]);

  const currentParticipant = useMemo(() => {
    return getAuthorizedParticipant(deal, userEmail, allAdminEmails);
  }, [deal, userEmail, allAdminEmails]);

  const termsStatus = useMemo(() => {
    return computeTermsStatus(deal, messages);
  }, [deal, messages]);

  const loadUserDashboard = useCallback(async (emailToLoad, dynamicAdminsList = allAdminEmails) => {
    const clean = emailToLoad.trim().toLowerCase();
    if (!clean) return;
    setLoadingDeals(true);
    const { data, error } = await supabase
      .from("deals")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      if (dynamicAdminsList.includes(clean) || clean.endsWith("@urjitam.com")) {
        setUserDeals(data);
      } else {
        const filtered = data.filter((d) => {
          const isA = d.customer_email?.trim().toLowerCase() === clean;
          const isB = d.party_b_email?.trim().toLowerCase() === clean;
          const extra = Array.isArray(d.participants) ? d.participants : [];
          const isMember = extra.some((p) => p?.email?.trim().toLowerCase() === clean);
          return isA || isB || isMember;
        });
        setUserDeals(filtered);
      }
    }
    setLoadingDeals(false);
  }, [allAdminEmails]);

  const loadRoomData = useCallback(async (targetRoomId, emailToVerify, dynamicAdminsList = allAdminEmails) => {
    if (!targetRoomId || !emailToVerify) return;
    setLoadingRoom(true);
    setAccessDeniedMsg("");

    const { data: dealData, error: dealErr } = await supabase
      .from("deals")
      .select("*")
      .eq("id", targetRoomId)
      .single();

    if (dealErr || !dealData) {
      setAccessDeniedMsg("Deal Room not found or invalid room link.");
      setDeal(null);
      setLoadingRoom(false);
      return;
    }

    const authUser = getAuthorizedParticipant(dealData, emailToVerify, dynamicAdminsList);
    if (!authUser) {
      setAccessDeniedMsg(
        `Access Restricted: ${emailToVerify} is not registered as Party A, Party B, or an authorized Member in this Deal Room.`
      );
      setDeal(null);
      setLoadingRoom(false);
      return;
    }

    setDeal(dealData);

    const { data: msgData } = await supabase
      .from("messages")
      .select("*")
      .eq("deal_id", targetRoomId)
      .order("created_at", { ascending: true });

    setMessages(msgData || []);
    setLoadingRoom(false);
  }, [allAdminEmails]);
  useEffect(() => {
    const savedTheme = localStorage.getItem("uds_theme_mode");
    if (savedTheme === "dark" || savedTheme === "light") {
      setThemeMode(savedTheme);
    }

    const params = new URLSearchParams(window.location.search);
    const rParam = params.get("room") || "";
    setRoomId(rParam);

    const init = async () => {
      const { data: adminRows } = await supabase.from("admins").select("email");
      const fetchedAdmins = Array.isArray(adminRows)
        ? adminRows.map((a) => String(a.email || "").trim().toLowerCase()).filter(Boolean)
        : [];
      setDbAdminEmails(fetchedAdmins);
      const mergedAdmins = Array.from(new Set([...ADMIN_EMAILS, ...fetchedAdmins]));

      const savedEmail = localStorage.getItem("uds_verified_email");
      if (savedEmail) {
        const clean = savedEmail.trim().toLowerCase();
        setUserEmail(clean);
        if (rParam) {
          loadRoomData(rParam, clean, mergedAdmins);
        } else {
          loadUserDashboard(clean, mergedAdmins);
        }
      }
      setAuthLoading(false);
    };

    init();
  }, [loadRoomData, loadUserDashboard]);

  useEffect(() => {
    if (!roomId || !deal?.id) return;
    const channel = supabase
      .channel(`room-live-${roomId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `deal_id=eq.${roomId}` },
        (payload) => {
          setMessages((prev) => {
            if (prev.some((m) => m.id === payload.new.id)) return prev;
            return [...prev, payload.new];
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "deals", filter: `id=eq.${roomId}` },
        (payload) => {
          setDeal(payload.new);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, deal?.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleDirectEmailVerify = async (e) => {
    e.preventDefault();
    const cleanEmail = loginInput.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setLoginError("Please enter a valid personal or corporate email address.");
      return;
    }

    setVerifyingLogin(true);
    setLoginError("");

    const { data: adminRows } = await supabase.from("admins").select("email");
    const fetchedAdmins = Array.isArray(adminRows)
      ? adminRows.map((a) => String(a.email || "").trim().toLowerCase()).filter(Boolean)
      : [];
    setDbAdminEmails(fetchedAdmins);
    const mergedAdmins = Array.from(new Set([...ADMIN_EMAILS, ...fetchedAdmins]));

    if (roomId) {
      const { data: dealData, error: dealErr } = await supabase
        .from("deals")
        .select("*")
        .eq("id", roomId)
        .single();

      if (dealErr || !dealData) {
        setLoginError("Deal Room not found. Please check your invite link.");
        setVerifyingLogin(false);
        return;
      }

      const authorized = getAuthorizedParticipant(dealData, cleanEmail, mergedAdmins);
      if (!authorized) {
        setLoginError(
          `Access Denied: "${cleanEmail}" is not authorized for this Deal Room. Only Party A, Party B, added Members, or Urjitam Admins may enter.`
        );
        setVerifyingLogin(false);
        return;
      }

      localStorage.setItem("uds_verified_email", cleanEmail);
      setUserEmail(cleanEmail);
      setDeal(dealData);
      const { data: msgData } = await supabase
        .from("messages")
        .select("*")
        .eq("deal_id", roomId)
        .order("created_at", { ascending: true });
      setMessages(msgData || []);
      setVerifyingLogin(false);
      return;
    }

    localStorage.setItem("uds_verified_email", cleanEmail);
    setUserEmail(cleanEmail);
    await loadUserDashboard(cleanEmail, mergedAdmins);
    setVerifyingLogin(false);
  };
  const handleSignOut = () => {
    localStorage.removeItem("uds_verified_email");
    setUserEmail("");
    setDeal(null);
    setMessages([]);
    setUserDeals([]);
    setLoginInput("");
    setLoginError("");
  };

  const handleOpenRoom = (targetId) => {
    const nextUrl = `/?room=${encodeURIComponent(targetId)}`;
    window.history.pushState({}, "", nextUrl);
    setRoomId(targetId);
    loadRoomData(targetId, userEmail, allAdminEmails);
  };

  const handleBackToDashboard = () => {
    window.history.pushState({}, "", "/");
    setRoomId("");
    setDeal(null);
    setMessages([]);
    setReplyingTo(null);
    setAccessDeniedMsg("");
    loadUserDashboard(userEmail, allAdminEmails);
  };

  const handleCreateNewDeal = async (e) => {
    e.preventDefault();
    if (!projectTitle.trim() || !partyAName.trim() || !partyBName.trim() || !partyBEmail.trim()) {
      alert("Please fill in Project Title, Party A Name, Party B Name, and Party B Email.");
      return;
    }

    setCreatingRoom(true);
    const cleanPromo = promoCodeInput.trim().toUpperCase();
    const matchedPromo = PROMO_CODES[cleanPromo] || null;

    const { data: createdDeal, error } = await supabase
      .from("deals")
      .insert({
        title: projectTitle.trim(),
        customer_name: partyAName.trim(),
        customer_email: userEmail.trim().toLowerCase(),
        party_b_name: partyBName.trim(),
        party_b_email: partyBEmail.trim().toLowerCase(),
        participants: [],
        status: "active",
        party_a_tc_accepted: false,
        party_b_tc_accepted: false,
        promo_code: matchedPromo ? matchedPromo.code : null,
        amount_paid: matchedPromo ? matchedPromo.amount : 0
      })
      .select()
      .single();

    if (error || !createdDeal) {
      alert("Could not create Deal Room: " + (error?.message || "Unknown error"));
      setCreatingRoom(false);
      return;
    }

    await supabase.from("messages").insert({
      deal_id: createdDeal.id,
      sender_role: "System",
      sender_name: "Urjitam Deal Shield",
      sender_email: "system@urjitam.com",
      content: `🛡️ Protected Deal Room "${createdDeal.title}" created. Both Party A (${createdDeal.customer_name}) and Party B (${createdDeal.party_b_name}) must review and accept the Terms & Conditions before messaging unlocks.`
    });

    setCreatingRoom(false);
    setShowCreateModal(false);
    setProjectTitle("");
    setPartyAName("");
    setPartyBName("");
    setPartyBEmail("");
    setPromoCodeInput("");
    handleOpenRoom(createdDeal.id);
  };

  const handleAcceptTerms = async () => {
    if (!deal || !currentParticipant || acceptingTerms) return;
    if (currentParticipant.role !== "Party A" && currentParticipant.role !== "Party B") return;

    setAcceptingTerms(true);
    const roleLabel = currentParticipant.role;
    const acceptedAt = new Date().toISOString();

    const updateFields =
      roleLabel === "Party A"
        ? { party_a_tc_accepted: true }
        : { party_b_tc_accepted: true };

    const willUnlockBoth =
      (roleLabel === "Party A" && termsStatus.partyBAccepted) ||
      (roleLabel === "Party B" && termsStatus.partyAAccepted);

    const { error: updateErr } = await supabase
      .from("deals")
      .update(updateFields)
      .eq("id", deal.id);

    if (updateErr) {
      alert("Could not record Terms acceptance: " + updateErr.message);
      setAcceptingTerms(false);
      return;
    }

    const tcMarkerPayload = JSON.stringify({
      role: roleLabel,
      name: currentParticipant.name,
      acceptedAt
    });

    const visibleSystemNotice = willUnlockBoth
      ? `[TC_NOTIFY]✓ Terms & Conditions accepted by ${roleLabel} (${currentParticipant.name}) on ${formatDateTime(acceptedAt)}. Both parties have now accepted — Chatting is now UNLOCKED!`
      : `[TC_NOTIFY]✓ Terms & Conditions accepted by ${roleLabel} (${currentParticipant.name}) on ${formatDateTime(acceptedAt)}. Awaiting acceptance from ${roleLabel === "Party A" ? "Party B" : "Party A"}.`;

    const { data: insertedRows } = await supabase
      .from("messages")
      .insert([
        {
          deal_id: deal.id,
          sender_role: "System",
          sender_name: "Urjitam Deal Shield",
          sender_email: userEmail,
          content: `[TC_ACCEPT]${tcMarkerPayload}`
        },
        {
          deal_id: deal.id,
          sender_role: "System",
          sender_name: "Urjitam Deal Shield",
          sender_email: userEmail,
          content: visibleSystemNotice
        }
      ])
      .select();

    setDeal((prev) => ({ ...prev, ...updateFields }));
    if (Array.isArray(insertedRows)) {
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const fresh = insertedRows.filter((r) => !existingIds.has(r.id));
        return [...prev, ...fresh];
      });
    }
    setAcceptingTerms(false);
    setShowTermsModal(false);
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !deal || !currentParticipant || sendingMsg) return;

    if (deal.status !== "active") {
      alert("This Deal Room is currently locked (Read-Only).");
      return;
    }

    if (!termsStatus.bothAccepted && currentParticipant.role !== "Admin Mode") {
      alert("Both Party A and Party B must accept the Terms & Conditions before sending messages.");
      return;
    }

    setSendingMsg(true);
    let finalContent = newMessage.trim();
    if (replyingTo) {
      finalContent = `[REPLY_JSON]${JSON.stringify({
        id: replyingTo.id,
        sender: replyingTo.sender,
        snippet: replyingTo.snippet
      })}\n${finalContent}`;
    }

    const { data: insertedMsg, error } = await supabase
      .from("messages")
      .insert({
        deal_id: deal.id,
        sender_role: currentParticipant.role,
        sender_name: currentParticipant.name,
        sender_email: userEmail,
        content: finalContent
      })
      .select()
      .single();

    if (!error && insertedMsg) {
      setMessages((prev) => (prev.some((m) => m.id === insertedMsg.id) ? prev : [...prev, insertedMsg]));
      setNewMessage("");
      setReplyingTo(null);
    } else if (error) {
      alert("Failed to send message: " + error.message);
    }
    setSendingMsg(false);
  };
  const handleFileUploadAndSend = async () => {
    if (!selectedFile || !deal || !currentParticipant || uploadingFile) return;

    if (deal.status !== "active") {
      alert("This Deal Room is locked (Read-Only).");
      return;
    }

    if (!termsStatus.bothAccepted && currentParticipant.role !== "Admin Mode") {
      alert("Both Party A and Party B must accept Terms & Conditions before uploading files.");
      return;
    }

    setUploadingFile(true);
    const safeName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${deal.id}/${Date.now()}_${safeName}`;

    const { error: uploadErr } = await supabase.storage
      .from("deal-files")
      .upload(filePath, selectedFile);

    if (uploadErr) {
      alert("File upload failed: " + uploadErr.message);
      setUploadingFile(false);
      return;
    }

    const { data: urlData } = supabase.storage.from("deal-files").getPublicUrl(filePath);
    const publicUrl = urlData?.publicUrl || "";

    let fileContent = `[FILE]${selectedFile.name}|${publicUrl}`;
    if (replyingTo) {
      fileContent = `[REPLY_JSON]${JSON.stringify({
        id: replyingTo.id,
        sender: replyingTo.sender,
        snippet: replyingTo.snippet
      })}\n${fileContent}`;
    }

    const { data: insertedFileMsg, error: msgErr } = await supabase
      .from("messages")
      .insert({
        deal_id: deal.id,
        sender_role: currentParticipant.role,
        sender_name: currentParticipant.name,
        sender_email: userEmail,
        content: fileContent
      })
      .select()
      .single();

    if (!msgErr && insertedFileMsg) {
      setMessages((prev) => (prev.some((m) => m.id === insertedFileMsg.id) ? prev : [...prev, insertedFileMsg]));
    }

    setSelectedFile(null);
    setReplyingTo(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setUploadingFile(false);
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!deal || !newMemberName.trim() || !newMemberEmail.trim() || savingMember) return;

    const cleanMemberEmail = newMemberEmail.trim().toLowerCase();
    const existingList = Array.isArray(deal.participants) ? deal.participants : [];

    if (
      cleanMemberEmail === deal.customer_email?.toLowerCase() ||
      cleanMemberEmail === deal.party_b_email?.toLowerCase() ||
      existingList.some((p) => p.email?.toLowerCase() === cleanMemberEmail)
    ) {
      alert("This email address is already registered in this Deal Room.");
      return;
    }

    setSavingMember(true);
    const updatedParticipants = [
      ...existingList,
      {
        name: newMemberName.trim(),
        email: cleanMemberEmail,
        added_by: currentParticipant?.role || "Party",
        added_at: new Date().toISOString()
      }
    ];

    const { error } = await supabase
      .from("deals")
      .update({ participants: updatedParticipants })
      .eq("id", deal.id);

    if (!error) {
      setDeal((prev) => ({ ...prev, participants: updatedParticipants }));
      await supabase.from("messages").insert({
        deal_id: deal.id,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield",
        sender_email: userEmail,
        content: `👤 ${currentParticipant?.name || "Participant"} (${currentParticipant?.role}) authorized ${newMemberName.trim()} as a Deal Room Member.`
      });
      setNewMemberName("");
      setNewMemberEmail("");
    } else {
      alert("Failed to add member: " + error.message);
    }
    setSavingMember(false);
  };

  const handleRemoveMember = async (emailToRemove) => {
    if (!deal || savingMember) return;
    if (!window.confirm("Remove this member's access from the Deal Room?")) return;

    setSavingMember(true);
    const existingList = Array.isArray(deal.participants) ? deal.participants : [];
    const targetObj = existingList.find((p) => p.email === emailToRemove);
    const updatedParticipants = existingList.filter((p) => p.email !== emailToRemove);

    const { error } = await supabase
      .from("deals")
      .update({ participants: updatedParticipants })
      .eq("id", deal.id);

    if (!error) {
      setDeal((prev) => ({ ...prev, participants: updatedParticipants }));
      await supabase.from("messages").insert({
        deal_id: deal.id,
        sender_role: "System",
        sender_name: "Urjitam Deal Shield",
        sender_email: userEmail,
        content: `🚫 Access for Member ${targetObj?.name || "Participant"} was revoked by ${currentParticipant?.name || "Participant"}.`
      });
    }
    setSavingMember(false);
  };

  const handleRaiseSupportTicket = async (e) => {
    e.preventDefault();
    if (!deal || !ticketDetails.trim() || submittingTicket) return;

    setSubmittingTicket(true);
    const ticketBody = `[SUPPORT TICKET]
Company: ${ticketCompany.trim() || "Not Specified"}
Raised By: ${currentParticipant?.name || "Participant"}
Role: ${currentParticipant?.role || "Member"}
Details: ${ticketDetails.trim()}`;

    const { data: insertedTicket, error } = await supabase
      .from("messages")
      .insert({
        deal_id: deal.id,
        sender_role: currentParticipant?.role || "Member",
        sender_name: currentParticipant?.name || "Participant",
        sender_email: userEmail,
        content: ticketBody
      })
      .select()
      .single();

    if (!error && insertedTicket) {
      setMessages((prev) => (prev.some((m) => m.id === insertedTicket.id) ? prev : [...prev, insertedTicket]));
      setTicketCompany("");
      setTicketDetails("");
      setShowTicketModal(false);
    } else if (error) {
      alert("Failed to submit Support Ticket: " + error.message);
    }
    setSubmittingTicket(false);
  };

  const handleDownloadReadOnlyBackup = () => {
    if (!deal) return;
    const exportedAt = formatDateTime(new Date().toISOString());
    const visibleMessages = messages.filter((m) => !String(m.content || "").startsWith("[TC_ACCEPT]"));

    const rowsHtml = visibleMessages
      .map((m) => {
        const { replyTo, body } = parseMessagePayload(m.content);
        const safeSender = isAdminUser ? `${m.sender_name} (${m.sender_email})` : m.sender_name;
        const cleanBody = isAdminUser ? body : stripEmails(body);
        const replyBlock = replyTo
          ? `<div style="background:#eef4ff;border-left:3px solid #2b83ea;padding:4px 8px;margin-bottom:6px;font-size:11px;color:#334155;">Replying to <strong>${replyTo.sender}</strong>: ${isAdminUser ? replyTo.snippet : stripEmails(replyTo.snippet)}</div>`
          : "";

        return `
          <div style="border:1px solid #cbd8f5;border-radius:10px;padding:10px 14px;margin-bottom:10px;background:#ffffff;">
            <div style="font-size:11px;color:#475569;margin-bottom:4px;">
              <strong style="color:#0b193d;">${safeSender}</strong> • <span>${m.sender_role}</span> • <span>${formatDateTime(m.created_at)}</span>
            </div>
            ${replyBlock}
            <div style="font-size:13px;color:#0f172a;white-space:pre-wrap;line-height:1.5;">${cleanBody}</div>
          </div>`;
      })
      .join("");

    const htmlDoc = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Read-Only Backup — ${deal.title}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f4f6fb; color: #0f172a; margin: 0; padding: 24px; user-select: none; }
  .banner { background: linear-gradient(135deg, #0b193d 0%, #1d4ed8 60%, #2b83ea 100%); color: #ffffff; padding: 20px 24px; border-radius: 14px; margin-bottom: 18px; }
  .badge { display: inline-block; background: rgba(255,255,255,0.18); padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; margin-bottom: 8px; }
</style>
</head>
<body oncontextmenu="return false;">
  <div class="banner">
    <div class="badge">🛡️ URJITAM DEAL SHIELD — LOCKED READ-ONLY TRANSCRIPT</div>
    <h1 style="margin:0 0 6px 0;font-size:20px;">${deal.title}</h1>
    <div style="font-size:12px;opacity:0.92;">
      Deal ID: ${deal.id} • Status: ${String(deal.status || "active").toUpperCase()} • T&amp;C Status: ${termsStatus.label} • Exported: ${exportedAt}
    </div>
  </div>
  ${rowsHtml || "<p>No messages recorded in this Deal Room.</p>"}
</body>
</html>`;

    const blob = new Blob([htmlDoc], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Urjitam-Deal-Shield-${deal.title.replace(/[^a-zA-Z0-9]/g, "_")}-ReadOnly.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyInviteLink = () => {
    if (!deal) return;
    const inviteUrl = `${window.location.origin}/?room=${deal.id}`;
    navigator.clipboard.writeText(inviteUrl);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2500);
  };
  const PAGE_STYLES = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: ${isLight ? "#f4f6fb" : "#071024"};
      color: ${isLight ? "#0f172a" : "#e2e8f0"};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      user-select: none;
      -webkit-user-select: none;
    }
    .ds-input {
      width: 100%;
      background: ${isLight ? "#f8faff" : "#0b1530"};
      border: 1.5px solid ${isLight ? "#cbd8f5" : "#243b73"};
      color: ${isLight ? "#0f172a" : "#f8fafc"};
      padding: 11px 14px;
      border-radius: 10px;
      font-size: 14px;
      outline: none;
    }
    .ds-input:focus { border-color: #2b83ea; }
    .ds-btn {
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
    .ds-btn:hover { background: #2b83ea; border-color: #2b83ea; color: #ffffff; }
    .ds-btn-primary {
      background: linear-gradient(135deg, #1d4ed8 0%, #2b83ea 100%);
      border-color: #2b83ea;
      color: #ffffff;
    }
    .ds-btn-primary:hover { filter: brightness(1.06); }
    .ds-btn-green {
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      border-color: #10b981;
      color: #ffffff;
    }
    .ds-btn-header {
      background: rgba(255, 255, 255, 0.16);
      border: 1px solid rgba(255, 255, 255, 0.28);
      color: #ffffff;
      padding: 7px 12px;
      border-radius: 9px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      text-decoration: none;
      white-space: nowrap;
    }
    .ds-btn-header:hover { background: rgba(255, 255, 255, 0.28); }
    .ds-card {
      background: ${isLight ? "#ffffff" : "#0f1c3d"};
      border: 1px solid ${isLight ? "#cbd8f5" : "#22376e"};
      border-radius: 16px;
      padding: 20px;
      box-shadow: 0 10px 28px rgba(2, 12, 36, 0.14);
    }
    .ds-modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(3, 10, 28, 0.72);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      z-index: 60;
    }
    .ds-bubble-other {
      background: ${isLight ? "#ffffff" : "#112047"};
      border: 1px solid ${isLight ? "#cbd8f5" : "#22376e"};
      color: ${isLight ? "#0f172a" : "#f1f5f9"};
    }
    .ds-bubble-mine {
      background: linear-gradient(135deg, #1d4ed8 0%, #2b83ea 100%);
      border: 1px solid #2b83ea;
      color: #ffffff;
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

  if (!userEmail) {
    return (
      <>
        <style>{PAGE_STYLES}</style>
        <div onContextMenu={(e) => e.preventDefault()} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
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
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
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
                <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="ds-btn-header" style={{ padding: "5px 10px", fontSize: 11.5 }}>
                  {isLight ? "🌙 Dark" : "☀️ Light"}
                </button>
              </div>
              <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>
                {roomId ? "Enter Protected Deal Room" : "Urjitam Deal Shield"}
              </h1>
              <p style={{ fontSize: 12.5, color: "#dbeafe", marginTop: 6, lineHeight: 1.5 }}>
                {roomId
                  ? "Enter your verified personal or business email ID to enter this protected Deal Room directly."
                  : "Sign in with your personal or corporate email ID to access your Deal Rooms or start a new deal."}
              </p>
            </div>

            <div style={{ padding: "22px 26px" }}>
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
        </div>
      </>
    );
  }

  if (!roomId) {
    return (
      <>
        <style>{PAGE_STYLES}</style>
        <div onContextMenu={(e) => e.preventDefault()} style={{ minHeight: "100vh", paddingBottom: 40 }}>
          <div
            style={{
              background: "linear-gradient(135deg, #0b193d 0%, #1d4ed8 60%, #2b83ea 100%)",
              color: "#ffffff",
              padding: "20px 24px",
              boxShadow: "0 8px 24px rgba(11, 25, 61, 0.22)"
            }}
          >
            <div style={{ maxWidth: 980, margin: "0 auto", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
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
                  {isAdminUser && (
                    <span style={{ background: "#f59e0b", color: "#0b193d", fontSize: 10.5, fontWeight: 900, padding: "3px 10px", borderRadius: 999 }}>
                      ADMIN MODE
                    </span>
                  )}
                </div>
                <h1 style={{ fontSize: 22, fontWeight: 800 }}>My Protected Deal Rooms</h1>
                <div style={{ fontSize: 12.5, color: "#dbeafe", marginTop: 3 }}>
                  Signed in as <strong>{userEmail}</strong>
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="ds-btn-header">
                  {isLight ? "🌙 Dark Mode" : "☀️ Light Mode"}
                </button>
                {isAdminUser && (
                  <a href="/admin" className="ds-btn-header" style={{ background: "#f59e0b", color: "#0b193d", borderColor: "#f59e0b" }}>
                    ⚙️ Admin Command Center
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPartyAName(userEmail.split("@")[0]);
                    setShowCreateModal(true);
                  }}
                  className="ds-btn-header"
                  style={{ background: "#ffffff", color: "#0b193d", borderColor: "#ffffff" }}
                >
                  + Create Deal Room
                </button>
                <button type="button" onClick={handleSignOut} className="ds-btn-header" style={{ background: "rgba(239, 68, 68, 0.24)", borderColor: "rgba(252, 165, 165, 0.5)" }}>
                  Sign Out
                </button>
              </div>
            </div>
          </div>

          <div style={{ maxWidth: 980, margin: "24px auto", padding: "0 16px" }}>
            {loadingDeals ? (
              <div className="ds-card" style={{ textAlign: "center", padding: 36 }}>
                Loading your Deal Rooms...
              </div>
            ) : userDeals.length === 0 ? (
              <div className="ds-card" style={{ textAlign: "center", padding: 40 }}>
                <div style={{ fontSize: 38, marginBottom: 10 }}>🛡️</div>
                <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>No Deal Rooms Found Yet</h3>
                <p style={{ fontSize: 13.5, color: isLight ? "#475569" : "#94a3b8", maxWidth: 460, margin: "0 auto 18px" }}>
                  Create your first protected Deal Room or open an invite link shared by Party A / Party B.
                </p>
                <button type="button" onClick={() => setShowCreateModal(true)} className="ds-btn ds-btn-primary">
                  + Start New Deal Room
                </button>
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14 }}>
                {userDeals.map((d) => {
                  const roleInfo = getAuthorizedParticipant(d, userEmail, allAdminEmails);
                  const bothTc = Boolean(d.party_a_tc_accepted && d.party_b_tc_accepted);
                  return (
                    <div key={d.id} className="ds-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 12 }}>
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
                          <span style={{ fontSize: 11, fontWeight: 800, padding: "3px 9px", borderRadius: 999, background: d.status === "active" ? "#dcfce7" : "#fee2e2", color: d.status === "active" ? "#15803d" : "#b91c1c" }}>
                            {String(d.status || "active").toUpperCase()}
                          </span>
                          <span style={{ fontSize: 11, fontWeight: 700, color: "#2b83ea" }}>
                            {roleInfo?.role || "Participant"}
                          </span>
                        </div>
                        <h3 style={{ fontSize: 16.5, fontWeight: 800, marginBottom: 6 }}>{d.title || "Untitled Deal"}</h3>
                        <div style={{ fontSize: 12.5, color: isLight ? "#475569" : "#94a3b8", lineHeight: 1.55 }}>
                          <div><strong>Party A:</strong> {d.customer_name || "Party A"}</div>
                          <div><strong>Party B:</strong> {d.party_b_name || "Party B"}</div>
                          <div><strong>T&amp;C:</strong> {bothTc ? "✅ Accepted by Both" : "⏳ Pending Acceptance"}</div>
                        </div>
                      </div>
                      <button type="button" onClick={() => handleOpenRoom(d.id)} className="ds-btn ds-btn-primary" style={{ width: "100%", justifyContent: "center" }}>
                        Open Deal Room →
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {showCreateModal && (
            <div className="ds-modal-backdrop" onClick={() => setShowCreateModal(false)}>
              <div className="ds-card" onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 460 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                  <h2 style={{ fontSize: 18, fontWeight: 800 }}>Create Protected Deal Room</h2>
                  <button type="button" onClick={() => setShowCreateModal(false)} className="ds-btn">✕</button>
                </div>
                <form onSubmit={handleCreateNewDeal} style={{ display: "flex", flexDirection: "column", gap: 11 }}>
                  <input required value={projectTitle} onChange={(e) => setProjectTitle(e.target.value)} placeholder="Project / Transaction Title" className="ds-input" />
                  <input required value={partyAName} onChange={(e) => setPartyAName(e.target.value)} placeholder="Your Name (Party A)" className="ds-input" />
                  <input required value={partyBName} onChange={(e) => setPartyBName(e.target.value)} placeholder="Counterparty Name (Party B)" className="ds-input" />
                  <input required type="email" value={partyBEmail} onChange={(e) => setPartyBEmail(e.target.value)} placeholder="Counterparty Email (Party B)" className="ds-input" />
                  <input value={promoCodeInput} onChange={(e) => setPromoCodeInput(e.target.value)} placeholder="Promo Code (Optional — e.g. DOWNTOWN)" className="ds-input" />
                  <button disabled={creatingRoom} type="submit" className="ds-btn ds-btn-primary" style={{ justifyContent: "center", padding: 12, marginTop: 4 }}>
                    {creatingRoom ? "Creating Room..." : "Create & Enter Deal Room"}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </>
    );
  }
  if (loadingRoom) {
    return (
      <div style={{ minHeight: "100vh", background: isLight ? "#f4f6fb" : "#071024", color: isLight ? "#0b193d" : "#93c5fd", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
        <div style={{ fontSize: 44, lineHeight: 1 }}>🛡️</div>
        <div style={{ fontSize: 14, fontWeight: 700 }}>Verifying Deal Room Access...</div>
      </div>
    );
  }

  if (accessDeniedMsg || !deal) {
    return (
      <>
        <style>{PAGE_STYLES}</style>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div className="ds-card" style={{ maxWidth: 460, textAlign: "center" }}>
            <div style={{ fontSize: 38, marginBottom: 8 }}>🔒</div>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>Access Restricted</h2>
            <p style={{ fontSize: 13.5, color: isLight ? "#475569" : "#94a3b8", marginBottom: 18, lineHeight: 1.5 }}>
              {accessDeniedMsg || "Unable to load this Deal Room."}
            </p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
              <button type="button" onClick={handleBackToDashboard} className="ds-btn ds-btn-primary">
                ← Back to My Deals
              </button>
              <button type="button" onClick={handleSignOut} className="ds-btn">
                Switch Email
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  const canChat =
    deal.status === "active" &&
    (termsStatus.bothAccepted || currentParticipant?.role === "Admin Mode");

  const canCurrentUserAcceptTc =
    (currentParticipant?.role === "Party A" && !termsStatus.partyAAccepted) ||
    (currentParticipant?.role === "Party B" && !termsStatus.partyBAccepted);

  const visibleMessages = messages.filter(
    (m) => !String(m.content || "").startsWith("[TC_ACCEPT]")
  );

  return (
    <>
      <style>{PAGE_STYLES}</style>
      <div
        onContextMenu={(e) => e.preventDefault()}
        onCopy={(e) => {
          if (!isAdminUser) e.preventDefault();
        }}
        style={{ height: "100vh", display: "flex", flexDirection: "column" }}
      >
        <div
          style={{
            background: "linear-gradient(135deg, #0b193d 0%, #1d4ed8 60%, #2b83ea 100%)",
            color: "#ffffff",
            padding: "12px 18px",
            boxShadow: "0 4px 16px rgba(11, 25, 61, 0.2)"
          }}
        >
          <div style={{ maxWidth: 1060, margin: "0 auto", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <button type="button" onClick={handleBackToDashboard} className="ds-btn-header" style={{ padding: "6px 10px" }}>
                ← Deals
              </button>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <h1 style={{ fontSize: 16.5, fontWeight: 800 }}>🛡️ {deal.title}</h1>
                  <span style={{ fontSize: 10, fontWeight: 800, padding: "2px 8px", borderRadius: 999, background: deal.status === "active" ? "#22c55e" : "#ef4444", color: "#ffffff" }}>
                    {String(deal.status || "active").toUpperCase()}
                  </span>
                  {isAdminUser && (
                    <span style={{ fontSize: 10, fontWeight: 900, padding: "2px 8px", borderRadius: 999, background: "#f59e0b", color: "#0b193d" }}>
                      ADMIN MODE
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 11.5, color: "#dbeafe", marginTop: 2 }}>
                  Viewing as <strong>{currentParticipant?.name}</strong> ({currentParticipant?.role})
                </div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <button type="button" onClick={() => toggleThemeMode(isLight ? "dark" : "light")} className="ds-btn-header">
                {isLight ? "🌙 Dark" : "☀️ Light"}
              </button>

              <div style={{ position: "relative" }}>
                <button type="button" onClick={() => setShowDealActions((v) => !v)} className="ds-btn-header" style={{ background: "#ffffff", color: "#0b193d", borderColor: "#ffffff" }}>
                  ⚙️ Deal Actions ▾
                </button>
                {showDealActions && (
                  <div
                    onMouseLeave={() => setShowDealActions(false)}
                    style={{
                      position: "absolute",
                      right: 0,
                      top: "110%",
                      width: 245,
                      background: isLight ? "#ffffff" : "#0f1c3d",
                      border: `1px solid ${isLight ? "#cbd8f5" : "#22376e"}`,
                      borderRadius: 12,
                      padding: 6,
                      boxShadow: "0 14px 32px rgba(2, 12, 36, 0.25)",
                      zIndex: 50,
                      display: "flex",
                      flexDirection: "column",
                      gap: 4
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setShowDealActions(false);
                        setShowTermsModal(true);
                      }}
                      className="ds-btn"
                      style={{ width: "100%", justifyContent: "flex-start", border: "none", background: "transparent" }}
                    >
                      📜 Terms &amp; Conditions ({termsStatus.bothAccepted ? "Accepted" : "Action Needed"})
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDealActions(false);
                        setShowManageMembers(true);
                      }}
                      className="ds-btn"
                      style={{ width: "100%", justifyContent: "flex-start", border: "none", background: "transparent" }}
                    >
                      👥 Manage Members ({(deal.participants || []).length})
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDealActions(false);
                        setShowTicketModal(true);
                      }}
                      className="ds-btn"
                      style={{ width: "100%", justifyContent: "flex-start", border: "none", background: "transparent" }}
                    >
                      🎫 Raise Support Ticket
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDealActions(false);
                        handleDownloadReadOnlyBackup();
                      }}
                      className="ds-btn"
                      style={{ width: "100%", justifyContent: "flex-start", border: "none", background: "transparent" }}
                    >
                      🔒 Download Read-Only Backup
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDealActions(false);
                        handleCopyInviteLink();
                      }}
                      className="ds-btn"
                      style={{ width: "100%", justifyContent: "flex-start", border: "none", background: "transparent" }}
                    >
                      🔗 {copiedInvite ? "Invite Link Copied!" : "Copy Room Invite Link"}
                    </button>

                    {isAdminUser && (
                      <a
                        href="/admin"
                        className="ds-btn"
                        style={{ width: "100%", justifyContent: "flex-start", border: "none", background: "rgba(245, 158, 11, 0.14)", color: "#d97706" }}
                      >
                        ⚙️ Admin Command Center
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            background: termsStatus.bothAccepted
              ? (isLight ? "#ecfdf5" : "#0b2e24")
              : (isLight ? "#fffbeb" : "#2b210d"),
            borderBottom: `1px solid ${termsStatus.bothAccepted ? "#10b981" : "#f59e0b"}`,
            padding: "8px 18px"
          }}
        >
          <div style={{ maxWidth: 1060, margin: "0 auto", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, fontSize: 12.5 }}>
            <div>
              <strong>Terms &amp; Conditions:</strong>{" "}
              <span style={{ color: termsStatus.bothAccepted ? "#10b981" : "#d97706", fontWeight: 700 }}>
                {termsStatus.label}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowTermsModal(true)}
              className={`ds-btn ${canCurrentUserAcceptTc ? "ds-btn-green" : ""}`}
              style={{ padding: "5px 11px", fontSize: 12 }}
            >
              {canCurrentUserAcceptTc ? "✍️ Review & Accept Terms" : "📜 View Terms & Status"}
            </button>
          </div>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "18px 16px" }}>
          <div style={{ maxWidth: 920, margin: "0 auto", display: "flex", flexDirection: "column", gap: 12 }}>
            {visibleMessages.map((msg) => {
              const { replyTo, body } = parseMessagePayload(msg.content);
              const isSystem = msg.sender_role === "System" || body.startsWith("[TC_NOTIFY]");
              const isTicket = body.startsWith("[SUPPORT TICKET]");
              const isFile = body.startsWith("[FILE]");
              const isMine = msg.sender_email?.trim().toLowerCase() === userEmail;

              if (isSystem) {
                const cleanNotice = body.replace("[TC_NOTIFY]", "").trim();
                return (
                  <div
                    key={msg.id}
                    style={{
                      alignSelf: "center",
                      maxWidth: 680,
                      background: isLight ? "#eef4ff" : "#112047",
                      border: `1px solid ${isLight ? "#bfdbfe" : "#243b73"}`,
                      color: isLight ? "#1e3a8a" : "#bfdbfe",
                      padding: "8px 14px",
                      borderRadius: 999,
                      fontSize: 12,
                      textAlign: "center",
                      lineHeight: 1.45
                    }}
                  >
                    {isAdminUser ? cleanNotice : stripEmails(cleanNotice)} •{" "}
                    <span style={{ opacity: 0.75 }}>{formatDateTime(msg.created_at)}</span>
                  </div>
                );
              }

              if (isTicket) {
                const ticket = parseTicketMessage(body);
                return (
                  <div
                    key={msg.id}
                    style={{
                      alignSelf: "center",
                      width: "100%",
                      maxWidth: 640,
                      background: isLight ? "#fffbeb" : "#262016",
                      border: "1.5px solid #f59e0b",
                      borderRadius: 14,
                      padding: "14px 16px",
                      color: isLight ? "#78350f" : "#fde68a"
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 900, background: "#f59e0b", color: "#0b193d", padding: "2px 9px", borderRadius: 999 }}>
                        🎫 SUPPORT TICKET RAISED
                      </span>
                      <span style={{ fontSize: 11 }}>{formatDateTime(msg.created_at)}</span>
                    </div>
                    <div style={{ fontSize: 12.5, marginBottom: 6 }}>
                      <strong>Company:</strong> {ticket.company} • <strong>By:</strong> {ticket.raisedBy} ({ticket.role})
                    </div>
                    <div style={{ fontSize: 13.5, whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
                      {isAdminUser ? ticket.query : stripEmails(ticket.query)}
                    </div>
                  </div>
                );
              }

              let fileName = "";
              let fileUrl = "";
              if (isFile) {
                const parts = body.slice(6).split("|");
                fileName = parts[0] || "Attachment";
                fileUrl = parts[1] || "";
              }

              const displayBody = isAdminUser ? body : stripEmails(body);
              const snippetText = isFile ? `📎 ${fileName}` : displayBody.slice(0, 90);

              return (
                <div
                  key={msg.id}
                  style={{
                    alignSelf: isMine ? "flex-end" : "flex-start",
                    maxWidth: "78%",
                    minWidth: 220
                  }}
                >
                  <div
                    className={isMine ? "ds-bubble-mine" : "ds-bubble-other"}
                    style={{
                      borderRadius: 14,
                      padding: "10px 14px",
                      boxShadow: "0 4px 12px rgba(2, 12, 36, 0.08)"
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 4, fontSize: 11 }}>
                      <span style={{ fontWeight: 800, opacity: 0.95 }}>
                        {msg.sender_name} ({msg.sender_role})
                        {isAdminUser && msg.sender_email ? ` • ${msg.sender_email}` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setReplyingTo({
                            id: msg.id,
                            sender: msg.sender_name,
                            snippet: snippetText
                          })
                        }
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "inherit",
                          opacity: 0.85,
                          cursor: "pointer",
                          fontSize: 11,
                          fontWeight: 700
                        }}
                      >
                        ↩ Reply
                      </button>
                    </div>

                    {replyTo && (
                      <div
                        style={{
                          background: isMine ? "rgba(255,255,255,0.16)" : (isLight ? "#eef4ff" : "#0b1530"),
                          borderLeft: "3px solid #60a5fa",
                          padding: "5px 9px",
                          borderRadius: 6,
                          marginBottom: 6,
                          fontSize: 11.5,
                          opacity: 0.92
                        }}
                      >
                        <div style={{ fontWeight: 700 }}>{replyTo.sender}</div>
                        <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {isAdminUser ? replyTo.snippet : stripEmails(replyTo.snippet)}
                        </div>
                      </div>
                    )}

                    {isFile ? (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "4px 0" }}>
                        <span style={{ fontSize: 13, fontWeight: 700, wordBreak: "break-all" }}>📎 {fileName}</span>
                        {fileUrl && (
                          <a
                            href={fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              background: isMine ? "#ffffff" : "#2b83ea",
                              color: isMine ? "#0b193d" : "#ffffff",
                              padding: "4px 10px",
                              borderRadius: 7,
                              fontSize: 11.5,
                              fontWeight: 700,
                              textDecoration: "none",
                              whiteSpace: "nowrap"
                            }}
                          >
                            View File
                          </a>
                        )}
                      </div>
                    ) : (
                      <div style={{ fontSize: 13.5, whiteSpace: "pre-wrap", lineHeight: 1.5, wordBreak: "break-word" }}>
                        {displayBody}
                      </div>
                    )}

                    <div style={{ fontSize: 10, opacity: 0.78, textAlign: "right", marginTop: 5 }}>
                      {formatDateTime(msg.created_at)}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>
        </div>

        <div
          style={{
            background: isLight ? "#ffffff" : "#0f1c3d",
            borderTop: `1px solid ${isLight ? "#cbd8f5" : "#22376e"}`,
            padding: "12px 16px"
          }}
        >
          <div style={{ maxWidth: 920, margin: "0 auto" }}>
            {!canChat ? (
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "8px 12px", borderRadius: 10, background: isLight ? "#fef3c7" : "#2b210d", color: isLight ? "#92400e" : "#fde68a", fontSize: 13 }}>
                <span>
                  {deal.status !== "active"
                    ? "🔒 This Deal Room is locked (Read-Only)."
                    : "⏳ Messaging is locked until both Party A and Party B accept the Terms & Conditions."}
                </span>
                {deal.status === "active" && (
                  <button type="button" onClick={() => setShowTermsModal(true)} className="ds-btn ds-btn-green" style={{ padding: "6px 12px" }}>
                    Review &amp; Accept T&amp;C
                  </button>
                )}
              </div>
            ) : (
              <>
                {replyingTo && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: isLight ? "#eef4ff" : "#13234d", padding: "6px 12px", borderRadius: 8, marginBottom: 8, fontSize: 12 }}>
                    <span>
                      Replying to <strong>{replyingTo.sender}</strong>: {replyingTo.snippet}
                    </span>
                    <button type="button" onClick={() => setReplyingTo(null)} style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", fontWeight: 800 }}>
                      ✕
                    </button>
                  </div>
                )}

                {selectedFile && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: isLight ? "#ecfdf5" : "#0b2e24", padding: "6px 12px", borderRadius: 8, marginBottom: 8, fontSize: 12 }}>
                    <span>
                      📎 Ready to upload: <strong>{selectedFile.name}</strong>
                    </span>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button disabled={uploadingFile} type="button" onClick={handleFileUploadAndSend} className="ds-btn ds-btn-green" style={{ padding: "4px 10px", fontSize: 11.5 }}>
                        {uploadingFile ? "Uploading..." : "Send File"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                        className="ds-btn"
                        style={{ padding: "4px 8px", fontSize: 11.5 }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                <form onSubmit={handleSendMessage} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    style={{ display: "none" }}
                  />
                  <button type="button" onClick={() => fileInputRef.current?.click()} className="ds-btn" title="Attach File">
                    📎
                  </button>
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Write a protected message inside this Deal Room..."
                    className="ds-input"
                  />
                  <button disabled={sendingMsg || !newMessage.trim()} type="submit" className="ds-btn ds-btn-primary" style={{ padding: "11px 18px" }}>
                    {sendingMsg ? "Sending..." : "Send →"}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>

{showTermsModal && (
          <div className="ds-modal-backdrop" onClick={() => setShowTermsModal(false)}>
            <div className="ds-card" onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 620, maxHeight: "88vh", display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h2 style={{ fontSize: 18, fontWeight: 800 }}>📜 Official Terms &amp; Conditions</h2>
                <button type="button" onClick={() => setShowTermsModal(false)} className="ds-btn">✕</button>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 12 }}>
                <div style={{ padding: 10, borderRadius: 10, background: isLight ? "#f8faff" : "#0b1530", border: `1px solid ${isLight ? "#cbd8f5" : "#1e3266"}` }}>
                  <strong>Party A ({deal.customer_name || "Party A"}):</strong>{" "}
                  <span style={{ color: termsStatus.partyAAccepted ? "#10b981" : "#f59e0b", fontWeight: 700 }}>
                    {termsStatus.partyAAccepted ? "✅ Accepted" : "⏳ Pending"}
                  </span>
                </div>
                <div style={{ padding: 10, borderRadius: 10, background: isLight ? "#f8faff" : "#0b1530", border: `1px solid ${isLight ? "#cbd8f5" : "#1e3266"}` }}>
                  <strong>Party B ({deal.party_b_name || "Party B"}):</strong>{" "}
                  <span style={{ color: termsStatus.partyBAccepted ? "#10b981" : "#f59e0b", fontWeight: 700 }}>
                    {termsStatus.partyBAccepted ? "✅ Accepted" : "⏳ Pending"}
                  </span>
                </div>
              </div>

              <div
                style={{
                  flex: 1,
                  overflowY: "auto",
                  padding: 14,
                  borderRadius: 10,
                  background: isLight ? "#f8faff" : "#0b1530",
                  border: `1px solid ${isLight ? "#cbd8f5" : "#1e3266"}`,
                  fontSize: 12.5,
                  whiteSpace: "pre-wrap",
                  lineHeight: 1.6
                }}
              >
                {TERMS_AND_CONDITIONS_TEXT}
              </div>

              {canCurrentUserAcceptTc ? (
                <button disabled={acceptingTerms} type="button" onClick={handleAcceptTerms} className="ds-btn ds-btn-green" style={{ justifyContent: "center", padding: 12, fontSize: 14 }}>
                  {acceptingTerms ? "Recording Acceptance..." : `✓ I Agree & Accept Terms as ${currentParticipant?.role}`}
                </button>
              ) : (
                <div style={{ fontSize: 12, color: isLight ? "#475569" : "#94a3b8", textAlign: "center" }}>
                  {termsStatus.bothAccepted
                    ? "✅ Both Party A and Party B have accepted these Terms & Conditions."
                    : currentParticipant?.isMainParty
                    ? "✅ You have already accepted. Waiting for the other Main Party to accept."
                    : "Only Main Parties (Party A & Party B) can sign Terms & Conditions."}
                </div>
              )}
            </div>
          </div>
        )}

        {showManageMembers && (
          <div className="ds-modal-backdrop" onClick={() => setShowManageMembers(false)}>
            <div className="ds-card" onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 520, maxHeight: "88vh", overflowY: "auto" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <h2 style={{ fontSize: 18, fontWeight: 800 }}>👥 Deal Room Participants</h2>
                <button type="button" onClick={() => setShowManageMembers(false)} className="ds-btn">✕</button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14, fontSize: 13 }}>
                <div style={{ padding: 10, borderRadius: 10, background: isLight ? "#f8faff" : "#0b1530", border: `1px solid ${isLight ? "#cbd8f5" : "#1e3266"}` }}>
                  <strong>Party A:</strong> {deal.customer_name || "Party A"}
                  {isAdminUser && deal.customer_email ? ` (${deal.customer_email})` : ""}
                </div>
                <div style={{ padding: 10, borderRadius: 10, background: isLight ? "#f8faff" : "#0b1530", border: `1px solid ${isLight ? "#cbd8f5" : "#1e3266"}` }}>
                  <strong>Party B:</strong> {deal.party_b_name || "Party B"}
                  {isAdminUser && deal.party_b_email ? ` (${deal.party_b_email})` : ""}
                </div>

                {(deal.participants || []).map((m, idx) => (
                  <div
                    key={m.email || idx}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: 10,
                      borderRadius: 10,
                      background: isLight ? "#f8faff" : "#0b1530",
                      border: `1px solid ${isLight ? "#cbd8f5" : "#1e3266"}`
                    }}
                  >
                    <div>
                      <strong>Member:</strong> {m.name}
                      {isAdminUser && m.email ? ` (${m.email})` : ""}
                    </div>
                    {(currentParticipant?.isMainParty || isAdminUser) && (
                      <button
                        disabled={savingMember}
                        type="button"
                        onClick={() => handleRemoveMember(m.email)}
                        className="ds-btn"
                        style={{ padding: "4px 9px", fontSize: 11, color: "#ef4444" }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {(currentParticipant?.isMainParty || isAdminUser) && (
                <form onSubmit={handleAddMember} style={{ display: "flex", flexDirection: "column", gap: 9, borderTop: `1px solid ${isLight ? "#cbd8f5" : "#22376e"}`, paddingTop: 12 }}>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>Authorize Additional Member</div>
                  <input required value={newMemberName} onChange={(e) => setNewMemberName(e.target.value)} placeholder="Member Full Name" className="ds-input" />
                  <input required type="email" value={newMemberEmail} onChange={(e) => setNewMemberEmail(e.target.value)} placeholder="Member Email Address" className="ds-input" />
                  <button disabled={savingMember} type="submit" className="ds-btn ds-btn-primary" style={{ justifyContent: "center" }}>
                    {savingMember ? "Adding Member..." : "+ Authorize Member"}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {showTicketModal && (
          <div className="ds-modal-backdrop" onClick={() => setShowTicketModal(false)}>
            <div className="ds-card" onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 480 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <h2 style={{ fontSize: 18, fontWeight: 800 }}>🎫 Raise Support Ticket</h2>
                <button type="button" onClick={() => setShowTicketModal(false)} className="ds-btn">✕</button>
              </div>
              <form onSubmit={handleRaiseSupportTicket} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <input
                  value={ticketCompany}
                  onChange={(e) => setTicketCompany(e.target.value)}
                  placeholder="Your Company / Organization Name"
                  className="ds-input"
                />
                <textarea
                  required
                  rows={4}
                  value={ticketDetails}
                  onChange={(e) => setTicketDetails(e.target.value)}
                  placeholder="Describe your issue, delay, or request for Urjitam Deal Shield Support..."
                  className="ds-input"
                  style={{ resize: "vertical" }}
                />
                <button disabled={submittingTicket} type="submit" className="ds-btn ds-btn-primary" style={{ justifyContent: "center", padding: 11 }}>
                  {submittingTicket ? "Submitting Ticket..." : "Submit Support Ticket"}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
