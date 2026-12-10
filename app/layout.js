export const metadata = {
  title: "Urjitam Deal Shield",
  description: "Protected Deal Room Workspace by Urjitam Group",
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://w3.org' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🛡️</text></svg>"
  }
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0 }}>{children}</body>
    </html>
  );
}
