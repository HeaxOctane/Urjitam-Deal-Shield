"use client";
import { useState } from "react";

const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzCx59IoROBg2kkfZO37D-Cb6BGy2SuLq_CDbQsMhR4eajH45lNoVMHgsDveQFYISPWAA/exec/api/pay";

export default function NewDealForm() {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    custName: "", custEmail: "", custPhone: "", custOrg: "", custCity: "",
    partyBName: "", partyBEmail: "", partyBPhone: "", partyBOrg: "", partyBCity: "",
    projectName: "", budget: ""
  });

  const budgetNum = Number(form.budget) || 0;
  let calculatedFee = 500;
  if (budgetNum > 50000) calculatedFee = 3000;
  else if (budgetNum > 10000) calculatedFee = 1500;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ action: "create_payment", ...form })
      });
      const data = await res.json();
      if (data.payment_url) {
        window.location.href = data.payment_url;
      } else {
        alert("Razorpay Error: " + JSON.stringify(data));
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

        {budgetNum > 0 && (
          <div style={{ padding: 12, background: "#eef6ff", border: "1px solid #b6d4fe", borderRadius: 6, marginBottom: 14, fontWeight: "bold" }}>
            Urjitam Deal Shield Fee: ₹{calculatedFee}
          </div>
        )}

        <button disabled={loading} type="submit"
          style={{ width: "100%", padding: 14, background: "#0070f3", color: "#fff", fontSize: 16, fontWeight: "bold", border: "none", borderRadius: 6, cursor: "pointer" }}>
          {loading ? "Generating Razorpay Payment..." : `Proceed to Pay ₹${budgetNum > 0 ? calculatedFee : ""}`}
        </button>
      </form>
    </div>
  );
}
