// ================= BLOCK 1: IMPORTS & HELPERS =================
"use client";
import { useEffect, useState, useRef } from "react";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://" + "ffqihfqovtvkhplihurh" + ".supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmcWloZnFvdnR2a2hwbGlodXJoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MjQ0NzcsImV4cCI6MjExMjIwMDQ3N30.O6As4Z60FWyH3MJPVxMY12jLs47CmoVqsYbuARsMK_o";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const DEFAULT_OBSERVERS = ["info@urjitamgroup.com", "tohexaoctane@gmail.com"];
const BUCKET_NAME = "Deal Files";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function cleanName(raw, fallback) {
  if (!raw) return fallback;
  const part = String(raw).split("(")[0].trim();
  return !part || part.toLowerCase().startsWith("undefined") ? fallback : part;
}

function maskEmail(email) {
  if (!email || !email.includes("@")) return "registered email";
  const parts = email.split("@");
  return parts[0].slice(0, 2) + "***@" + parts[1];
}

function formatTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  let hrs = d.getHours();
  const mins = d.getMinutes();
  const ampm = hrs >= 12 ? "PM" : "AM";
  hrs = hrs % 12;
  if (hrs === 0) hrs = 12;
  const minStr = mins < 10 ? "0" + mins : String(mins);
  return hrs + ":" + minStr + " " + ampm;
}

function formatDateLabel(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const now = new Date();
  const todayStr = now.toDateString();
  const yest = new Date(now.getTime() - 86400000).toDateString();
  if (d.toDateString() === todayStr) return "Today";
  if (d.toDateString() === yest) return "Yesterday";
  const day = d.getDate() < 10 ? "0" + d.getDate() : String(d.getDate());
  return day + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
}

function formatFullDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  const day = d.getDate() < 10 ? "0" + d.getDate() : String(d.getDate());
  const datePart = day + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
  return datePart + ", " + formatTime(iso);
}

