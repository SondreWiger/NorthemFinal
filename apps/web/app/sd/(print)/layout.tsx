// Print pages: no app chrome, white paper.
export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return <div className="print">{children}</div>;
}
