// === SECTION: ROOT LAYOUT, PROFESSIONAL FONTS & COPY GUARD ===
export const metadata = {
  title: "Urjitam Deal Shield | Secure Project Room",
  description: "Transparency. Accountability. Better Deal Coordination by Urjitam Group."
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://googleapis.com" />
        <link rel="preconnect" href="https://gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://googleapis.com"
          rel="stylesheet"
        />
      </head>
      <body style={{ margin: 0, fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif", userSelect: "none", WebkitUserSelect: "none" }}>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              document.addEventListener('contextmenu', function(e) { e.preventDefault(); });
              document.addEventListener('keydown', function(e) {
                if (
                  e.key === 'F12' ||
                  (e.ctrlKey && e.shiftKey && ['I','J','C','K'].includes(e.key.toUpperCase())) ||
                  (e.ctrlKey && ['U','S'].includes(e.key.toUpperCase()))
                ) {
                  e.preventDefault();
                }
              });
            `
          }}
        />
        {children}
      </body>
    </html>
  );
}
