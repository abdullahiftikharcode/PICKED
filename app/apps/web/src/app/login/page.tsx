import { Suspense } from "react";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { LoginForm } from "@/components/forms/login-form";

export const dynamic = "force-dynamic";

export default function LoginPage() {
	return (
		<AuthPageShell
			heading="Sign in to your workspace"
			subtitle="Pick up your saved AI discovery audits, Olostep evidence, and weekly WhatsApp monitoring."
		>
			<Suspense fallback={null}>
				<LoginForm />
			</Suspense>
		</AuthPageShell>
	);
}
