// === SECTION: NEW DEAL ROOM INTAKE & RAZORPAY CHECKOUT ===
"use client";
import { useEffect, useState } from "react";

const PRICING_TIERS = [
  { range: "Up to ₹350", fee: "₹49" },
  { range: "₹351 – ₹750", fee: "₹99" },
  { range: "₹751 – ₹1,500", fee: "₹125" },
  { range: "₹1,501 – ₹5,000", fee: "₹750" },
  { range: "₹5,001 – ₹8,500", fee: "₹1,000" },
  { range: "₹8,501 – ₹15,000", fee: "₹1,250" },
  { range: "₹15,001 – ₹45,000", fee: "₹3,500" },
  { range: "₹45,001 – ₹65,000", fee: "₹5,000" },
  { range: "₹65,001 – ₹1,00,000", fee: "₹7,500" },
  { range: "₹1,00,001 – ₹1,50,000", fee: "₹8,500" },
  { range: "₹1,50,001 – ₹1,75,000", fee: "₹9,500" },
  { range: "₹1,75,001 – ₹2,00,000", fee: "₹10,000" },
  { range: "Above ₹2,00,000", fee: "5% of Deal Value" }
];

export default function NewDealForm() {
  const [theme, setTheme] = useState("light");
  const [loading, setLoading] = useState(false);
  const [showSlabs, setShowSlabs] = useState(true);
  const [form, setForm] = useState({
    custName: "", custEmail: "", custPhone: "", custOrg: "", custCity: "",
    partyBName: "", partyBEmail: "", partyBPhone: "", partyBOrg: "", partyBCity: "",
    projectName: "", budget: "", promoCode: ""
  });

  useEffect(() => {
    const saved = localStorage.getItem("ds_theme_mode");
    if (saved === "light" || saved === "dark") setTheme(saved);
  }, []);

  const toggleTheme = (next) => {
    setTheme(next);
    localStorage.setItem("ds_theme_mode", next);
  };

  const isLight = theme === "light";

  // === SECTION: PROMO CODE & FEE TIER CALCULATION ===
  const normalizedPromo = form.promoCode.trim().toUpperCase();
  const isDowntownPromo = normalizedPromo === "DOWNTOWN";
  const isOneRupeePromo = normalizedPromo === "CHAVANNI";

  const budgetNum = Number(form.budget) || 0;
  let calculatedFee = 0;
  let activeTierIndex = -1;

  if (budgetNum > 0) {
    if (budgetNum <= 350) { calculatedFee = 49; activeTierIndex = 0; }
    else if (budgetNum <= 750) { calculatedFee = 99; activeTierIndex = 1; }
    else if (budgetNum <= 1500) { calculatedFee = 125; activeTierIndex = 2; }
    else if (budgetNum <= 5000) { calculatedFee = 750; activeTierIndex = 3; }
    else if (budgetNum <= 8500) { calculatedFee = 1000; activeTierIndex = 4; }
    else if (budgetNum <= 15000) { calculatedFee = 1250; activeTierIndex = 5; }
    else if (budgetNum <= 45000) { calculatedFee = 3500; activeTierIndex = 6; }
    else if (budgetNum <= 65000) { calculatedFee = 5000; activeTierIndex = 7; }
    else if (budgetNum <= 100000) { calculatedFee = 7500; activeTierIndex = 8; }
    else if (budgetNum <= 150000) { calculatedFee = 8500; activeTierIndex = 9; }
    else if (budgetNum <= 175000) { calculatedFee = 9500; activeTierIndex = 10; }
    else if (budgetNum <= 200000) { calculatedFee = 10000; activeTierIndex = 11; }
    else { calculatedFee = Math.round(budgetNum * 0.05); activeTierIndex = 12; }

    if (isDowntownPromo) calculatedFee = 0;
    else if (isOneRupeePromo) calculatedFee = 1;
  }
  // === SECTION: INSTANT RAZORPAY & ROOM CREATION HANDLER ===
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const cleanCustEmail = form.custEmail.trim().toLowerCase();
      if (cleanCustEmail) {
        localStorage.setItem("ds_verified_email", cleanCustEmail);
      }
      localStorage.setItem("ds_just_created_room", "1");

      const res = await fetch("/api/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_payment",
          ...form,
          promoCode: normalizedPromo,
          fee: calculatedFee,
          amount: calculatedFee
        })
      });
      const data = await res.json();
      if (data.bypass && data.room_url) {
        window.location.assign(data.room_url);
      } else if (data.payment_url) {
        window.location.assign(data.payment_url);
      } else {
        alert("Unable to initiate payment: " + (data.error || "Please verify details and try again."));
        setLoading(false);
      }
    } catch (err) {
      alert("Network error: " + err.message);
      setLoading(false);
    }
  };

  const update = (k, v) => setForm({ ...form, [k]: v });

  // === SECTION: RAZORPAY TRUST-BLUE THEME STYLES ===
  const FORM_STYLES = `
    * { box-sizing: border-box; }
    body { margin: 0; background: ${isLight ? "#eef3fb" : "#060e21"}; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; }
    .nd-page { min-height: 100vh; padding: 32px 16px; background: ${isLight ? "linear-gradient(180deg, #dbeafe 0%, #f1f5f9 45%, #e2e8f0 100%)" : "radial-gradient(circle at 50% 0%, #173b7a 0%, #07122b 58%, #040917 100%)"}; display: flex; align-items: flex-start; justify-content: center; }
    .nd-card { width: 100%; max-width: 610px; background: ${isLight ? "#ffffff" : "#0f1b38"}; color: ${isLight ? "#0f172a" : "#e2e8f0"}; border-radius: 20px; overflow: hidden; box-shadow: 0 24px 64px rgba(2, 8, 23, 0.35); border: 1px solid ${isLight ? "#cbd5e1" : "#23386b"}; }
    .nd-banner { background: linear-gradient(135deg, #0a1f44 0%, #1d4ed8 65%, #0284c7 100%); padding: 24px 28px; color: #ffffff; }
    .nd-badge { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #e0f2fe; background: rgba(255, 255, 255, 0.16); border: 1px solid rgba(255, 255, 255, 0.32); padding: 5px 12px; border-radius: 999px; }
    .nd-theme-btn { background: rgba(255, 255, 255, 0.16); border: 1px solid rgba(255, 255, 255, 0.3); color: #ffffff; padding: 6px 12px; border-radius: 9px; font-size: 12px; font-weight: 600; cursor: pointer; text-decoration: none; }
    .nd-body { padding: 26px 28px 30px; }
    .nd-section { background: ${isLight ? "#f8fafc" : "#0b142b"}; border: 1px solid ${isLight ? "#e2e8f0" : "#1e305e"}; border-radius: 14px; padding: 18px; margin-bottom: 18px; }
    .nd-section-head { display: flex; align-items: center; gap: 10px; margin: 0 0 14px 0; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 14.5px; font-weight: 700; color: ${isLight ? "#0f172a" : "#f1f5f9"}; }
    .nd-step-num { width: 24px; height: 24px; border-radius: 999px; background: #dbeafe; color: #1d4ed8; font-size: 12px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .nd-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    @media (max-width: 520px) { .nd-grid-2 { grid-template-columns: 1fr; } .nd-body, .nd-banner { padding: 20px; } }
    .nd-input { width: 100%; background: ${isLight ? "#ffffff" : "#081024"}; border: 1.5px solid ${isLight ? "#cbd5e1" : "#2c447a"}; color: ${isLight ? "#0f172a" : "#f8fafc"}; padding: 11px 13px; border-radius: 10px; font-size: 14px; outline: none; margin-bottom: 10px; }
    .nd-input:focus { border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2); }
    .nd-input::placeholder { color: ${isLight ? "#94a3b8" : "#64748b"}; }
    .nd-pricing-wrap { margin-top: 12px; border-radius: 11px; border: 1px solid ${isLight ? "#cbd8f5" : "#23386b"}; background: ${isLight ? "#ffffff" : "#081024"}; overflow: hidden; }
    .nd-pricing-toggle { width: 100%; padding: 10px 13px; background: ${isLight ? "#eff6ff" : "#111f42"}; border: none; color: ${isLight ? "#1e3a8a" : "#93c5fd"}; font-size: 12.5px; font-weight: 700; display: flex; justify-content: space-between; align-items: center; cursor: pointer; }
    .nd-pricing-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; background: ${isLight ? "#e2e8f0" : "#1e305e"}; border-top: 1px solid ${isLight ? "#e2e8f0" : "#1e305e"}; }
    @media (max-width: 480px) { .nd-pricing-grid { grid-template-columns: 1fr; } }
    .nd-tier-row { padding: 8px 12px; background: ${isLight ? "#ffffff" : "#081024"}; display: flex; justify-content: space-between; align-items: center; font-size: 12px; }
    .nd-tier-active { background: ${isLight ? "#dbeafe" : "#17326b"}; font-weight: 700; color: ${isLight ? "#1d4ed8" : "#93c5fd"}; }
    .nd-fee-box { padding: 14px 16px; border-radius: 12px; margin-bottom: 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .nd-fee-blue { background: ${isLight ? "#eff6ff" : "#13254c"}; border: 1.5px solid #3b82f6; color: ${isLight ? "#1e3a8a" : "#bfdbfe"}; }
    .nd-fee-promo { background: ${isLight ? "#ecfdf5" : "#0d2e26"}; border: 1.5px solid #10b981; color: ${isLight ? "#065f46" : "#a7f3d0"}; }
    .nd-submit { width: 100%; padding: 14px 18px; border: none; border-radius: 12px; font-size: 15px; font-weight: 700; color: #ffffff; cursor: pointer; }
    .nd-submit-blue { background: linear-gradient(135deg, #2563eb, #1d4ed8); box-shadow: 0 8px 22px rgba(37, 99, 235, 0.35); }
    .nd-submit-promo { background: linear-gradient(135deg, #059669, #047857); box-shadow: 0 8px 22px rgba(5, 150, 105, 0.3); }
    .nd-submit:disabled { opacity: 0.55; cursor: not-allowed; }
    .nd-footer-bar { margin-top: 18px; padding-top: 14px; border-top: 1px solid ${isLight ? "#e2e8f0" : "#1e305e"}; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; font-size: 11.5px; color: ${isLight ? "#64748b" : "#94a3b8"}; }
  `;
  // === SECTION: NEW DEAL ROOM FORM UI ===
  return (
    <>
      <style>{FORM_STYLES}</style>
      <div className="nd-page">
        <div className="nd-card">
          <div className="nd-banner">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span className="nd-badge">🛡️ URJITAM DEAL SHIELD</span>
              <div style={{ display: "flex", gap: 8 }}>
                <a href="/" className="nd-theme-btn">← Workspace</a>
                <button type="button" onClick={() => toggleTheme(isLight ? "dark" : "light")} className="nd-theme-btn">
                  {isLight ? "🌙 Dark" : "☀️ Light"}
                </button>
              </div>
            </div>
            <h1 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: "22px", fontWeight: 800, margin: "12px 0 6px 0", lineHeight: 1.25 }}>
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
                  <span>Project &amp; One-Time Protection Fee</span>
                </h4>
                <input required placeholder="Project Name / Scope" className="nd-input" onChange={(e) => update("projectName", e.target.value)} />
                <div className="nd-grid-2">
                  <input required type="number" min="1" placeholder="Project Budget (in ₹)" className="nd-input" style={{ marginBottom: 0 }} onChange={(e) => update("budget", e.target.value)} />
                  <input placeholder="Promo Code (Optional)" className="nd-input" style={{ marginBottom: 0, textTransform: "uppercase" }} value={form.promoCode} onChange={(e) => update("promoCode", e.target.value)} />
                </div>

                <div className="nd-pricing-wrap">
                  <button type="button" onClick={() => setShowSlabs(!showSlabs)} className="nd-pricing-toggle">
                    <span>📊 Deal Shield One-Time Protection Fee Slabs</span>
                    <span>{showSlabs ? "Hide ▲" : "View Rates ▼"}</span>
                  </button>
                  {showSlabs && (
                    <>
                      <div className="nd-pricing-grid">
                        {PRICING_TIERS.map((tier, idx) => (
                          <div key={tier.range} className={`nd-tier-row ${activeTierIndex === idx ? "nd-tier-active" : ""}`}>
                            <span>{tier.range}</span>
                            <strong>{tier.fee}</strong>
                          </div>
                        ))}
                      </div>
                      <div style={{ padding: "8px 12px", fontSize: "11px", color: isLight ? "#475569" : "#94a3b8", borderTop: `1px solid ${isLight ? "#e2e8f0" : "#1e305e"}`, lineHeight: 1.45 }}>
                        • One-time setup fee covers verified room access, encrypted file logs &amp; 15-day active protection.
                      </div>
                    </>
                  )}
                </div>
              </div>

              {budgetNum > 0 && (
                <div className={`nd-fee-box ${isDowntownPromo || isOneRupeePromo ? "nd-fee-promo" : "nd-fee-blue"}`}>
                  <div>
                    <div style={{ fontSize: "12.5px", fontWeight: 700 }}>
                      {isDowntownPromo
                        ? "Promo Applied (DOWNTOWN)"
                        : isOneRupeePromo
                        ? "Promo Applied (CHAVANNI)"
                        : "Urjitam Deal Shield Protection Fee"}
                    </div>
                    <div style={{ fontSize: "11.5px", opacity: 0.85, marginTop: "2px" }}>
                      {isDowntownPromo
                        ? "Free room access unlocked"
                        : isOneRupeePromo
                        ? "₹1 room access unlocked"
                        : `Based on ₹${budgetNum.toLocaleString("en-IN")} project scope`}
                    </div>
                  </div>
                  <div style={{ fontSize: "21px", fontWeight: 800 }}>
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
                  ? (isDowntownPromo ? "Launching Free Deal Room..." : "Opening Razorpay Checkout...")
                  : (isDowntownPromo
                    ? "Enter Deal Room Free (DOWNTOWN) →"
                    : isOneRupeePromo
                    ? "Proceed to ₹1 Payment (CHAVANNI) →"
                    : `Proceed to Secure Payment ${budgetNum > 0 ? `₹${calculatedFee.toLocaleString("en-IN")}` : ""} →`)}
              </button>
            </form>

            <div className="nd-footer-bar">
              <span>🔒 256-Bit Encrypted Room</span>
              <span>💳 Secured via Razorpay</span>
              <a href="/terms" target="_blank" rel="noreferrer" style={{ color: "#2563eb", fontWeight: 600, textDecoration: "none" }}>
                📜 Deal Terms &amp; Conditions
              </a>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
