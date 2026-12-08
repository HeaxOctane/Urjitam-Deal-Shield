"use client";
import { useEffect, useState, useRef } from "react";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://" + "ffqihfqovtvkhplihurh" + ".supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmcWloZnFvdnR2a2hwbGlodXJoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MjQ0NzcsImV4cCI6MjExMjIwMDQ3N30.O6As4Z60FWyH3MJPVxMY12jLs47CmoVqsYbuARsMK_o";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const DEFAULT_OBSERVERS = ["info@urjitamgroup.com", "tohexaoctane@gmail.com"];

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
  const [isObserverTeam, setIsObserverTeam] = useState(false);

  const [copied, setCopied] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [showMediaGallery, setShowMediaGallery] = useState(false);
  const [signedUrls, setSignedUrls] = useState({});
  const [uploading, setUploading] = useState(false);
  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);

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

  useEffect(() => {
    if (!userEmail) { setIsObserverTeam(false); return; }
    if (DEFAULT_OBSERVERS.includes(userEmail)) { setIsObserverTeam(true); return; }
    supabase.from("observer_team").select("email").eq("email", userEmail).maybeSingle()
      .then(({ data }) => setIsObserverTeam(Boolean(data)));
  }, [userEmail]);

  useEffect(() => {
    if (!userEmail || !messages.length) return;
    messages.forEach(async (m) => {
      if (m.file_url && !signedUrls[m.id]) {
        const { data } = await supabase.storage.from("deal-files").createSignedUrl(m.file_url, 3600);
        if (data?.signedUrl) {
          setSignedUrls((prev) => ({ ...prev, [m.id]: data.signedUrl }));
        }
      }
    });
  }, [messages, userEmail]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendDeviceAccessLink = async (e) => {
    e.preventDefault();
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
    if (error) alert(error.message);
    else setLinkSent(true);
  };

  const switchAccount = async () => {
    await supabase.auth.signOut();
    setUserEmail("");
    setLinkSent(false);
  };

  const grantMemberAccess = async (e) => {
    e.preventDefault();
    const emailToAdd = newMemberEmail.trim().toLowerCase();
    if (!emailToAdd || !emailToAdd.includes("@")) return;
    const currentList = (deal?.allowed_emails || []).map((x) => String(x).toLowerCase().trim());
    if (currentList.includes(emailToAdd)) {
      alert("This email already has access.");
      return;
    }
    const updatedList = currentList.concat(emailToAdd);
    await supabase.from("deals").update({ allowed_emails: updatedList }).eq("id", roomId);
    setNewMemberEmail("");
    await supabase.from("messages").insert({
      deal_id: roomId,
      sender_role: "System",
      sender_name: "Urjitam Security",
      sender_email: userEmail,
      content: `Access granted to ${emailToAdd} by ${userEmail}`
    });
  };

  const partyAName = cleanName(deal?.customer_name, "Party A");
  const partyBName = cleanName(deal?.party_b_name, "Party B");

  const getSenderLabel = () => {
    if (isObserverTeam && role === "Observer") return "Urjitam Observer";
    if (userEmail === String(deal?.customer_email || "").toLowerCase().trim()) return partyAName;
    if (userEmail === String(deal?.party_b_email || "").toLowerCase().trim()) return partyBName;
    return userEmail.split("@")[0];
  };

  const getSenderRole = () => {
    if (isObserverTeam && role === "Observer") return "Observer";
    if (userEmail === String(deal?.customer_email || "").toLowerCase().trim()) return "Party A";
    if (userEmail === String(deal?.party_b_email || "").toLowerCase().trim()) return "Party B";
    return isObserverTeam ? "Observer" : "Member";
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

    const { error: uploadErr } = await supabase.storage.from("deal-files").upload(filePath, file);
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

  const allowedEmails = (deal?.allowed_emails || []).map((x) => String(x).toLowerCase().trim());
  const hasRoomAccess =
    Boolean(userEmail) &&
    (allowedEmails.includes(userEmail) || DEFAULT_OBSERVERS.includes(userEmail) || isObserverTeam);
  const mediaMessages = messages.filter((m) => m.file_url);

  if (authLoading || (!deal && !errorMsg && roomId)) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-400">Verifying Deal Shield session...</p>
        </div>
      </div>
    );
  }

  if (!roomId || errorMsg) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-3">
          <h1 className="text-lg font-semibold text-red-400">Room Unavailable</h1>
          <p className="text-sm text-slate-400">{errorMsg || "Invalid or missing Deal Shield room link."}</p>
        </div>
      </div>
    );
  }

  if (!userEmail) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-5">
          <div>
            <span className="inline-block text-xs font-semibold uppercase tracking-wider text-emerald-400 bg-emerald-950/60 border border-emerald-800/50 px-2.5 py-1 rounded-full">
              Deal Shield Security
            </span>
            <h1 className="text-xl font-bold mt-3">{deal?.title || "Protected Deal Room"}</h1>
            <p className="text-xs text-slate-400 mt-1">
              Verify your registered email to unlock end-to-end logged communication.
            </p>
          </div>

          {linkSent ? (
            <div className="bg-emerald-950/40 border border-emerald-800/60 rounded-xl p-4 space-y-2">
              <p className="text-sm font-medium text-emerald-300">Verification link sent!</p>
              <p className="text-xs text-slate-300">
                Check <span className="font-semibold">{loginEmailInput}</span> and click the magic link to enter this room.
              </p>
              <button
                type="button"
                onClick={() => setLinkSent(false)}
                className="text-xs text-emerald-400 underline pt-1"
              >
                Use a different email
              </button>
            </div>
          ) : (
            <form onSubmit={sendDeviceAccessLink} className="space-y-3">
              <input
                type="email"
                required
                value={loginEmailInput}
                onChange={(e) => setLoginEmailInput(e.target.value)}
                placeholder="Enter your registered email..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={sendingLink}
                className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-medium text-sm py-2.5 rounded-xl transition"
              >
                {sendingLink ? "Sending Access Link..." : "Send Secure Access Link"}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  if (!hasRoomAccess) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-red-900/50 rounded-2xl p-6 text-center space-y-4">
          <h2 className="text-lg font-bold text-red-400">Access Restricted</h2>
          <p className="text-sm text-slate-400">
            Signed in as <span className="text-slate-200 font-medium">{userEmail}</span>, which is not authorized for this Deal Shield room.
          </p>
          <button
            type="button"
            onClick={switchAccount}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-medium text-slate-200"
          >
            Switch Email Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col max-w-4xl mx-auto border-x border-slate-800/80">
      <header className="sticky top-0 z-20 bg-slate-900/95 backdrop-blur border-b border-slate-800 px-4 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
            <h1 className="font-semibold text-sm sm:text-base truncate">
              {deal?.title || `Deal Room #${roomId.slice(0, 8)}`}
            </h1>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 shrink-0">
              {deal?.status === "active" ? "Active" : deal?.status || "Pending"}
            </span>
          </div>
          <p className="text-xs text-slate-400 truncate mt-0.5">
            {partyAName} &amp; {partyBName} • Signed in as {getSenderLabel()}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 relative">
          <button
            type="button"
            onClick={() => setShowMediaGallery(!showMediaGallery)}
            className="px-2.5 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700"
          >
            Files ({mediaMessages.length})
          </button>
          <button
            type="button"
            onClick={() => setShowMembers(!showMembers)}
            className="px-2.5 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700"
          >
            Members
          </button>
          <button
            type="button"
            onClick={() => setShareMenuOpen(!shareMenuOpen)}
            className="px-2.5 py-1.5 text-xs bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30 rounded-lg border border-emerald-700/50"
          >
            {copied ? "Copied!" : "Share"}
          </button>

          {shareMenuOpen && (
            <div className="absolute right-0 top-10 w-56 bg-slate-900 border border-slate-700 rounded-xl shadow-xl p-2 z-30 space-y-1">
              <button
                type="button"
                onClick={() => { copyRoomLink(); setShareMenuOpen(false); }}
                className="w-full text-left px-3 py-2 text-xs hover:bg-slate-800 rounded-lg"
              >
                Copy Room Invite Link
              </button>
              <button
                type="button"
                onClick={switchAccount}
                className="w-full text-left px-3 py-2 text-xs text-red-400 hover:bg-slate-800 rounded-lg"
              >
                Sign Out ({maskEmail(userEmail)})
              </button>
            </div>
          )}
        </div>
      </header>

      {deal?.status !== "active" && (
        <div className="bg-amber-950/60 border-b border-amber-800/60 px-4 py-2.5 text-xs text-amber-200 flex items-center justify-between gap-2">
          <span>This room is currently locked ({deal?.status}). Messaging unlocks once activated.</span>
          {deal?.payment_link && (
            <a
              href={deal.payment_link}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1 bg-amber-500 text-slate-950 font-semibold rounded-lg shrink-0"
            >
              Complete Payment
            </a>
          )}
        </div>
      )}

      {showMembers && (
        <div className="bg-slate-900 border-b border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Authorized Room Members</h3>
            <button type="button" onClick={() => setShowMembers(false)} className="text-xs text-slate-400 hover:text-white">
              Close
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {allowedEmails.map((em) => (
              <span key={em} className="text-xs bg-slate-800 border border-slate-700 px-2.5 py-1 rounded-full text-slate-300">
                {em}
              </span>
            ))}
          </div>
          <form onSubmit={grantMemberAccess} className="flex gap-2">
            <input
              type="email"
              value={newMemberEmail}
              onChange={(e) => setNewMemberEmail(e.target.value)}
              placeholder="Add participant email..."
              className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
            <button type="submit" className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-xs font-medium">
              Grant Access
            </button>
          </form>
        </div>
      )}

      {showMediaGallery && (
        <div className="bg-slate-900 border-b border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Shared Deal Files</h3>
            <button type="button" onClick={() => setShowMediaGallery(false)} className="text-xs text-slate-400 hover:text-white">
              Close
            </button>
          </div>
          {mediaMessages.length === 0 ? (
            <p className="text-xs text-slate-500">No files uploaded in this room yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {mediaMessages.map((m) => (
                <a
                  key={m.id}
                  href={signedUrls[m.id] || "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-lg px-3 py-2 text-xs"
                >
                  <span className="truncate text-emerald-400">{m.file_name || "Attachment"}</span>
                  <span className="text-slate-500 ml-2 shrink-0">{m.sender_name}</span>
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      <main className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m) => {
          if (m.sender_role === "System") {
            return (
              <div key={m.id} className="text-center my-2">
                <span className="inline-block text-[11px] bg-slate-900 border border-slate-800 text-slate-400 px-3 py-1 rounded-full">
                  {m.content}
                </span>
              </div>
            );
          }

          const isMine = String(m.sender_email || "").toLowerCase().trim() === userEmail;
          const fileLink = signedUrls[m.id];

          return (
            <div key={m.id} className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}>
              <div className="flex items-center gap-2 mb-1 px-1">
                <span className="text-[11px] font-medium text-slate-400">
                  {m.sender_name} ({m.sender_role})
                </span>
                <button
                  type="button"
                  onClick={() => setReplyTo(m)}
                  className="text-[10px] text-slate-500 hover:text-emerald-400"
                >
                  Reply
                </button>
              </div>

              <div
                className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-3.5 py-2.5 text-sm space-y-1.5 ${
                  isMine
                    ? "bg-emerald-600 text-white rounded-br-sm"
                    : "bg-slate-900 border border-slate-800 text-slate-100 rounded-bl-sm"
                }`}
              >
                {m.reply_preview && (
                  <div className="text-xs bg-black/25 border-l-2 border-emerald-300 pl-2 py-1 rounded">
                    <span className="font-semibold block text-[11px] opacity-80">{m.reply_sender}</span>
                    <span className="line-clamp-1 opacity-75">{m.reply_preview}</span>
                  </div>
                )}

                {m.file_url && (
                  <div>
                    {fileLink ? (
                      m.file_type?.startsWith("image/") ? (
                        <a href={fileLink} target="_blank" rel="noreferrer">
                          <img src={fileLink} alt={m.file_name} className="max-h-60 rounded-lg object-cover" />
                        </a>
                      ) : (
                        <a
                          href={fileLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 underline text-xs font-medium"
                        >
                          📎 {m.file_name || "Download File"}
                        </a>
                      )
                    ) : (
                      <span className="text-xs opacity-70">Loading attachment...</span>
                    )}
                  </div>
                )}

                {m.content && <p className="whitespace-pre-wrap break-words">{m.content}</p>}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </main>

      <footer className="sticky bottom-0 bg-slate-900 border-t border-slate-800 p-3">
        {replyTo && (
          <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 mb-2 text-xs">
            <div className="truncate">
              <span className="text-emerald-400 font-medium">Replying to {replyTo.sender_name}: </span>
              <span className="text-slate-400">{replyTo.content || replyTo.file_name || "Media"}</span>
            </div>
            <button type="button" onClick={() => setReplyTo(null)} className="text-slate-400 hover:text-white ml-2">
              ✕
            </button>
          </div>
        )}

        <form onSubmit={sendMessage} className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading || deal?.status !== "active"}
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-xl text-xs font-medium text-slate-200 shrink-0"
          >
            {uploading ? "..." : "+ File"}
          </button>

          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={deal?.status !== "active"}
            placeholder={deal?.status === "active" ? "Write a verified message..." : "Room locked until active"}
            className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 disabled:opacity-50"
          />

          <button
            type="submit"
            disabled={!text.trim() || deal?.status !== "active"}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-xl text-sm font-medium text-white shrink-0"
          >
            Send
          </button>
        </form>
      </footer>
    </div>
  );
}
