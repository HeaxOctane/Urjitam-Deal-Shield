"use client";

export default function ReadOnlyTermsPage() {
  const CLAUSES = [
    {
      title: "1. Purpose and Role of UDS",
      body: "Urjitam Deal Shield (UDS) is a deal-monitoring and communication facilitation service designed to improve transparency, coordination and accountability between parties involved in a business transaction, project or order. UDS acts as an independent Project Observer, records mutually accepted terms and updates, helps clarify concerns, and provides friendly recommendations to support smooth execution. UDS is not a buyer, seller, contractor, supplier, payment guarantor, insurer, arbitrator or legal representative of either party."
    },
    {
      title: "2. Responsibilities of Both Parties",
      body: "Both parties must provide accurate information, disclose the complete project scope, cost, specifications, payment conditions and delivery commitments, honour accepted terms, share timely updates through the UDS deal room, keep UDS informed of important changes and cooperate to resolve concerns through mutual communication."
    },
    {
      title: "3. Digital Acceptance and Deal Activation",
      body: "Both parties must independently review and accept the applicable terms through their respective verified email accounts before the deal chat becomes active. UDS records the accepted version, party and timestamp. The chat remains locked until both parties accept the same version."
    },
    {
      title: "4. Changes to Deal Terms",
      body: "Any change to project scope, cost, specifications, payment conditions, delivery schedule or commitments must be reported to UDS. Revised terms will be presented to both parties, and both must independently accept the new version. The chat remains locked until both accept. Previous versions and acceptance records are retained; earlier acceptance does not apply to revised terms."
    },
    {
      title: "5. Project Scope and UDS Coverage",
      body: "UDS support is limited to the project details and declared project cost registered and accepted by both parties. Additional work, side agreements, undisclosed transactions or costs beyond the registered scope are not automatically covered. Any expansion or increase must be disclosed to UDS and accepted by both parties through revised terms before it is included in UDS coverage. Each party remains responsible for activities outside the registered scope."
    },
    {
      title: "6. Payments and UDS Professional Fees",
      body: "Payments between the parties are their own responsibility and must follow their mutually accepted payment arrangements. UDS does not hold, release, guarantee or insure transaction payments unless a separate written agreement expressly states otherwise. UDS professional fees are separate from the project cost and are non-refundable once paid, even if the deal is cancelled, discontinued or not completed. These fees are charged for UDS's facilitation and professional services, not for guaranteeing the deal outcome."
    },
    {
      title: "7. Quality, Delivery and Performance",
      body: "Each party is independently responsible for its own product or service quality, quantity, specifications, delivery, payments, promises and contractual commitments. UDS may review available records and help clarify concerns but does not guarantee either party's performance or the outcome of the transaction."
    },
    {
      title: "8. Concerns and Disputes",
      body: "Concerns should be reported through the UDS deal room. UDS may review recorded terms, messages and documents, arrange discussions or conferences, and provide recommendations to help the parties reach a mutual understanding. UDS does not impose decisions or act as a court or arbitrator. Both parties retain their legal rights and remedies."
    },
    {
      title: "9. Communication, Records and Confidentiality",
      body: "Important deal-related updates and commitments should be recorded through the UDS deal room. Both parties are responsible for the accuracy of information and documents they submit and must respect the confidentiality of information shared. UDS may retain deal terms, acceptance history, messages and relevant documents for service, monitoring and record-keeping purposes in accordance with its applicable privacy and data-handling policy."
    },
    {
      title: "10. Cancellation and Completion",
      body: "Either party may request cancellation of the deal. Cancellation will take effect only after the other party independently confirms the request. Until both confirmations are recorded, the deal remains active or may be temporarily paused under UDS procedures. Cancellation does not automatically remove outstanding obligations between the parties, and UDS professional fees remain non-refundable. Both parties should report completion and identify any pending payments, delivery or other obligations before the deal room is closed."
    },
    {
      title: "11. Limitation of Responsibility",
      body: "Each party remains responsible for its own decisions, actions, omissions, representations and contractual obligations. UDS is responsible for providing the facilitation services it has expressly agreed to provide, but does not accept responsibility for losses or disputes caused by either party's failure to perform, misrepresentation, non-payment, poor quality, delay or conduct. UDS's role is limited to the registered project details and declared cost. Nothing in these terms excludes liability that cannot legally be excluded under applicable law."
    },
    {
      title: "12. Agreement and Confirmation",
      body: "By selecting Accept & Confirm, each party confirms that they have read and understood these terms, had an opportunity to clarify concerns, agree to follow the UDS process, understand the limits of UDS coverage and the non-refundable professional fee, and are authorized to accept on their own behalf or for their represented business. Any revised terms require fresh acceptance from both parties."
    }
  ];

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      style={{
        minHeight: "100vh",
        background: "#f1f5f9",
        color: "#0f172a",
        padding: "24px 16px",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        userSelect: "none",
        position: "relative"
      }}
    >
      <img
        src="/deal-shield-logo.png"
        alt=""
        aria-hidden="true"
        style={{
          position: "fixed",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: "min(520px, 80vw)",
          opacity: 0.06,
          pointerEvents: "none",
          zIndex: 0
        }}
      />

      <div
        style={{
          maxWidth: 820,
          margin: "0 auto",
          background: "#ffffff",
          border: "1px solid #cbd5e1",
          borderRadius: 16,
          padding: "28px 32px",
          boxShadow: "0 12px 32px rgba(15, 23, 42, 0.08)",
          position: "relative",
          zIndex: 1
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, borderBottom: "2px solid #e2e8f0", paddingBottom: 16, marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <img src="/deal-shield-logo.png" alt="Urjitam Deal Shield" style={{ height: 48, objectFit: "contain" }} />
            <div>
              <span style={{ fontSize: 11, fontWeight: 800, color: "#1d4ed8", letterSpacing: "0.05em" }}>
                🔒 READ-ONLY OFFICIAL DOCUMENT
              </span>
              <h1 style={{ fontSize: 20, fontWeight: 800, color: "#0f172a" }}>
                URJITAM DEAL SHIELD (UDS) — Deal Terms &amp; Conditions
              </h1>
              <div style={{ fontSize: 12.5, color: "#475569", fontWeight: 600 }}>By Urjitam Group</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            style={{
              background: "#1e3a8a",
              color: "#ffffff",
              border: "none",
              borderRadius: 9,
              padding: "9px 14px",
              fontSize: 12.5,
              fontWeight: 700,
              cursor: "pointer"
            }}
          >
            🖨️ Print / Save PDF
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {CLAUSES.map((c) => (
            <div key={c.title} style={{ lineHeight: 1.65 }}>
              <h2 style={{ fontSize: 14.5, fontWeight: 800, color: "#1e3a8a", marginBottom: 4 }}>{c.title}</h2>
              <p style={{ fontSize: 13.5, color: "#334155" }}>{c.body}</p>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 26, paddingTop: 16, borderTop: "2px solid #e2e8f0", textAlign: "center" }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a" }}>URJITAM DEAL SHIELD (UDS)</div>
          <div style={{ fontSize: 12.5, fontWeight: 600, color: "#475569" }}>By Urjitam Group</div>
          <div style={{ fontSize: 12, fontStyle: "italic", color: "#1d4ed8", marginTop: 4 }}>
            Transparency. Accountability. Better Deal Coordination.
          </div>
        </div>
      </div>
    </div>
  );
}
