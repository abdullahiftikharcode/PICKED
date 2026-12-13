import { Suspense } from "react";
import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { SignupForm } from "@/components/forms/signup-form";

export const dynamic = "force-dynamic";

export default function SignupPage() {
	return (
		<AuthPageShell
			heading="Create your business account"
			subtitle="Set up your restaurant or local business to test ChatGPT, Gemini, and Perplexity, investigate rival listings with Olostep, and build your website Fix Kit."
		>
			<Suspense fallback={null}>
				<SignupForm />
			</Suspense>
		</AuthPageShell>
	);
}
