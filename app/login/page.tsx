import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center p-5 noise">
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
