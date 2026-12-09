"use client";
import { useState } from "react";

export default function NewDealForm() {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    custName: "", custEmail: "", custPhone: "", custOrg: "", custCity: "",
    partyBName: "", partyBEmail: "", partyBPhone: "", partyBOrg: "", partyBCity: "",
    projectName: "", budget: "", promoCode: ""
  });

    const normalizedPromo = form.promoCode.trim().toUpperCase();
  const isDowntownPromo = normalizedPromo === "DOWNTOWN";
  const isOneRupeePromo = normalizedPromo === "CHAVANNI";

  // EDIT YOUR PRICE TIERS HERE
  const budgetNum = Number(form.budget) || 0;
  let calculatedFee = 0;
  if (budgetNum > 0) {
    if (isDowntownPromo) calculatedFee = 0;
    else if (isOneRupeePromo) calculatedFee = 1;
    else if (budgetNum <= 200) calculatedFee = 49;
    else if (budgetNum <= 500) calculatedFee = 99;
    else if (budgetNum <= 2500) calculatedFee = 499;
    else if (budgetNum <= 7500) calculatedFee = 1199;
    else if (budgetNum <= 12500) calculatedFee = 1499;
    else if (budgetNum <= 17500) calculatedFee = 1799;
    else if (budgetNum <= 22500) calculatedFee = 1999;
    else if (budgetNum <= 35000) calculatedFee = 2199;
    else if (budgetNum <= 75000) calculatedFee = 2499;
    else if (budgetNum <= 125000) calculatedFee = 2999;
    else if (budgetNum <= 250000) calculatedFee = 4999;
    else calculatedFee = Math.round(budgetNum * 0.02);
  }

   const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_payment",
          ...form,
          fee: calculatedFee,
          amount: calculatedFee,
        }),
      });
      const data = await res.json();
      if (data.bypass && data.room_url) {
        window.location.href = data.room_url;
      } else if (data.payment_url) {
        window.location.href = data.payment_url;
      } else {
        alert("Server Error: " + JSON.stringify(data));
        setLoading(false);
      }
    } catch (err) {
      alert("Network error: " + err.message);
      setLoading(false);
    }
  };
  };

  const update = (k, v) => setForm({ ...form, [k]: v });

  const FORM_STYLES = `
    * { box-sizing: border-box; }
    body { margin: 0; background: #060e21; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .nd-page { min-height: 100vh; padding: 36px 16px; background: radial-gradient(circle at 50% 0%, #173b7a 0%, #07122b 58%, #040917 100%); display: flex; align-items: flex-start; justify-content: center; }
    .nd-card { width: 100%; max-width: 600px; background: #ffffff; color: #0f172a; border-radius: 20px; overflow: hidden; box-shadow: 0 28px 70px rgba(2, 8, 23, 0.78); border: 1px solid rgba(147, 197, 253, 0.35); }
    .nd-banner { background: linear-gradient(135deg, #0b2254 0%, #1d4ed8 65%, #0284c7 100%); padding: 26px 30px; color: #ffffff; }
    .nd-badge { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #e0f2fe; background: rgba(255, 255, 255, 0.16); border: 1px solid rgba(255, 255, 255, 0.32); padding: 5px 12px; border-radius: 999px; }
    .nd-body { padding: 26px 30px 30px; background: #ffffff; }
    .nd-section { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 18px; margin-bottom: 18px; }
    .nd-section-head { display: flex; align-items: center; gap: 10px; margin: 0 0 14px 0; font-size: 14px; font-weight: 700; color: #0f172a; }
    .nd-step-num { width: 24px; height: 24px; border-radius: 999px; background: #dbeafe; color: #1d4ed8; font-size: 12px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .nd-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    @media (max-width: 520px) { .nd-grid-2 { grid-template-columns: 1fr; } .nd-body, .nd-banner { padding: 20px; } }
    .nd-input { width: 100%; background: #ffffff; border: 1.5px solid #cbd5e1; color: #0f172a; padding: 11px 13px; border-radius: 10px; font-size: 14px; outline: none; margin-bottom: 10px; transition: border-color 0.2s, box-shadow 0.2s; }
    .nd-input:focus { border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15); }
    .nd-input::placeholder { color: #94a3b8; }
    .nd-fee-box { padding: 14px 16px; border-radius: 12px; margin-bottom: 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .nd-fee-blue { background: #eff6ff; border: 1.5px solid #93c5fd; color: #1e3a8a; }
    .nd-fee-promo { background: #ecfdf5; border: 1.5px solid #6ee7b7; color: #065f46; }
    .nd-submit { width: 100%; padding: 14px 18px; border: none; border-radius: 12px; font-size: 15px; font-weight: 700; color: #ffffff; cursor: pointer; transition: opacity 0.2s, transform 0.1s; }
    .nd-submit-blue { background: linear-gradient(135deg, #2563eb, #1d4ed8); box-shadow: 0 8px 22px rgba(37, 99, 235, 0.35); }
    .nd-submit-promo { background: linear-gradient(135deg, #059669, #047857); box-shadow: 0 8px 22px rgba(5, 150, 105, 0.3); }
    .nd-submit:hover { opacity: 0.94; }
    .nd-submit:disabled { opacity: 0.55; cursor: not-allowed; box-shadow: none; }
    .nd-footer-bar { margin-top: 18px; padding-top: 14px; border-top: 1px solid #e2e8f0; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; font-size: 11px; color: #64748b; }
  `;
  return (
    <>
      <style>{FORM_STYLES}</style>
      <div className="nd-page">
        <div className="nd-card">
          <div className="nd-banner">
            <span className="nd-badge">🛡️ Urjitam Deal Shield</span>
            <h1 style={{ fontSize: "22px", fontWeight: 700, margin: "12px 0 6px 0", lineHeight: 1.25 }}>
              Start a Protected Deal Room
            </h1>
            <p style={{ fontSize: "13px", color: "#dbeafe", margin: 0, lineHeight: 1.45 }}>
              Create an encrypted, verified deal room with tamper-proof chat logs and file records for both parties.
            </p>
          </div>

          <div className="nd-body">
            <form onSubmit={handleSubmit}>
              <div className="nd-section">
                <h4 className="nd-section-head">
                  <span className="nd-step-num">1</span>
                  <span>Your Details (Customer / Party A)</span>
                </h4>
                <input required placeholder="Full Name" className="nd-input" onChange={(e) => update("custName", e.target.value)} />
                <div className="nd-grid-2">
                  <input required type="email" placeholder="Email ID (for room access)" className="nd-input" onChange={(e) => update("custEmail", e.target.value)} />
                  <input required placeholder="Contact Number" className="nd-input" onChange={(e) => update("custPhone", e.target.value)} />
                </div>
                <div className="nd-grid-2">
                  <input required placeholder="Organization Name" className="nd-input" style={{ marginBottom: 0 }} onChange={(e) => update("custOrg", e.target.value)} />
                  <input required placeholder="City" className="nd-input" style={{ marginBottom: 0 }} onChange={(e) => update("custCity", e.target.value)} />
                </div>
              </div>

              <div className="nd-section">
                <h4 className="nd-section-head">
                  <span className="nd-step-num">2</span>
                  <span>Party B Details (Counterparty)</span>
                </h4>
                <input required placeholder="Party B Full Name" className="nd-input" onChange={(e) => update("partyBName", e.target.value)} />
                <div className="nd-grid-2">
                  <input required type="email" placeholder="Party B Email ID" className="nd-input" onChange={(e) => update("partyBEmail", e.target.value)} />
                  <input required placeholder="Party B Contact Number" className="nd-input" onChange={(e) => update("partyBPhone", e.target.value)} />
                </div>
                <div className="nd-grid-2">
                  <input required placeholder="Party B Organization Name" className="nd-input" style={{ marginBottom: 0 }} onChange={(e) => update("partyBOrg", e.target.value)} />
                  <input required placeholder="Party B City" className="nd-input" style={{ marginBottom: 0 }} onChange={(e) => update("partyBCity", e.target.value)} />
                </div>
              </div>

              <div className="nd-section">
                <h4 className="nd-section-head">
                  <span className="nd-step-num">3</span>
                  <span>Project &amp; Protection Fee</span>
                </h4>
                <input required placeholder="Project Name / Scope" className="nd-input" onChange={(e) => update("projectName", e.target.value)} />
                <div className="nd-grid-2">
                  <input required type="number" placeholder="Project Budget (in ₹)" className="nd-input" style={{ marginBottom: 0 }} onChange={(e) => update("budget", e.target.value)} />
                  <input placeholder="Promo Code (Optional)" className="nd-input" style={{ marginBottom: 0, textTransform: "uppercase" }} value={form.promoCode} onChange={(e) => update("promoCode", e.target.value)} />
                </div>
              </div>

              {budgetNum > 0 && (
               <div className={`nd-fee-box ${isDowntownPromo || isOneRupeePromo ? "nd-fee-promo" : "nd-fee-blue"}`}>
                  <div>
                    <div style={{ fontSize: "12px", fontWeight: 600, opacity: 0.85 }}>
                      {isDowntownPromo
                        ? "Promo Applied (DOWNTOWN)"
                        : isOneRupeePromo
                        ? "Promo Applied (CHAVANNI)"
                        : "Urjitam Deal Shield Protection Fee"}
                    </div>
                   <div style={{ fontSize: "11px", opacity: 0.75, marginTop: "2px" }}>
                      {isDowntownPromo
                        ? "Free test room access unlocked"
                        : isOneRupeePromo
                        ? "₹1 trial payment unlocked"
                        : `Based on ₹${budgetNum.toLocaleString("en-IN")} project scope`}
                    </div>
                  </div>
                  <div style={{ fontSize: "20px", fontWeight: 800 }}>
                    {isDowntownPromo ? "₹0" : `₹${calculatedFee.toLocaleString("en-IN")}`}
                  </div>
                </div>
              )}
             <button
                disabled={loading}
                type="submit"
                className={`nd-submit ${isDowntownPromo || isOneRupeePromo ? "nd-submit-promo" : "nd-submit-blue"}`}
              >
                {loading
                  ? (isDowntownPromo ? "Creating Free Test Room..." : "Connecting to Razorpay...")
                  : (isDowntownPromo
                    ? "Enter Deal Room Free (DOWNTOWN) →"
                    : `Proceed to Secure Payment ${budgetNum > 0 ? `₹${calculatedFee.toLocaleString("en-IN")}` : ""} →`)}
              </button>
            </form>

            <div className="nd-footer-bar">
              <span>🔒 256-Bit Encrypted Room</span>
              <span>💳 Secured via Razorpay</span>
              <span>🛡️ Verified by Urjitam</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
