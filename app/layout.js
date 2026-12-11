import "./globals.css";

export const metadata = {
  title: "Urjitam Deal Shield | Protected B2B Deal Rooms",
  description: "Encrypted, timestamped deal rooms with verified party records and audit transcripts."
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1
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
      <body style={{ margin: 0, padding: 0, WebkitFontSmoothing: "antialiased" }}>
        {children}
      </body>
    </html>
  );
}
