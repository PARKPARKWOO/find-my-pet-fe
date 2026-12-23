import { SessionBoundary } from "@/app/_components/auth/SessionBoundary";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SessionBoundary draft>{children}</SessionBoundary>;
}
