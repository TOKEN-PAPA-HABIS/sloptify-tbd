import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { AuthSwitch } from "@/components/auth/auth-switch";
import { BrandPanel } from "@/components/auth/brand-panel";
import { LanguagePicker } from "@/components/language-picker";
import { auth } from "@/services";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (session) {
    redirect("/home");
  }

  return (
    <div className="flex min-h-svh flex-col lg:grid lg:h-svh lg:grid-cols-2">
      <BrandPanel />
      <div className="flex flex-1 flex-col lg:overflow-y-auto">
        <div className="flex items-center justify-end gap-4 px-10 pt-8.5 max-lg:hidden">
          <LanguagePicker />
          <AuthSwitch />
        </div>
        <main className="flex flex-1 flex-col px-6 py-7 lg:items-center lg:justify-center">
          <div className="w-full lg:max-w-80">{children}</div>
        </main>
        <footer className="flex justify-center px-6 pb-10">
          <AuthSwitch className="lg:hidden" />
          <p className="text-2xs text-subtle-foreground max-lg:hidden">© 2026 Visora</p>
        </footer>
      </div>
    </div>
  );
}
