"use client";

export const dynamic = "force-dynamic";

export default function TermsAndConditionsPage() {
  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      style={{
        minHeight: "100vh",
        background: "#072654",
        color: "#f8fafc",
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        padding: "24px 16px"
      }}
    >
      <div
        style={{
          maxWidth: 820,
          margin: "0 auto",
          background: "#ffffff",
          color: "#0f172a",
          borderRadius: 14,
          overflow: "hidden",
          boxShadow: "0 18px 45px rgba(2, 12, 36, 0.45)"
        }}
      >
        <div
          style={{
            background: "linear-gradient(135deg, #072654 0%, #0c2451 60%, #2b84ea 100%)",
            color: "#ffffff",
            padding: "20px 24px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12
          }}
        >
          <div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>
              🛡️ Urjitam Deal Shield — Terms &amp; Conditions
            </div>
            <div style={{ fontSize: 12.5, color: "#bfdbfe", marginTop: 3 }}>
              Official Deal Room Governance &amp; Project Observer Agreement • By Urjitam Group
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.close()}
            style={{
              background: "rgba(255,255,255,0.16)",
              border: "1px solid rgba(255,255,255,0.35)",
              color: "#ffffff",
              padding: "8px 14px",
              borderRadius: 8,
              fontSize: 12.5,
              fontWeight: 700,
              cursor: "pointer"
            }}
          >
            ✕ Close Window
          </button>
        </div>

        <div style={{ padding: "24px 28px", lineHeight: 1.7, fontSize: 14 }}>
          <div
            style={{
              background: "#eff6ff",
              border: "1px solid #bfdbfe",
              color: "#1e3a8a",
              padding: "12px 16px",
              borderRadius: 10,
              fontSize: 13,
              marginBottom: 20,
              fontWeight: 600
            }}
          >
            READ-ONLY GOVERNANCE DOCUMENT: Acceptance of these Terms &amp; Conditions by Party A and Party B binds all authorized participants in the Deal Room.
          </div>

          <h3 style={{ color: "#072654", marginBottom: 6 }}>1. Purpose &amp; Role of Urjitam Deal Shield</h3>
          <p style={{ marginBottom: 14 }}>
            Urjitam Deal Shield (UDS), operated by Urjitam Group, provides a timestamped, transparent digital workspace where Party A, Party B, and their authorized Members coordinate deal terms, milestones, documents, and confirmations. Urjitam Deal Shield acts strictly as an independent Project Observer and communication facilitator.
          </p>

          <h3 style={{ color: "#072654", marginBottom: 6 }}>2. Binding Record of Communication</h3>
          <p style={{ marginBottom: 14 }}>
            Every message, file attachment, support ticket, and acceptance action recorded inside the Deal Room carries a permanent, uneditable server timestamp. Both parties agree that written confirmations posted within the Deal Room serve as official project records.
          </p>

          <h3 style={{ color: "#072654", marginBottom: 6 }}>3. Mandatory Transparency</h3>
          <p style={{ marginBottom: 14 }}>
            Both parties agree to keep all deal-related updates, timeline revisions, scope changes, and concerns inside this Deal Room so Urjitam Deal Shield maintains complete visibility as Project Observer.
          </p>

          <h3 style={{ color: "#072654", marginBottom: 6 }}>4. Authorized Participants &amp; Access Control</h3>
          <p style={{ marginBottom: 14 }}>
            Only email addresses explicitly registered as Party A, Party B, authorized Members, or Urjitam Group Administrators may enter the Deal Room. Primary parties are responsible for any additional Members they authorize into the room.
          </p>

          <h3 style={{ color: "#072654", marginBottom: 6 }}>5. Confidentiality &amp; Non-Disclosure</h3>
          <p style={{ marginBottom: 14 }}>
            All commercial figures, technical documents, attachments, and discussions shared inside the Deal Room are strictly confidential and may not be shared outside the authorized participants except as required by applicable law.
          </p>

          <h3 style={{ color: "#072654", marginBottom: 6 }}>6. Dispute Escalation &amp; Support Tickets</h3>
          <p style={{ marginBottom: 14 }}>
            In the event of any delay, disagreement, or concern, either party may raise an official Support Ticket inside the Deal Room to notify the Urjitam Deal Shield team for structured mediation and review.
          </p>

          <h3 style={{ color: "#072654", marginBottom: 6 }}>7. Read-Only Backups &amp; Audit Integrity</h3>
          <p style={{ marginBottom: 14 }}>
            Transcript backups downloaded from the Deal Room are generated as locked, timestamped Read-Only records. Urjitam Group reserves the right to freeze a Deal Room into Read-Only mode during compliance review or upon deal completion.
          </p>

          <h3 style={{ color: "#072654", marginBottom: 6 }}>8. Governing Law</h3>
          <p style={{ marginBottom: 6 }}>
            These Terms &amp; Conditions are governed by the laws of India, with exclusive jurisdiction vested in the competent courts of Pune, Maharashtra, India.
          </p>
        </div>
      </div>
    </div>
  );
}
