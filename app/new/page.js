"use client";
import { useState } from "react";

export default function NewDealForm() {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    custName: "", custEmail: "", custPhone: "", custOrg: "", custCity: "",
    partyBName: "", partyBEmail: "", partyBPhone: "", partyBOrg: "", partyBCity: "",
    projectName: "", budget: "", promoCode: ""
  });

  const isDowntownPromo = form.promoCode.trim().toUpperCase() === "DOWNTOWN";

  // EDIT YOUR PRICE TIERS HERE
  const budgetNum = Number(form.budget) || 0;
  let calculatedFee = 0;
  if (budgetNum > 0) {
    if (isDowntownPromo) calculatedFee = 0;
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
        body: JSON.stringify({ action: "create_payment", ...form })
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

  const update = (k, v) => setForm({ ...form, [k]: v });
  const inputStyle = { width: "100%", padding: 10, marginBottom: 10, border: "1px solid #ccc", borderRadius: 4, boxSizing: "border-box" };

  return (
    <div style={{ maxWidth: 550, margin: "30px auto", background: "#fff", padding: 24, borderRadius: 8, border: "1px solid #ddd", fontFamily: "sans-serif" }}>
      <h2 style={{ marginTop: 0 }}>🛡️ Urjitam Deal Shield — Start New Deal</h2>
      <form onSubmit={handleSubmit}>
        <h4>1. Your Details (Customer)</h4>
        <input required placeholder="Full Name" style={inputStyle} onChange={(e) => update("custName", e.target.value)} />
        <input required type="email" placeholder="Email ID" style={inputStyle} onChange={(e) => update("custEmail", e.target.value)} />
        <input required placeholder="Contact Number" style={inputStyle} onChange={(e) => update("custPhone", e.target.value)} />
        <input required placeholder="Organization Name" style={inputStyle} onChange={(e) => update("custOrg", e.target.value)} />
        <input required placeholder="City" style={inputStyle} onChange={(e) => update("custCity", e.target.value)} />

        <h4>2. Party B Details</h4>
        <input required placeholder="Party B Full Name" style={inputStyle} onChange={(e) => update("partyBName", e.target.value)} />
        <input required type="email" placeholder="Party B Email ID" style={inputStyle} onChange={(e) => update("partyBEmail", e.target.value)} />
        <input required placeholder="Party B Contact Number" style={inputStyle} onChange={(e) => update("partyBPhone", e.target.value)} />
        <input required placeholder="Party B Organization Name" style={inputStyle} onChange={(e) => update("partyBOrg", e.target.value)} />
        <input required placeholder="Party B City" style={inputStyle} onChange={(e) => update("partyBCity", e.target.value)} />

        <h4>3. Project & Fee Calculation</h4>
        <input required placeholder="Project Name / Scope" style={inputStyle} onChange={(e) => update("projectName", e.target.value)} />
        <input required type="number" placeholder="Project Cost / Budget (in ₹)" style={inputStyle} onChange={(e) => update("budget", e.target.value)} />
        <input placeholder="Promo / Access Code (Optional)" style={{ ...inputStyle, textTransform: "uppercase" }} value={form.promoCode} onChange={(e) => update("promoCode", e.target.value)} />

        {budgetNum > 0 && (
          <div style={{ padding: 12, background: isDowntownPromo ? "#ecfdf5" : "#eef6ff", border: isDowntownPromo ? "1px solid #6ee7b7" : "1px solid #b6d4fe", borderRadius: 6, marginBottom: 14, fontWeight: "bold", color: isDowntownPromo ? "#065f46" : "#000" }}>
            {isDowntownPromo
              ? "✅ Promo Applied (DOWNTOWN): ₹0 — Free Test Access"
              : `Urjitam Deal Shield Fee: ₹${calculatedFee}`}
          </div>
        )}

        <button disabled={loading} type="submit"
          style={{ width: "100%", padding: 14, background: isDowntownPromo ? "#059669" : "#0070f3", color: "#fff", fontSize: 16, fontWeight: "bold", border: "none", borderRadius: 6, cursor: "pointer" }}>
          {loading
            ? (isDowntownPromo ? "Creating Free Test Room..." : "Generating Razorpay Payment...")
            : (isDowntownPromo ? "Enter Deal Room Free (DOWNTOWN)" : `Proceed to Pay ₹${budgetNum > 0 ? calculatedFee : ""}`)}
        </button>
      </form>
    </div>
  );
}
