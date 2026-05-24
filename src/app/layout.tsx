export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html suppressHydrationWarning>
      <body className="min-h-full bg-gray-50 text-gray-900">{children}</body>
    </html>
  );
}
