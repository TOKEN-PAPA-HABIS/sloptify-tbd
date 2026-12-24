import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Logo } from "@/components/logo";
import { ModeToggle } from "@/components/mode-toggle";
import { UserMenu } from "@/components/user-menu";
import { auth } from "@/services";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/sign-in");
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex h-11 shrink-0 items-center gap-1 border-b bg-card px-4">
        <Link
          href="/home"
          className="mr-auto rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Logo />
        </Link>
        <ModeToggle />
        <UserMenu name={session.user.name} email={session.user.email} />
      </header>
      {children}
    </div>
  );
}
