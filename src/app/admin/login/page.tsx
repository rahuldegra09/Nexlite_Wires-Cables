
import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import AuthForm from "@/components/admin/auth-layout";

type LoginSearchParams = Promise<
  Record<string, string | string[] | undefined>
>;

async function LoginContent({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  const [{ error }, session] = await Promise.all([
    searchParams,
    auth.api.getSession({ headers: await headers() }),
  ]);
  const accessDenied = error === "access-denied";

  if (session && !session.user.disabled && !accessDenied) {
    redirect("/admin/dashboard");
  }

  return <AuthForm accessDenied={accessDenied} />;
}

export default function AdminLoginPage({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  return (
    <Suspense
      fallback={
        <main className="admin-auth min-h-screen flex items-center justify-center">
          <p className="text-gray-500">Loading secure login...</p>
        </main>
      }
    >
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
