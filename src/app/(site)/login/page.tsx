import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { getBrand } from "@/lib/data/get-site-config";

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getBrand();
  return {
    title: "लॉगिन",
    description: `${brand.name} एडमिन लॉगिन।`,
    robots: { index: false, follow: false },
  };
}

export default function LoginPage() {
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6 py-10">
      <div className="flex flex-col gap-1.5 text-center">
        <h1 className="text-2xl font-bold text-text">लॉगिन</h1>
        <p className="text-sm text-text-muted">एडमिन और टीम सदस्यों के लिए।</p>
      </div>
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
