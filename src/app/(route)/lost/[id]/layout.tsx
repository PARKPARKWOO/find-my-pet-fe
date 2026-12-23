import { ViewerBoundary } from "@/app/_components/auth/SessionBoundary";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ViewerBoundary><div className="mx-auto w-full max-w-[800px]">{children}</div></ViewerBoundary>;
}
