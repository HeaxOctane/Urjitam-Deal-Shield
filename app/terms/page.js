// === SECTION: TERMS PAGE COMPONENT & RAZORPAY THEME ===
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

  const TERMS_STYLES = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: ${isLight ? "#f4f7fc" : "#070f24"}; color: ${isLight ? "#0f172a" : "#e2e8f0"}; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; line-height: 1.65; }
    .tc-header { background: linear-gradient(135deg, #0a1f44 0%, #1d4ed8 65%, #0284c7 100%); color: #ffffff; padding: 16px 24px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; box-shadow: 0 8px 24px rgba(2, 8, 23, 0.35); }
    .tc-pill { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #e0f2fe; background: rgba(255, 255, 255, 0.16); border: 1px solid rgba(255, 255, 255, 0.32); padding: 5px 12px; border-radius: 999px; }
    .tc-card { background: ${isLight ? "#ffffff" : "#0f1b38"}; border: 1px solid ${isLight ? "#cbd8f5" : "#23386b"}; border-radius: 18px; padding: 30px; box-shadow: ${isLight ? "0 12px 32px rgba(15, 23, 42, 0.06)" : "0 16px 40px rgba(2, 6, 23, 0.5)"}; }
    .tc-btn { background: rgba(255, 255, 255, 0.15); border: 1px solid rgba(255, 255, 255, 0.28); color: #ffffff; padding: 8px 14px; border-radius: 10px; font-size: 13px; font-weight: 600; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; }
    .tc-btn:hover { background: rgba(255, 255, 255, 0.26); }
    @media print { .no-print { display: none !important; } body { background: #ffffff !important; color: #0f172a !important; } .tc-card { box-shadow: none !important; border: none !important; padding: 0 !important; } }
  `;

  return (
    <>
      <style>{TERMS_STYLES}</style>
      <div style={{ minHeight: "100vh", paddingBottom: 44 }}>
        <div className="tc-header no-print">
          <div>
            <span className="tc-pill">🛡️ URJITAM DEAL SHIELD</span>
            <h1 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 20, fontWeight: 800, marginTop: 6 }}>
              Deal Terms &amp; Conditions
            </h1>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" onClick={() => window.print()} className="tc-btn">📄 Download / Print PDF</button>
            <button type="button" onClick={() => toggleTheme(isLight ? "dark" : "light")} className="tc-btn">{isLight ? "🌙 Dark" : "☀️ Light"}</button>
            <a href="/" className="tc-btn">← Back to Deal Shield</a>
          </div>
        </div>

        <div style={{ maxWidth: 860, margin: "28px auto", padding: "0 18px" }}>
          <div className="tc-card">
            <div style={{ borderBottom: "1.5px solid " + (isLight ? "#cbd8f5" : "#23386b"), paddingBottom: 18, marginBottom: 22 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#2563eb", letterSpacing: "0.05em", textTransform: "uppercase" }}>
                URJITAM DEAL SHIELD (UDS) • By Urjitam Group
              </div>
              <h2 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 23, fontWeight: 800, marginTop: 4 }}>
                Deal Terms &amp; Conditions
              </h2>
              <p style={{ fontSize: 13.5, color: isLight ? "#475569" : "#94a3b8", marginTop: 4, fontStyle: "italic" }}>
                Transparency. Accountability. Better Deal Coordination.
              </p>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {OFFICIAL_CLAUSES.map((c) => (
                <div key={c.title} style={{ paddingBottom: 16, borderBottom: "1px solid " + (isLight ? "#e2e8f0" : "#1e305e") }}>
                  <h3 style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: 15.5, fontWeight: 700, color: isLight ? "#0a1f44" : "#93c5fd", marginBottom: 6 }}>
                    {c.title}
                  </h3>
                  <p style={{ fontSize: 14, color: isLight ? "#334155" : "#cbd5e1" }}>{c.body}</p>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 24, paddingTop: 14, fontSize: 12.5, color: isLight ? "#64748b" : "#94a3b8", textAlign: "center" }}>
              <strong>URJITAM DEAL SHIELD (UDS)</strong> • By Urjitam Group • Transparency. Accountability. Better Deal Coordination.
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
