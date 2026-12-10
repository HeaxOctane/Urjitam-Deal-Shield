"use client";

import { useEffect, useState } from "react";

const TERMS_CLAUSES = [
  {
    title: "1. Purpose & Role of Urjitam Deal Shield",
    body: "Urjitam Deal Shield (UDS) is a neutral, structured digital communication and audit-record workspace operated by Urjitam Group. UDS provides a verifiable record of commercial discussions, attachments, and milestones between Party A and Party B."
  },
  {
    title: "2. Non-Interference & Commercial Neutrality",
    body: "Urjitam Group is solely a technology facilitator and is not a party, guarantor, broker, escrow agent, or legal representative to any transaction negotiated inside a Deal Room."
  },
  {
    title: "3. Binding Nature of Recorded Statements",
    body: "All messages, commercial quotations, timelines, specifications, and files uploaded inside a Deal Room are permanently timestamped and attributed to the verified email identity of the sender."
  },
  {
    title: "4. Mutual Acceptance Prerequisite",
    body: "Active messaging inside a Deal Room remains locked until both designated primary representatives—Party A (Main) and Party B (Main)—explicitly accept these Terms & Conditions."
  },
  {
    title: "5. Authorized Participants & Delegation",
    body: "Party A, Party B, or Urjitam Admin may authorize additional team members to join a Deal Room. Primary parties remain fully responsible for all statements and commitments made by their authorized members."
  },
  {
    title: "6. Email Privacy & Anti-Circumvention",
    body: "Participant email addresses are masked inside the user-facing chat transcript and Read-Only backups to protect privacy and prevent unauthorized off-platform solicitation."
  },
  {
    title: "7. Immutable Audit Trail & No Deletion",
    body: "Messages and uploaded attachments cannot be edited or deleted once posted. Corrections or amendments must be submitted as new timestamped messages or quote-replies."
  },
  {
    title: "8. Document & Attachment Authenticity",
    body: "Each party warrants that all invoices, purchase orders, technical drawings, certificates, and documents uploaded to the Deal Room are genuine, accurate, and free from malware."
  },
  {
    title: "9. Confidentiality & Non-Disclosure",
    body: "All commercial terms, pricing, technical specifications, and communications exchanged within a Deal Room are strictly confidential and may not be disclosed to unauthorized third parties."
  },
  {
    title: "10. Certified Read-Only Backup Records",
    body: "Participants may download a timestamped Read-Only Backup Transcript at any time for internal compliance, audit, or legal record-keeping."
  },
  {
    title: "11. Room Freeze & Archival Governance",
    body: "Urjitam Admin reserves the right to place a Deal Room into Frozen (Read-Only) or Completed status upon mutual request, deal completion, or compliance review."
  },
  {
    title: "12. Prohibition of Unlawful Transactions",
    body: "Users strictly agree not to use Urjitam Deal Shield for illegal goods, sanctioned entities, money laundering, fraudulent misrepresentation, or any activity prohibited under Indian law."
  }
];

