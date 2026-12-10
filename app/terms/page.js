"use client";

import { useState, useEffect } from "react";

const TERMS_CLAUSES = [
  {
    title: "1. Neutral Digital Facilitation & Non-Custodial Role",
    text: "Urjitam Deal Shield acts strictly as an independent digital workspace and audit-trail facilitator between Party A and Party B. Urjitam does not manufacture, inspect, or take physical custody of goods, nor does it hold escrowed funds on behalf of either party unless explicitly governed by a separate written escrow agreement."
  },
  {
    title: "2. Verified Email Authentication & Access Control",
    text: "Access to every Deal Room is restricted exclusively to verified email addresses registered by Party A, Party B, authorized invited team members, and designated Urjitam Deal Shield administrators. Users are solely responsible for maintaining the security of their email accounts."
  },
  {
    title: "3. Binding Nature of Deal Room Communications",
    text: "All messages, quotations, milestone confirmations, delivery timelines, and scope revisions posted inside a Deal Room are permanently timestamped and constitute a binding commercial record between Party A and Party B."
  },
  {
    title: "4. Media, Documents & File Sharing Integrity",
    text: "Files, invoices, images, and technical drawings uploaded to the Deal Room are stored in tamper-evident cloud storage. Neither party may alter or delete previously submitted messages or attachments once transmitted."
  },
  {
    title: "5. Mutual Acceptance Prerequisite",
    text: "Both Party A and Party B must formally accept these Terms & Conditions inside the Deal Room before active messaging and file exchange are unlocked."
  },
  {
    title: "6. Non-Refundable Platform Facilitation Fee",
    text: "Where a Urjitam Deal Shield setup or facilitation fee applies, payment is processed securely via Razorpay prior to room activation and is non-refundable once the Deal Room has been provisioned."
  },
  {
    title: "7. Authorized Party Member Invitations",
    text: "Primary Party A and Party B representatives may invite additional internal stakeholders using verified email addresses. Actions and statements made by invited members bind the respective inviting party."
  },
  {
    title: "8. Support Tickets & Administrative Audit Access",
    text: "Designated Urjitam Deal Shield administrators retain read and audit access to Deal Rooms solely to resolve raised support tickets, investigate compliance disputes, and maintain platform integrity."
  },
  {
    title: "9. Mutual Deal Closure & 15-Day Inactivity Policy",
    text: "A Deal Room may be closed upon mutual confirmation by both Party A and Party B. Additionally, Deal Rooms with zero activity for 15 consecutive days are automatically closed following a Day-12 inactivity notice."
  },
  {
    title: "10. Read-Only Chatup Archival Backup",
    text: "Upon closure or at any stage of a transaction, participants may export a locked, read-only Chatup audit transcript containing full participant metadata and timestamps for compliance and legal record-keeping."
  },
  {
    title: "11. Limitation of Liability",
    text: "Urjitam Group and Urjitam Deal Shield shall not be liable for indirect, consequential, or commercial losses arising from product defects, payment defaults, or fulfillment delays between Party A and Party B."
  },
  {
    title: "12. Governing Law & Dispute Jurisdiction",
    text: "These Terms & Conditions are governed by the laws of India. Any disputes relating to the use of the Urjitam Deal Shield platform shall be subject to the exclusive jurisdiction of the competent courts in Pune, Maharashtra, India."
  }
];

export default function TermsPage() {
  const [theme, setTheme] = useState("light");

  useEffect(() => {
    const saved = localStorage.getItem("ds_theme_mode");
    if (saved === "light" || saved === "dark") setTheme(saved);
  }, []);

  const toggleTheme = (next) => {
    setTheme(next);
    localStorage.setItem("ds_theme_mode", next);
  };

  const isLight = theme === "light";

  return (
    <div style={{ minHeight: "100vh", background: isLight ? "#f4f7fc" : "#070f24", color: isLight ? "#0f172a" : "#e2e8f0", fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif", paddingBottom: 48 }}>
      <div style={{ background: "linear-gradient(135deg, #0a1f44 0%, #1d4ed8 68%, #0284c7 100%)", color: "#ffffff", padding: "18px 24px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", background: "rgba(255,255,255,0.16)", border: "1px solid rgba(255,255,255,0.3)", padding: "4px 11px", borderRadius: 999 }}>
            🛡️ URJITAM DEAL SHIELD
          </span>
          <h1 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 21, fontWeight: 800, marginTop: 6 }}>
            Deal Room Terms &amp; Conditions
          </h1>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={() => toggleTheme(isLight ? "dark" : "light")}
            style={{ background: "rgba(255,255,255,0.16)", border: "1px solid rgba(255,255,255,0.3)", color: "#ffffff", padding: "8px 13px", borderRadius: 9, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}
          >
            {isLight ? "🌙 Dark" : "☀️ Light"}
          </button>
          <a
            href="/"
            style={{ background: "#ffffff", color: "#0a1f44", padding: "8px 14px", borderRadius: 9, fontSize: 12.5, fontWeight: 800, textDecoration: "none" }}
          >
            ← Back to Deal Room
          </a>
        </div>
      </div>

      <div style={{ maxWidth: 880, margin: "26px auto", padding: "0 16px", display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ background: isLight ? "#ffffff" : "#0f1b38", border: `1px solid ${isLight ? "#cbd8f5" : "#23386b"}`, borderRadius: 16, padding: "20px 22px" }}>
          <p style={{ fontSize: 13.5, lineHeight: 1.65, color: isLight ? "#334155" : "#cbd5e1" }}>
            By accessing, creating, or participating in a <strong>Urjitam Deal Shield</strong> workspace, Party A, Party B, and all invited representatives agree to be bound by the following 12 clauses governing digital conduct, audit trails, and mutual closure.
          </p>
        </div>

        {TERMS_CLAUSES.map((clause) => (
          <div key={clause.title} style={{ background: isLight ? "#ffffff" : "#0f1b38", border: `1px solid ${isLight ? "#cbd8f5" : "#23386b"}`, borderRadius: 14, padding: "18px 20px" }}>
            <h2 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 15.5, fontWeight: 800, color: isLight ? "#1e3a8a" : "#93c5fd", marginBottom: 6 }}>
              {clause.title}
            </h2>
            <p style={{ fontSize: 13.5, lineHeight: 1.65, color: isLight ? "#334155" : "#cbd5e1" }}>
              {clause.text}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