function renderMessageContent(content, isMine) {
  if (!content) return null;
  const tokenRegex = /(https?:\/\/[^\s]+|www\.[^\s]+|@[a-zA-Z0-9._-]+)/g;
  const parts = String(content).split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;
    if (/^(https?:\/\/|www\.)/i.test(part)) {
      const href = /^https?:\/\//i.test(part) ? part : "https://" + part;
      return (
        <a
          key={idx}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            color: isMine ? "#e0f2fe" : "#38bdf8",
            textDecoration: "underline",
            fontWeight: 600,
            wordBreak: "break-all"
          }}
        >
          {part}
        </a>
      );
    }
    if (part.startsWith("@") && part.length > 1) {
      return (
        <span
          key={idx}
          style={{
            background: isMine ? "rgba(255,255,255,0.22)" : "rgba(56,189,248,0.2)",
            color: isMine ? "#ffffff" : "#7dd3fc",
            fontWeight: 700,
            padding: "1px 5px",
            borderRadius: "6px"
          }}
        >
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

// ================= BLOCK 2: CSS STYLES =================
const CHAT_STYLES = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #060e21; color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }

  .ds-center-screen { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; background: radial-gradient(circle at 50% 0%, #173b7a 0%, #07122b 60%, #040917 100%); }
  .ds-visitor-card { width: 100%; max-width: 440px; background: #ffffff; color: #0f172a; border-radius: 20px; overflow: hidden; box-shadow: 0 28px 70px rgba(2, 8, 23, 0.75); border: 1px solid rgba(147, 197, 253, 0.35); }
  .ds-visitor-banner { background: linear-gradient(135deg, #0b2254 0%, #1d4ed8 65%, #0284c7 100%); padding: 24px 28px; color: #ffffff; }
  .ds-visitor-body { padding: 24px 28px 28px; background: #ffffff; }
  .ds-visitor-badge { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #e0f2fe; background: rgba(255, 255, 255, 0.16); border: 1px solid rgba(255, 255, 255, 0.32); padding: 5px 12px; border-radius: 999px; }
  .ds-visitor-input { width: 100%; background: #f8fafc; border: 1.5px solid #cbd5e1; color: #0f172a; padding: 12px 14px; border-radius: 12px; font-size: 14px; outline: none; transition: border-color 0.2s, box-shadow 0.2s; }
  .ds-visitor-input:focus { border-color: #2563eb; background: #ffffff; box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.16); }
  .ds-card { width: 100%; max-width: 420px; background: #0b1730; border: 1px solid #1e3a6e; border-radius: 20px; padding: 28px; box-shadow: 0 24px 60px rgba(2, 8, 23, 0.75); }
  .ds-btn-primary { width: 100%; background: linear-gradient(135deg, #2563eb, #1d4ed8); color: #ffffff; border: none; padding: 13px 16px; border-radius: 12px; font-size: 14px; font-weight: 600; cursor: pointer; transition: opacity 0.2s; box-shadow: 0 8px 20px rgba(37, 99, 235, 0.32); }
  .ds-btn-primary:hover { opacity: 0.94; }
  .ds-btn-primary:disabled { opacity: 0.55; cursor: not-allowed; box-shadow: none; }

  .ds-input { width: 100%; background: #071126; border: 1px solid #234275; color: #f8fafc; padding: 12px 14px; border-radius: 12px; font-size: 14px; outline: none; transition: border-color 0.2s, box-shadow 0.2s; }
  .ds-input:focus { border-color: #38bdf8; box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.18); }
  .ds-shell { height: 100vh; max-width: 920px; margin: 0 auto; display: flex; flex-direction: column; background: #0a162e; border-left: 1px solid #1d3663; border-right: 1px solid #1d3663; box-shadow: 0 0 70px rgba(2, 8, 23, 0.85); }
  .ds-header { background: linear-gradient(135deg, #0b1f47 0%, #102a5c 100%); border-bottom: 1px solid #234275; padding: 14px 18px; display: flex; align-items: center; justify-content: space-between; gap: 12px; z-index: 20; }
  .ds-avatar { width: 40px; height: 40px; border-radius: 12px; background: linear-gradient(135deg, #2563eb, #0ea5e9); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 16px; color: #ffffff; flex-shrink: 0; box-shadow: 0 4px 14px rgba(14, 165, 233, 0.38); }
  .ds-chip-btn { background: #132852; border: 1px solid #284b85; color: #e0f2fe; padding: 7px 12px; border-radius: 10px; font-size: 12px; font-weight: 500; cursor: pointer; transition: background 0.15s, border-color 0.15s; }
  .ds-chip-btn:hover { background: #1b3870; border-color: #38bdf8; }
  .ds-chip-green { background: rgba(37, 99, 235, 0.28); border: 1px solid rgba(96, 165, 250, 0.55); color: #bae6fd; }
  .ds-chip-amber { background: rgba(245, 158, 11, 0.16); border: 1px solid rgba(245, 158, 11, 0.45); color: #fde68a; }
  .ds-drawer { background: #081226; border-bottom: 1px solid #1d3663; padding: 14px 18px; }
  .ds-feed { flex: 1; overflow-y: auto; padding: 20px 18px; display: flex; flex-direction: column; gap: 10px; background-color: #071126; background-image: radial-gradient(#162e59 1px, transparent 1px); background-size: 20px 20px; }
  .ds-date-pill { align-self: center; background: #0e2042; border: 1px solid #234275; color: #7dd3fc; font-size: 11px; font-weight: 600; padding: 4px 12px; border-radius: 999px; margin: 8px 0 2px; }
  .ds-msg-row { display: flex; flex-direction: column; max-width: 75%; padding: 4px; border-radius: 18px; transition: background 0.35s ease, box-shadow 0.35s ease; }
  .ds-msg-row.mine { align-self: flex-end; align-items: flex-end; }
  .ds-msg-row.theirs { align-self: flex-start; align-items: flex-start; }
  .ds-msg-row.ds-highlight { background: rgba(56, 189, 248, 0.24); box-shadow: 0 0 0 2px #38bdf8; }
  .ds-msg-meta { display: flex; align-items: center; gap: 8px; font-size: 11px; color: #93c5fd; margin-bottom: 4px; padding: 0 4px; }
  .ds-bubble { padding: 10px 14px; border-radius: 16px; font-size: 14px; line-height: 1.45; position: relative; word-break: break-word; box-shadow: 0 4px 14px rgba(2, 8, 23, 0.38); }
  .ds-bubble.mine { background: linear-gradient(135deg, #2563eb, #1e40af); color: #ffffff; border-bottom-right-radius: 4px; }
  .ds-bubble.theirs { background: #13264a; border: 1px solid #26467d; color: #f8fafc; border-bottom-left-radius: 4px; }
  .ds-time { display: block; font-size: 10px; opacity: 0.78; text-align: right; margin-top: 4px; letter-spacing: 0.02em; }
  .ds-quote { background: rgba(6, 14, 33, 0.45); border-left: 3px solid #38bdf8; padding: 6px 10px; border-radius: 6px; margin-bottom: 6px; font-size: 12px; cursor: pointer; transition: background 0.15s; }
  .ds-quote:hover { background: rgba(6, 14, 33, 0.7); }
  .ds-system { align-self: center; background: rgba(19, 40, 82, 0.92); border: 1px solid #284b85; color: #bae6fd; font-size: 11px; padding: 6px 14px; border-radius: 999px; margin: 4px 0; text-align: center; }
  .ds-footer { background: #0b1833; border-top: 1px solid #1d3663; padding: 12px 16px; position: relative; }
  .ds-mention-box { position: absolute; left: 16px; right: 16px; bottom: 68px; background: #0b1f47; border: 1px solid #38bdf8; border-radius: 12px; padding: 6px; box-shadow: 0 12px 30px rgba(2, 8, 23, 0.85); z-index: 50; max-height: 190px; overflow-y: auto; }
  .ds-mention-item { width: 100%; display: flex; align-items: center; justify-content: space-between; background: transparent; border: none; color: #f1f5f9; padding: 8px 12px; border-radius: 8px; font-size: 13px; cursor: pointer; text-align: left; }
  .ds-mention-item:hover { background: #1d4ed8; }
  .ds-composer { display: flex; align-items: center; gap: 8px; }
  .ds-icon-btn { width: 42px; height: 42px; border-radius: 12px; background: #132852; border: 1px solid #284b85; color: #7dd3fc; font-size: 18px; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; transition: background 0.15s; }
  .ds-icon-btn:hover { background: #1b3870; }
  .ds-send-btn { height: 42px; padding: 0 18px; border-radius: 12px; background: linear-gradient(135deg, #2563eb, #1d4ed8); border: none; color: #ffffff; font-weight: 600; font-size: 14px; cursor: pointer; flex-shrink: 0; box-shadow: 0 4px 14px rgba(37, 99, 235, 0.4); }
  .ds-send-btn:disabled { opacity: 0.45; cursor: not-allowed; box-shadow: none; }
  .ds-menu { position: absolute; right: 0; top: 44px; width: 245px; background: #0b1833; border: 1px solid #284b85; border-radius: 12px; padding: 6px; box-shadow: 0 14px 34px rgba(2, 8, 23, 0.75); z-index: 40; }
  .ds-menu-item { width: 100%; text-align: left; background: transparent; border: none; color: #e2e8f0; padding: 9px 12px; border-radius: 8px; font-size: 12px; cursor: pointer; display: block; }
  .ds-menu-item:hover { background: #132852; }
  .ds-member-pill { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; background: #132852; border: 1px solid #284b85; padding: 5px 10px; border-radius: 999px; color: #e0f2fe; }
  .ds-make-admin-btn { background: rgba(245, 158, 11, 0.18); border: 1px solid rgba(245, 158, 11, 0.45); color: #fcd34d; border-radius: 999px; padding: 2px 8px; font-size: 10px; font-weight: 600; cursor: pointer; }
  .ds-make-admin-btn:hover { background: #d97706; color: #fff; }
  .ds-remove-btn { background: rgba(239, 68, 68, 0.18); border: 1px solid rgba(239, 68, 68, 0.4); color: #fca5a5; border-radius: 999px; width: 18px; height: 18px; font-size: 10px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
  .ds-remove-btn:hover { background: #ef4444; color: #fff; }
`;

// ================= BLOCK 3: STATE, COOLDOWN TIMER & REALTIME =================
export default function ChatRoom() {
  const [deal, setDeal] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [roomId, setRoomId] = useState("");
  const [role, setRole] = useState("Guest");
  const [userEmail, setUserEmail] = useState("");
  const [loginEmailInput, setLoginEmailInput] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [linkSent, setLinkSent] = useState(false);
  const [sendingLink, setSendingLink] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [isObserverTeam, setIsObserverTeam] = useState(false);

  const [copied, setCopied] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [showAdminConsole, setShowAdminConsole] = useState(false);
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [teamAdminList, setTeamAdminList] = useState([]);
  const [newTeamAdminEmail, setNewTeamAdminEmail] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);
  const [showMediaGallery, setShowMediaGallery] = useState(false);
  const [signedUrls, setSignedUrls] = useState({});
  const [uploading, setUploading] = useState(false);

  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);
  const messageRefs = useRef({});

  useEffect(() => {
    const savedUntil = Number(localStorage.getItem("deal_shield_otp_cooldown_until") || 0);
    const remaining = Math.ceil((savedUntil - Date.now()) / 1000);
    if (remaining > 0) setCooldownSeconds(remaining);

    const timer = setInterval(() => {
      const until = Number(localStorage.getItem("deal_shield_otp_cooldown_until") || 0);
      const left = Math.ceil((until - Date.now()) / 1000);
      setCooldownSeconds(left > 0 ? left : 0);
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get("room");
    const savedRoom = localStorage.getItem("deal_shield_pending_room");
    const id = urlRoom || savedRoom || "";

    const r = params.get("role") || localStorage.getItem("deal_shield_pending_role") || "Guest";
    const paidRedirect = params.get("razorpay_payment_link_status") === "paid";

    if (id) {
      localStorage.setItem("deal_shield_pending_room", id);
      localStorage.setItem("deal_shield_pending_role", r);
    }

    setRoomId(id);
    setRole(r);

    const code = params.get("code");
    if (code) {
      supabase.auth.exchangeCodeForSession(code).finally(() => {
        const cleanUrl = `${window.location.origin}${window.location.pathname}${id ? `?room=${id}&role=${r}` : ""}`;
        window.history.replaceState({}, "", cleanUrl);
      });
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUserEmail(session?.user?.email?.toLowerCase().trim() || "");
      setAuthLoading(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_e, session) => {
      setUserEmail(session?.user?.email?.toLowerCase().trim() || "");
      setAuthLoading(false);
    });

    if (!id) {
      setAuthLoading(false);
      return () => authListener?.subscription?.unsubscribe();
    }

    supabase.from("deals").select("*").eq("id", id).single().then(async ({ data, error }) => {
      if (error || !data) {
        setErrorMsg(error ? error.message : "Room not found.");
      } else {
        let loaded = data;
        if (paidRedirect && data.status === "pending_payment") {
          const { data: updated } = await supabase.from("deals").update({ status: "active" }).eq("id", id).select().single();
          if (updated) loaded = updated;
        }
        setDeal(loaded);
      }
    });

    supabase.from("messages").select("*").eq("deal_id", id).order("created_at", { ascending: true })
      .then(({ data }) => setMessages(data || []));

    const channel = supabase.channel(`room-${id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `deal_id=eq.${id}` },
        (payload) => setMessages((prev) => prev.concat(payload.new)))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "deals", filter: `id=eq.${id}` },
        (payload) => setDeal(payload.new))
      .subscribe();

    return () => {
      authListener?.subscription?.unsubscribe();
      supabase.removeChannel(channel);
    };
  }, []);
// ================= BLOCK 4: ADMIN VERIFICATION & PERMISSION RULES =================
  const loadObserverTeam = async () => {
    const { data } = await supabase.from("observer_team").select("email");
    if (data) {
      setTeamAdminList(data.map((row) => String(row.email).toLowerCase().trim()));
    }
  };

  useEffect(() => {
    if (!userEmail) {
      setIsObserverTeam(false);
      return;
    }
    if (DEFAULT_OBSERVERS.includes(userEmail)) {
      setIsObserverTeam(true);
      loadObserverTeam();
      return;
    }
    supabase.from("observer_team").select("email").eq("email", userEmail).maybeSingle()
      .then(({ data }) => {
        const isTeam = Boolean(data);
        setIsObserverTeam(isTeam);
        if (isTeam) loadObserverTeam();
      });
  }, [userEmail]);

  useEffect(() => {
    if (!userEmail || !messages.length) return;
    messages.forEach(async (m) => {
      if (m.file_url && !signedUrls[m.id]) {
        const { data } = await supabase.storage.from(BUCKET_NAME).createSignedUrl(m.file_url, 3600);
        if (data?.signedUrl) {
          setSignedUrls((prev) => ({ ...prev, [m.id]: data.signedUrl }));
        }
      }
    });
  }, [messages, userEmail]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const partyAEmail = String(deal?.customer_email || "").toLowerCase().trim();
  const partyBEmail = String(deal?.party_b_email || "").toLowerCase().trim();
  const isOwner = DEFAULT_OBSERVERS.includes(userEmail);
  const isTeamAdmin = Boolean(userEmail) && (isOwner || isObserverTeam);
  const isPrimaryParty = Boolean(userEmail) && (userEmail === partyAEmail || userEmail === partyBEmail);
  const canInviteMembers = isTeamAdmin || isPrimaryParty;

  const allTeamAdmins = Array.from(new Set(DEFAULT_OBSERVERS.concat(teamAdminList)));

  const inviterMap = deal?.member_inviters && typeof deal.member_inviters === "object"
    ? deal.member_inviters
    : {};

  const getInviterGroup = (email) => {
    const clean = String(email || "").toLowerCase().trim();
    if (clean === partyAEmail) return "Party A";
    if (clean === partyBEmail) return "Party B";
    if (allTeamAdmins.includes(clean)) return "Admin";
    return null;
  };

  const canRemoveTarget = (targetEmail) => {
    const cleanTarget = String(targetEmail || "").toLowerCase().trim();
    if (!cleanTarget || cleanTarget === userEmail) return false;
    if (isTeamAdmin) return !DEFAULT_OBSERVERS.includes(cleanTarget);
    if (cleanTarget === partyAEmail || cleanTarget === partyBEmail) return false;

    const addedBy = inviterMap[cleanTarget];
    if (!addedBy) return false;
    if (userEmail === partyAEmail && addedBy === "Party A") return true;
    if (userEmail === partyBEmail && addedBy === "Party B") return true;
    return false;
  };
// ================= BLOCK 5: LOGIN OTP (WITH COOLDOWN) & MEMBER MANAGEMENT =================
  const sendDeviceAccessLink = async (e) => {
    e.preventDefault();
    if (cooldownSeconds > 0) return;

    const target = loginEmailInput.trim().toLowerCase();
    if (!target) return;

    const allowed = (deal?.allowed_emails || []).map((x) => String(x).toLowerCase().trim());
    const isAllowed = allowed.includes(target) || DEFAULT_OBSERVERS.includes(target);
    if (!isAllowed) {
      const { data: obs } = await supabase.from("observer_team").select("email").eq("email", target).maybeSingle();
      if (!obs) {
        alert("Access Denied: This email ID is not registered in this Deal Shield room.");
        return;
      }
    }

    if (roomId) {
      localStorage.setItem("deal_shield_pending_room", roomId);
      localStorage.setItem("deal_shield_pending_role", role);
    }

    setSendingLink(true);
    const redirectUrl = `${window.location.origin}${window.location.pathname}${roomId ? `?room=${roomId}&role=${role}` : ""}`;
    const { error } = await supabase.auth.signInWithOtp({
      email: target,
      options: { emailRedirectTo: redirectUrl }
    });
    setSendingLink(false);

    if (error) {
      alert(error.message);
    } else {
      localStorage.setItem("deal_shield_otp_cooldown_until", String(Date.now() + 60000));
      setCooldownSeconds(60);
      setLinkSent(true);
    }
  };

  const switchAccount = async () => {
    await supabase.auth.signOut();
    setUserEmail("");
    setLinkSent(false);
  };

  const grantMemberAccess = async (e) => {
    e.preventDefault();
    if (!canInviteMembers) {
      alert("Only Party A, Party B, or Urjitam Admins can invite participants.");
      return;
    }
    const emailToAdd = newMemberEmail.trim().toLowerCase();
    if (!emailToAdd || !emailToAdd.includes("@")) return;

    const currentList = (deal?.allowed_emails || []).map((x) => String(x).toLowerCase().trim());
    if (currentList.includes(emailToAdd)) {
      alert("This email already has access.");
      return;
    }

    const addedByGroup = isTeamAdmin ? "Admin" : getInviterGroup(userEmail);
    const updatedList = currentList.concat(emailToAdd);
    const updatedInviters = { ...inviterMap, [emailToAdd]: addedByGroup };

    const { error } = await supabase
      .from("deals")
      .update({ allowed_emails: updatedList, member_inviters: updatedInviters })
      .eq("id", roomId);

    if (error) {
      alert("Failed to add participant: " + error.message);
      return;
    }

    setNewMemberEmail("");
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: "System",
      sender_name: "Urjitam Security",
      sender_email: userEmail,
      content: `Access granted to ${emailToAdd} by ${getSenderLabel()} (${addedByGroup})`
    });
  };

  const removeMemberAccess = async (emailToRemove) => {
    const target = String(emailToRemove).toLowerCase().trim();
    if (!canRemoveTarget(target)) {
      alert("Permission Denied: You can only remove participants that you added.");
      return;
    }
    if (!window.confirm(`Remove ${target} from this Deal Shield room?`)) return;

    const currentList = (deal?.allowed_emails || []).map((x) => String(x).toLowerCase().trim());
    const updatedList = currentList.filter((em) => em !== target);
    const updatedInviters = { ...inviterMap };
    delete updatedInviters[target];

    const { error } = await supabase
      .from("deals")
      .update({ allowed_emails: updatedList, member_inviters: updatedInviters })
      .eq("id", roomId);

    if (error) {
      alert("Could not remove participant: " + error.message);
      return;
    }

    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: "System",
      sender_name: "Urjitam Security",
      sender_email: userEmail,
      content: `Access revoked for ${target} by ${getSenderLabel()}`
    });
  };

  const promoteToTeamAdmin = async (emailToGrant) => {
    if (!isTeamAdmin) return;
    const clean = String(emailToGrant || "").trim().toLowerCase();
    if (!clean || !clean.includes("@")) return;
    if (allTeamAdmins.includes(clean)) {
      alert(`${clean} is already an Admin.`);
      return;
    }
    if (!window.confirm(`Make ${clean} an Admin so they can add/remove people, close deals, and manage the Admin Console on your behalf?`)) {
      return;
    }

    const { error } = await supabase.from("observer_team").upsert({ email: clean });
    if (error) {
      alert("Failed to grant admin access: " + error.message);
      return;
    }

    const currentList = (deal?.allowed_emails || []).map((x) => String(x).toLowerCase().trim());
    if (!currentList.includes(clean)) {
      await supabase.from("deals").update({ allowed_emails: currentList.concat(clean) }).eq("id", roomId);
    }

    setNewTeamAdminEmail("");
    await loadObserverTeam();
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: "System",
      sender_name: "Urjitam Admin Console",
      sender_email: userEmail,
      content: `${clean} was promoted to Admin by ${userEmail}`
    });
  };
// ================= BLOCK 6: ADMIN CONTROLS, BACKUP & CHAT HANDLERS =================
  const addTeamAdmin = async (e) => {
    e.preventDefault();
    await promoteToTeamAdmin(newTeamAdminEmail);
  };

  const removeTeamAdmin = async (targetAdminEmail) => {
    if (!isTeamAdmin) return;
    const clean = String(targetAdminEmail).toLowerCase().trim();
    if (DEFAULT_OBSERVERS.includes(clean)) {
      alert("Primary owner accounts cannot be removed.");
      return;
    }
    if (!window.confirm(`Revoke Admin access for ${clean}?`)) return;
    await supabase.from("observer_team").delete().eq("email", clean);
    await loadObserverTeam();
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: "System",
      sender_name: "Urjitam Admin Console",
      sender_email: userEmail,
      content: `Admin access revoked for ${clean} by ${userEmail}`
    });
  };

  const updateDealStatusAdmin = async (newStatus) => {
    if (!isTeamAdmin) return;
    const label = newStatus === "closed" ? "CLOSE this deal" : `change status to "${newStatus}"`;
    if (!window.confirm(`Admin Action: Are you sure you want to ${label}?`)) return;

    const { error } = await supabase.from("deals").update({ status: newStatus }).eq("id", roomId);
    if (error) {
      alert("Status update failed: " + error.message);
      return;
    }

    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: "System",
      sender_name: "Urjitam Admin Console",
      sender_email: userEmail,
      content: `Deal status changed to "${newStatus.toUpperCase()}" by Admin (${userEmail})`
    });
  };

  const downloadChatBackup = () => {
    const title = deal?.title || `Deal-Room-${roomId.slice(0, 8)}`;
    const exportedAt = new Date().toLocaleString();
    const headerLines = [
      "==========================================================",
      "DEAL SHIELD VERIFIED CHAT BACKUP",
      `Room Title : ${title}`,
      `Room ID    : ${roomId}`,
      `Status     : ${deal?.status || "unknown"}`,
      `Parties    : ${partyAName} (${partyAEmail || "N/A"}) & ${partyBName} (${partyBEmail || "N/A"})`,
      `Exported By: ${userEmail}`,
      `Exported At: ${exportedAt}`,
      "==========================================================",
      ""
    ];

    const bodyLines = messages.map((m) => {
      const ts = formatFullDate(m.created_at);
      const replyNote = m.reply_preview
        ? `\n    ↳ Replying to ${m.reply_sender}: "${m.reply_preview}"`
        : "";
      const fileNote = m.file_name ? `\n    📎 Attachment: ${m.file_name}` : "";
      const textBody = m.content ? `\n    ${m.content}` : "";
      return `[${ts}] ${m.sender_name} (${m.sender_role}) <${m.sender_email || "system"}>:${replyNote}${fileNote}${textBody}\n`;
    });

    const fullText = headerLines.concat(bodyLines).join("\n");
    const blob = new Blob([fullText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeTitle = title.replace(/[^a-zA-Z0-9_-]/g, "_");
    link.href = url;
    link.download = `${safeTitle}_Backup_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const jumpToMessage = (targetId) => {
    if (!targetId) return;
    const el = messageRefs.current[targetId];
    if (!el) {
      alert("Original message is not available in the current view.");
      return;
    }
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedMsgId(targetId);
    setTimeout(() => {
      setHighlightedMsgId((prev) => (prev === targetId ? null : prev));
    }, 2400);
  };

  const partyAName = cleanName(deal?.customer_name, "Party A");
  const partyBName = cleanName(deal?.party_b_name, "Party B");

  const getSenderLabel = () => {
    if (isTeamAdmin) return "Urjitam Admin";
    if (userEmail === partyAEmail) return partyAName;
    if (userEmail === partyBEmail) return partyBName;
    return userEmail.split("@")[0];
  };

  const getSenderRole = () => {
    if (isTeamAdmin) return "Admin";
    if (userEmail === partyAEmail) return "Party A";
    if (userEmail === partyBEmail) return "Party B";
    return inviterMap[userEmail] ? `${inviterMap[userEmail]} Guest` : "Member";
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!text.trim() || deal?.status !== "active") return;
    const msg = text;
    const quote = replyTo;
    setText("");
    setReplyTo(null);
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: getSenderRole(),
      sender_name: getSenderLabel(),
      sender_email: userEmail,
      content: msg,
      reply_to_id: quote ? quote.id : null,
      reply_sender: quote ? quote.sender_name : null,
      reply_preview: quote ? (quote.content || quote.file_name || "Media") : null
    });
    await supabase.from("deals").update({ last_active_at: new Date().toISOString() }).eq("id", roomId);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || deal?.status !== "active") return;
    setUploading(true);
    const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const filePath = `${roomId}/${safeName}`;

    const { error: uploadErr } = await supabase.storage.from(BUCKET_NAME).upload(filePath, file);
    if (uploadErr) {
      alert("Upload failed: " + uploadErr.message);
      setUploading(false);
      return;
    }

    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: getSenderRole(),
      sender_name: getSenderLabel(),
      sender_email: userEmail,
      content: "",
      file_url: filePath,
      file_name: file.name,
      file_type: file.type
    });
    await supabase.from("deals").update({ last_active_at: new Date().toISOString() }).eq("id", roomId);
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const copyRoomLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
 // ================= BLOCK 7: SECURITY GATES & LOGIN SCREEN =================
  const allowedEmails = (deal?.allowed_emails || []).map((x) => String(x).toLowerCase().trim());
  const hasRoomAccess =
    Boolean(userEmail) &&
    (allowedEmails.includes(userEmail) || DEFAULT_OBSERVERS.includes(userEmail) || isObserverTeam);
  const mediaMessages = messages.filter((m) => m.file_url);

  if (authLoading || (!deal && !errorMsg && roomId)) {
    return (
      <>
        <style>{CHAT_STYLES}</style>
        <div className="ds-center-screen">
          <div className="ds-card" style={{ textAlign: "center" }}>
            <p style={{ fontSize: "15px", color: "#93c5fd" }}>Verifying Deal Shield session...</p>
          </div>
        </div>
      </>
    );
  }

  if (!roomId || errorMsg) {
    return (
      <>
        <style>{CHAT_STYLES}</style>
        <div className="ds-center-screen">
          <div className="ds-card" style={{ textAlign: "center" }}>
            <h1 style={{ fontSize: "18px", color: "#f87171", marginBottom: "8px" }}>Room Unavailable</h1>
            <p style={{ fontSize: "13px", color: "#94a3b8" }}>{errorMsg || "Invalid or missing Deal Shield room link."}</p>
          </div>
        </div>
      </>
    );
  }

  if (!userEmail) {
    return (
      <>
        <style>{CHAT_STYLES}</style>
        <div className="ds-center-screen">
          <div className="ds-visitor-card">
            <div className="ds-visitor-banner">
              <span className="ds-visitor-badge">🛡️ Deal Shield Verified Room</span>
              <h1 style={{ fontSize: "21px", fontWeight: 700, marginTop: "12px", lineHeight: 1.3 }}>
                {deal?.title || "Protected Deal Room"}
              </h1>
              <p style={{ fontSize: "12px", color: "#dbeafe", marginTop: "6px" }}>
                End-to-end logged communication &amp; escrow-grade audit trail
              </p>
            </div>

            <div className="ds-visitor-body">
              <p style={{ fontSize: "13px", color: "#475569", marginBottom: "16px", lineHeight: 1.5 }}>
                Enter your registered email address to verify your identity and enter this deal room.
              </p>

              {linkSent ? (
                <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: "12px", padding: "16px" }}>
                  <p style={{ fontSize: "14px", fontWeight: 700, color: "#1d4ed8" }}>✓ Verification link sent!</p>
                  <p style={{ fontSize: "12px", color: "#334155", marginTop: "4px" }}>
                    Check <strong>{loginEmailInput}</strong> and click the link to unlock the room.
                  </p>
                  <p style={{ fontSize: "12px", color: "#92400e", background: "#fffbeb", border: "1px solid #fde68a", borderRadius: "8px", padding: "8px 10px", marginTop: "10px" }}>
                    ⚠️ Didn&apos;t see it in Inbox? Please check your <strong>Spam</strong> or <strong>Promotions</strong> folder before requesting again.
                  </p>
                  <button
                    type="button"
                    disabled={cooldownSeconds > 0}
                    onClick={() => setLinkSent(false)}
                    style={{ background: "none", border: "none", color: cooldownSeconds > 0 ? "#64748b" : "#2563eb", fontSize: "12px", fontWeight: 600, textDecoration: cooldownSeconds > 0 ? "none" : "underline", marginTop: "12px", cursor: cooldownSeconds > 0 ? "not-allowed" : "pointer" }}
                  >
                    {cooldownSeconds > 0 ? `Resend or change email in ${cooldownSeconds}s` : "Resend or use a different email"}
                  </button>
                </div>
              ) : (
                <form onSubmit={sendDeviceAccessLink} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <input
                    type="email"
                    required
                    value={loginEmailInput}
                    onChange={(e) => setLoginEmailInput(e.target.value)}
                    placeholder="Enter your registered email..."
                    className="ds-visitor-input"
                  />
                  <button type="submit" disabled={sendingLink || cooldownSeconds > 0} className="ds-btn-primary">
                    {sendingLink
                      ? "Sending Access Link..."
                      : cooldownSeconds > 0
                      ? `Please wait ${cooldownSeconds}s before requesting again`
                      : "Verify & Enter Deal Room →"}
                  </button>
                </form>
              )}

              <div style={{ marginTop: "18px", paddingTop: "14px", borderTop: "1px solid #e2e8f0", display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "11px", color: "#64748b" }}>
                <span>🔒 256-Bit Encrypted Session</span>
                <span>Protected by Urjitam</span>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (!hasRoomAccess) {
    return (
      <>
        <style>{CHAT_STYLES}</style>
        <div className="ds-center-screen">
          <div className="ds-card" style={{ textAlign: "center" }}>
            <h2 style={{ fontSize: "18px", color: "#f87171", marginBottom: "8px" }}>Access Restricted</h2>
            <p style={{ fontSize: "13px", color: "#94a3b8", marginBottom: "18px" }}>
              Signed in as <strong style={{ color: "#fff" }}>{userEmail}</strong>, which is not authorized for this Deal Shield room.
            </p>
            <button type="button" onClick={switchAccount} className="ds-chip-btn">
              Switch Email Account
            </button>
          </div>
        </div>
      </>
    );
  }

// ================= BLOCK 8: ROOM HEADER & LOCK BANNER =================
  const roomTitle = deal?.title || `Deal Room #${roomId.slice(0, 8)}`;

  return (
    <>
      <style>{CHAT_STYLES}</style>
      <div className="ds-shell">
        <header className="ds-header">
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
            <div className="ds-avatar">{roomTitle.slice(0, 1).toUpperCase()}</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <h1 style={{ fontSize: "15px", fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {roomTitle}
                </h1>
                <span style={{ fontSize: "11px", padding: "2px 8px", borderRadius: "999px", background: deal?.status === "active" ? "rgba(37,99,235,0.18)" : "#1e293b", color: deal?.status === "active" ? "#38bdf8" : deal?.status === "closed" ? "#f87171" : "#fbbf24", border: "1px solid rgba(255,255,255,0.1)" }}>
                  {deal?.status === "active" ? "● Active" : deal?.status === "closed" ? "● Closed" : deal?.status || "Pending"}
                </span>
              </div>
              <p style={{ fontSize: "12px", color: "#94a3b8", marginTop: "2px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {partyAName} &amp; {partyBName} • You: {getSenderLabel()}
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", position: "relative", flexShrink: 0 }}>
            {isTeamAdmin && (
              <button
                type="button"
                onClick={() => { setShowAdminConsole(!showAdminConsole); setShowMembers(false); setShowMediaGallery(false); }}
                className="ds-chip-btn ds-chip-amber"
              >
                🛡️ Admin Console
              </button>
            )}
            <button type="button" onClick={() => { setShowMediaGallery(!showMediaGallery); setShowMembers(false); setShowAdminConsole(false); }} className="ds-chip-btn">
              📎 Files ({mediaMessages.length})
            </button>
            <button type="button" onClick={() => { setShowMembers(!showMembers); setShowMediaGallery(false); setShowAdminConsole(false); }} className="ds-chip-btn">
              👥 Members ({allowedEmails.length})
            </button>
            <button type="button" onClick={() => setShareMenuOpen(!shareMenuOpen)} className="ds-chip-btn ds-chip-green">
              {copied ? "✓ Copied" : "Options ▾"}
            </button>

            {shareMenuOpen && (
              <div className="ds-menu">
                <button type="button" onClick={() => { copyRoomLink(); setShareMenuOpen(false); }} className="ds-menu-item">
                  🔗 Copy Room Invite Link
                </button>
                <button type="button" onClick={() => { downloadChatBackup(); setShareMenuOpen(false); }} className="ds-menu-item" style={{ color: "#93c5fd" }}>
                  💾 Save Chat Backup to Device
                </button>
                <button type="button" onClick={switchAccount} className="ds-menu-item" style={{ color: "#f87171" }}>
                  🚪 Sign Out ({maskEmail(userEmail)})
                </button>
              </div>
            )}
          </div>
        </header>

        {deal?.status !== "active" && (
          <div style={{ background: deal?.status === "closed" ? "rgba(239,68,68,0.15)" : "rgba(245,158,11,0.15)", borderBottom: "1px solid rgba(245,158,11,0.35)", padding: "10px 18px", fontSize: "12px", color: deal?.status === "closed" ? "#fca5a5" : "#fde68a", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
            <span>
              {deal?.status === "closed"
                ? "🔒 This deal room has been CLOSED by Urjitam Admin. Chat is read-only."
                : `🔒 Room is locked (${deal?.status}). Messaging unlocks once activated.`}
            </span>
            {deal?.status === "pending_payment" && deal?.payment_link && (
              <a href={deal.payment_link} target="_blank" rel="noreferrer" style={{ background: "#f59e0b", color: "#090d16", fontWeight: 700, padding: "6px 12px", borderRadius: "8px", textDecoration: "none", flexShrink: 0 }}>
                Complete Payment
              </a>
            )}
          </div>
        )}
        {/* ================= BLOCK 9: ADMIN CONSOLE, MEMBERS & FILES DRAWERS ================= */}
        {isTeamAdmin && showAdminConsole && (
          <div className="ds-drawer" style={{ borderBottomColor: "#b45309", background: "#08142b" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, textTransform: "uppercase", color: "#fbbf24" }}>
                🛡️ Urjitam Team Admin Console
              </span>
              <button type="button" onClick={() => setShowAdminConsole(false)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: "12px" }}>✕ Close</button>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", marginBottom: "14px", paddingBottom: "12px", borderBottom: "1px solid #1d3663" }}>
              <span style={{ fontSize: "12px", color: "#94a3b8", marginRight: "4px" }}>Deal Status Control:</span>
              {deal?.status !== "active" && (
                <button type="button" onClick={() => updateDealStatusAdmin("active")} className="ds-chip-btn ds-chip-green">
                  ✓ Activate / Reopen Deal
                </button>
              )}
              {deal?.status !== "closed" && (
                <button type="button" onClick={() => updateDealStatusAdmin("closed")} className="ds-chip-btn" style={{ borderColor: "#ef4444", color: "#fca5a5" }}>
                  🔒 Close Deal Room
                </button>
              )}
            </div>

            <div>
              <p style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: "#94a3b8", marginBottom: "8px" }}>
                Team Members with Full Admin Console Access
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "10px" }}>
                {allTeamAdmins.map((adminEm) => (
                  <span key={adminEm} className="ds-member-pill" style={{ borderColor: "#b45309" }}>
                    <span>{adminEm}</span>
                    {DEFAULT_OBSERVERS.includes(adminEm) ? (
                      <span style={{ fontSize: "10px", color: "#fbbf24" }}>(Owner)</span>
                    ) : (
                      <button type="button" onClick={() => removeTeamAdmin(adminEm)} className="ds-remove-btn" title="Revoke Admin">✕</button>
                    )}
                  </span>
                ))}
              </div>
              <form onSubmit={addTeamAdmin} style={{ display: "flex", gap: "8px" }}>
                <input
                  type="email"
                  value={newTeamAdminEmail}
                  onChange={(e) => setNewTeamAdminEmail(e.target.value)}
                  placeholder="Enter email to make Admin on your behalf..."
                  className="ds-input"
                  style={{ padding: "8px 12px", fontSize: "13px" }}
                />
                <button type="submit" className="ds-send-btn" style={{ height: "36px", fontSize: "12px", background: "#d97706" }}>
                  🛡️ Make Admin
                </button>
              </form>
            </div>
          </div>
        )}

        {showMembers && (
          <div className="ds-drawer">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: "#93c5fd" }}>
                Room Participants {isTeamAdmin ? "• Full Admin Control" : canInviteMembers ? "• You can only remove guests you added" : ""}
              </span>
              <button type="button" onClick={() => setShowMembers(false)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: "12px" }}>✕ Close</button>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: canInviteMembers ? "12px" : "0" }}>
              {allowedEmails.map((em) => {
                const isPrimary = em === partyAEmail || em === partyBEmail;
                const isAlreadyAdmin = allTeamAdmins.includes(em);
                const tag = isAlreadyAdmin
                  ? "Admin"
                  : em === partyAEmail
                  ? "Party A"
                  : em === partyBEmail
                  ? "Party B"
                  : inviterMap[em]
                  ? `Added by ${inviterMap[em]}`
                  : "Core";

                return (
                  <span key={em} className="ds-member-pill">
                    <span>{em}</span>
                    <span style={{ fontSize: "10px", color: isAlreadyAdmin ? "#fbbf24" : isPrimary ? "#38bdf8" : "#94a3b8" }}>
                      ({tag})
                    </span>
                    {isTeamAdmin && !isAlreadyAdmin && (
                      <button
                        type="button"
                        onClick={() => promoteToTeamAdmin(em)}
                        title={`Make ${em} an Admin`}
                        className="ds-make-admin-btn"
                      >
                        Make Admin
                      </button>
                    )}
                    {canRemoveTarget(em) && (
                      <button
                        type="button"
                        onClick={() => removeMemberAccess(em)}
                        title={`Remove ${em}`}
                        className="ds-remove-btn"
                      >
                        ✕
                      </button>
                    )}
                  </span>
                );
              })}
            </div>

            {canInviteMembers && (
              <form onSubmit={grantMemberAccess} style={{ display: "flex", gap: "8px" }}>
                <input
                  type="email"
                  value={newMemberEmail}
                  onChange={(e) => setNewMemberEmail(e.target.value)}
                  placeholder="Add participant email..."
                  className="ds-input"
                  style={{ padding: "8px 12px", fontSize: "13px" }}
                />
                <button type="submit" className="ds-send-btn" style={{ height: "36px", fontSize: "12px" }}>
                  + Grant Access
                </button>
              </form>
            )}
          </div>
        )}

        {showMediaGallery && (
          <div className="ds-drawer">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: "#93c5fd" }}>Shared Deal Files</span>
              <button type="button" onClick={() => setShowMediaGallery(false)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: "12px" }}>✕ Close</button>
            </div>
            {mediaMessages.length === 0 ? (
              <p style={{ fontSize: "12px", color: "#64748b" }}>No files uploaded in this room yet.</p>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "8px" }}>
                {mediaMessages.map((m) => (
                  <a
                    key={m.id}
                    href={signedUrls[m.id] || "#"}
                    target="_blank"
                    rel="noreferrer"
                    style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#0b1f47", border: "1px solid #284b85", padding: "8px 12px", borderRadius: "8px", textDecoration: "none", fontSize: "12px" }}
                  >
                    <span style={{ color: "#38bdf8", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.file_name || "Attachment"}</span>
                    <span style={{ color: "#94a3b8", marginLeft: "8px", flexShrink: 0 }}>{m.sender_name}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
        {/* ================= BLOCK 10: CHAT FEED, TIMESTAMPS, @MENTIONS & COMPOSER ================= */}
        <main className="ds-feed">
          <div className="ds-system">
            🛡️ Room created on <strong>{formatFullDate(deal?.created_at)}</strong> • End-to-end Deal Shield logging active
          </div>

          {messages.map((m, index) => {
            const currentDateLabel = formatDateLabel(m.created_at);
            const prevDateLabel = index > 0 ? formatDateLabel(messages[index - 1].created_at) : "";
            const showDateHeader = currentDateLabel && currentDateLabel !== prevDateLabel;

            if (m.sender_role === "System") {
              return (
                <div key={m.id} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                  {showDateHeader && <div className="ds-date-pill">{currentDateLabel}</div>}
                  <div className="ds-system">
                    {m.content} {m.created_at ? `• ${formatTime(m.created_at)}` : ""}
                  </div>
                </div>
              );
            }

            const isMine = String(m.sender_email || "").toLowerCase().trim() === userEmail;
            const fileLink = signedUrls[m.id];
            const isHighlighted = highlightedMsgId === m.id;

            return (
              <div key={m.id} style={{ display: "flex", flexDirection: "column" }}>
                {showDateHeader && <div className="ds-date-pill">{currentDateLabel}</div>}

                <div
                  ref={(el) => {
                    if (el) messageRefs.current[m.id] = el;
                  }}
                  className={`ds-msg-row ${isMine ? "mine" : "theirs"} ${isHighlighted ? "ds-highlight" : ""}`}
                >
                  <div className="ds-msg-meta">
                    <span>{m.sender_name} • {m.sender_role}</span>
                    <button
                      type="button"
                      onClick={() => setReplyTo(m)}
                      style={{ background: "none", border: "none", color: "#7dd3fc", fontSize: "11px", cursor: "pointer" }}
                    >
                      ↩ Reply
                    </button>
                  </div>

                  <div className={`ds-bubble ${isMine ? "mine" : "theirs"}`}>
                    {m.reply_preview && (
                      <div
                        onClick={() => jumpToMessage(m.reply_to_id)}
                        title="Click to jump to original message"
                        className="ds-quote"
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                          <strong style={{ fontSize: "11px", color: "#93c5fd" }}>{m.reply_sender}</strong>
                          {m.reply_to_id && <span style={{ fontSize: "10px", color: "#38bdf8" }}>↑ Jump</span>}
                        </div>
                        <span style={{ opacity: 0.85, display: "block", marginTop: "2px" }}>{m.reply_preview}</span>
                      </div>
                    )}

                    {m.file_url && (
                      <div style={{ marginBottom: m.content ? "6px" : "0" }}>
                        {fileLink ? (
                          m.file_type?.startsWith("image/") ? (
                            <a href={fileLink} target="_blank" rel="noreferrer">
                              <img src={fileLink} alt={m.file_name} style={{ maxHeight: "240px", borderRadius: "10px", display: "block" }} />
                            </a>
                          ) : (
                            <a href={fileLink} target="_blank" rel="noreferrer" style={{ color: "#bae6fd", fontWeight: 600, fontSize: "13px", textDecoration: "underline" }}>
                              📎 {m.file_name || "Download File"}
                            </a>
                          )
                        ) : (
                          <span style={{ fontSize: "12px", opacity: 0.75 }}>Loading attachment...</span>
                        )}
                      </div>
                    )}

                    {m.content && (
                      <p style={{ whiteSpace: "pre-wrap" }}>{renderMessageContent(m.content, isMine)}</p>
                    )}
                    <span className="ds-time">{formatTime(m.created_at)}</span>
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </main>

        <footer className="ds-footer">
          {(() => {
            const mentionMatch = text.match(/(?:^|\s)@([a-zA-Z0-9._-]*)$/);
            if (!mentionMatch || deal?.status !== "active") return null;

            const query = mentionMatch[1].toLowerCase();
            const candidates = Array.from(new Set(allowedEmails.concat(allTeamAdmins))).map((em) => {
              let label = em.split("@")[0];
              let roleTag = "Member";
              if (allTeamAdmins.includes(em)) {
                label = "Urjitam_Admin";
                roleTag = "Admin";
              } else if (em === partyAEmail) {
                label = partyAName.replace(/\s+/g, "_");
                roleTag = "Party A";
              } else if (em === partyBEmail) {
                label = partyBName.replace(/\s+/g, "_");
                roleTag = "Party B";
              }
              return { email: em, handle: label, roleTag };
            }).filter((item) =>
              item.handle.toLowerCase().includes(query) || item.email.toLowerCase().includes(query)
            );

            if (candidates.length === 0) return null;

            const insertMention = (handle) => {
              const updated = text.replace(/(?:^|\s)@([a-zA-Z0-9._-]*)$/, (full) => {
                const leadingSpace = full.startsWith(" ") ? " " : "";
                return `${leadingSpace}@${handle} `;
              });
              setText(updated);
            };

            return (
              <div className="ds-mention-box">
                <div style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", color: "#93c5fd", padding: "4px 10px" }}>
                  Mention a Participant
                </div>
                {candidates.map((c) => (
                  <button
                    key={c.email}
                    type="button"
                    onClick={() => insertMention(c.handle)}
                    className="ds-mention-item"
                  >
                    <span><strong>@{c.handle}</strong> <span style={{ fontSize: "11px", opacity: 0.75 }}>({c.email})</span></span>
                    <span style={{ fontSize: "11px", color: "#7dd3fc" }}>{c.roleTag}</span>
                  </button>
                ))}
              </div>
            );
          })()}

          {replyTo && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#071126", border: "1px solid #234275", borderRadius: "10px", padding: "7px 12px", marginBottom: "8px", fontSize: "12px" }}>
              <div
                onClick={() => jumpToMessage(replyTo.id)}
                style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", cursor: "pointer" }}
              >
                <span style={{ color: "#38bdf8", fontWeight: 600 }}>Replying to {replyTo.sender_name}: </span>
                <span style={{ color: "#cbd5e1" }}>{replyTo.content || replyTo.file_name || "Media"}</span>
              </div>
              <button type="button" onClick={() => setReplyTo(null)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", marginLeft: "10px" }}>
                ✕
              </button>
            </div>
          )}

          <form onSubmit={sendMessage} className="ds-composer">
            <input ref={fileInputRef} type="file" onChange={handleFileUpload} style={{ display: "none" }} />
            <button
              type="button"
              disabled={uploading || deal?.status !== "active"}
              onClick={() => fileInputRef.current?.click()}
              title="Attach file"
              className="ds-icon-btn"
            >
              {uploading ? "⏳" : "📎"}
            </button>

            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={deal?.status !== "active"}
              placeholder={deal?.status === "active" ? "Type a verified message or @ to mention..." : "Room locked"}
              className="ds-input"
              style={{ height: "42px" }}
            />

            <button
              type="submit"
              disabled={!text.trim() || deal?.status !== "active"}
              className="ds-send-btn"
            >
              Send ➤
            </button>
          </form>
        </footer>
      </div>
    </>
  );
}
