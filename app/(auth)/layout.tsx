export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(217,194,154,0.24),transparent_32%),radial-gradient(circle_at_bottom_right,rgba(15,92,91,0.14),transparent_28%),linear-gradient(180deg,#f7f3eb_0%,#f8faf8_100%)]">
      {children}
    </div>
  );
}
