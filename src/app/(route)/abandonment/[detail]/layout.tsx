export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full flex justify-center">
      <div className="w-full max-w-[800px]">{children}</div>
    </div>
  );
}