export default function TermsPage() {
  const [theme, setTheme] = useState("light");

  useEffect(() => {
    const saved = localStorage.getItem("ds_theme");
    if (saved === "light" || saved === "dark") setTheme(saved);
  }, []);

  const toggleTheme = (next) => {
    setTheme(next);
    localStorage.setItem("ds_theme", next);
  };

  const isLight = theme === "light";

  const TERMS_STYLES = [
    "* { box-sizing: border-box; margin: 0; padding: 0; }",
    "body { background: " + (isLight ? "#f4f6fb" : "#071024") + "; color: " + (isLight ? "#0f172a" : "#e2e8f0") + "; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; }",
    ".tc-watermark { position: fixed; top: 52%; left: 50%; transform: translate(-50%, -50%); width: min(500px, 78vw); opacity: " + (isLight ? "0.06" : "0.05") + "; pointer-events: none; z-index: 0; }",
    ".tc-header { background: linear-gradient(135deg, #0b193d 0%, #1d4ed8 60%, #2b83ea 100%); color: #ffffff; padding: 14px 22px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; box-shadow: 0 6px 20px rgba(2, 6, 23, 0.28); position: relative; z-index: 10; }",
    ".tc-card { background: " + (isLight ? "#ffffff" : "#0f1c3d") + "; border: 1px solid " + (isLight ? "#cbd8f5" : "#22376e") + "; border-radius: 16px; padding: 28px; box-shadow: " + (isLight ? "0 10px 28px rgba(15, 23, 42, 0.06)" : "0 14px 36px rgba(2, 6, 23, 0.45)") + "; position: relative; z-index: 2; }",
    ".tc-btn { background: rgba(255,255,255,0.16); border: 1px solid rgba(255,255,255,0.28); color: #ffffff; padding: 8px 13px; border-radius: 9px; font-size: 12.5px; font-weight: 600; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; }",
    ".tc-btn:hover { background: rgba(255,255,255,0.28); }",
    "@media print { .no-print { display: none !important; } body { background: #ffffff !important; color: #0f172a !important; } .tc-card { box-shadow: none !important; border: none !important; padding: 0 !important; } }"
  ].join("\n");
  const MORE_CLAUSES = [
    {
      title: "13. Intellectual Property Protection",
      body: "Each party retains full ownership of its pre-existing intellectual property, designs, trademarks, and proprietary data shared during discussions unless expressly transferred in a signed contract."
    },
    {
      title: "14. Limitation of Liability",
      body: "Urjitam Group shall not be liable for any direct, indirect, incidental, consequential, or commercial losses arising from non-performance, delivery delays, quality disputes, or payment defaults between parties."
    },
    {
      title: "15. Indemnification",
      body: "Both parties agree to indemnify and hold harmless Urjitam Group, its directors, and employees against any claims, damages, or legal proceedings arising out of their commercial dealings or breach of these Terms."
    },
    {
      title: "16. Escalation & Support Desk",
      body: "Either party may raise an official Support Ticket inside the Deal Room to notify Urjitam Group Support of technical issues, compliance concerns, or administrative requests."
    },
    {
      title: "17. Data Retention & Security",
      body: "Deal Room logs and attachments are stored using encrypted cloud infrastructure with role-based access controls restricted strictly to verified Deal Room participants and authorized Urjitam Admins."
    },
    {
      title: "18. Force Majeure",
      body: "Urjitam Group shall not be responsible for temporary service interruptions caused by events beyond reasonable control, including internet outages, cloud provider disruptions, or regulatory directives."
    },
    {
      title: "19. Electronic Signatures & Legal Validity",
      body: "Electronic acceptance recorded via verified email login and timestamped system log inside Urjitam Deal Shield constitutes valid consent under the Information Technology Act, 2000 (India)."
    },
    {
      title: "20. Severability",
      body: "If any provision of these Terms & Conditions is held invalid or unenforceable by a court of competent jurisdiction, the remaining provisions shall continue in full force and effect."
    },
    {
      title: "21. Amendments to Platform Terms",
      body: "Urjitam Group may update these Terms & Conditions periodically. Continued use of the platform constitutes acceptance of the published version."
    },
    {
      title: "22. Dispute Resolution Between Parties",
      body: "Commercial disputes between Party A and Party B shall be resolved directly between the parties in accordance with their underlying commercial agreement or mutually agreed arbitration."
    },
    {
      title: "23. Governing Law & Jurisdiction",
      body: "These Terms & Conditions are governed by the laws of India, and any disputes involving Urjitam Group shall be subject to the exclusive jurisdiction of the courts in Pune, Maharashtra, India."
    }
  ];

  const allClauses = [...TERMS_CLAUSES, ...MORE_CLAUSES];

  return (
    <>
      <style>{TERMS_STYLES}</style>
      <div onContextMenu={(e) => e.preventDefault()} style={{ minHeight: "100vh", position: "relative", paddingBottom: 40 }}>
        <img src="/deal-shield-logo.png" alt="" aria-hidden="true" className="tc-watermark" />

        <div className="tc-header no-print">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <img
              src="/deal-shield-logo.png"
              alt="Deal Shield"
              style={{ height: 42, objectFit: "contain", background: "rgba(255,255,255,0.94)", padding: "3px 8px", borderRadius: 9 }}
            />
            <div>
              <h1 style={{ fontSize: 18, fontWeight: 800 }}>Official Terms &amp; Conditions</h1>
              <span style={{ fontSize: 11.5, color: "#bae6fd" }}>Urjitam Deal Shield (UDS) • By Urjitam Group</span>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" onClick={() => window.print()} className="tc-btn">
              🖨️ Print / Save PDF
            </button>
            <button type="button" onClick={() => toggleTheme(isLight ? "dark" : "light")} className="tc-btn">
              {isLight ? "🌙 Dark" : "☀️ Light"}
            </button>
            <a href="/" className="tc-btn">
              ← Back to Deal Shield
            </a>
          </div>
        </div>

        <div style={{ maxWidth: 860, margin: "26px auto", padding: "0 18px" }}>
          <div className="tc-card">
            <div style={{ borderBottom: "1.5px solid " + (isLight ? "#cbd8f5" : "#22376e"), paddingBottom: 16, marginBottom: 20 }}>
              <div style={{ fontSize: 11.5, fontWeight: 800, color: "#2b83ea", letterSpacing: "0.05em", textTransform: "uppercase" }}>
                Urjitam Group • Governance &amp; Compliance Charter
              </div>
              <h2 style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>
                Urjitam Deal Shield — Platform Terms &amp; Conditions
              </h2>
              <p style={{ fontSize: 13, color: isLight ? "#475569" : "#94a3b8", marginTop: 6 }}>
                Read-Only Certified Charter • Applicable to all Deal Rooms, Party A, Party B, and Authorized Members.
              </p>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {allClauses.map((c) => (
                <div key={c.title} style={{ paddingBottom: 14, borderBottom: "1px solid " + (isLight ? "#e2e8f0" : "#1e2f5e") }}>
                  <h3 style={{ fontSize: 15, fontWeight: 800, color: isLight ? "#0b193d" : "#93c5fd", marginBottom: 5 }}>
                    {c.title}
                  </h3>
                  <p style={{ fontSize: 13.5, color: isLight ? "#334155" : "#cbd5e1" }}>
                    {c.body}
                  </p>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 22, paddingTop: 14, fontSize: 12, color: isLight ? "#64748b" : "#94a3b8", textAlign: "center" }}>
              © {new Date().getFullYear()} Urjitam Group • Urjitam Deal Shield (UDS). All Rights Reserved.
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
