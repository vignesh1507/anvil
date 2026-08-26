import { redirect } from "next/navigation";

import { getSession } from "@/lib/auth/session";
import { AppHeader } from "@/components/dashboard/app-header";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  // Middleware already redirects, but re-checking here is what actually
  // guarantees no unauthenticated render ever happens.
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <>
      <AppHeader name={session.name} email={session.email} />
      <main className="flex-1">{children}</main>
    </>
  );
}
