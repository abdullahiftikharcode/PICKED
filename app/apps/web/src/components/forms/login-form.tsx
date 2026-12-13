"use client";

import {
	AuthFormChrome,
	formFieldClassName,
	formLabelClassName,
	formPrimaryButtonClassName,
} from "@/components/forms/auth-form-chrome";
import { PasswordField } from "@/components/forms/password-field";
import { useSafeSearchParams } from "@/lib/navigation/use-safe-search-params";
import { zodResolver } from "@hookform/resolvers/zod";
import {
	Button,
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
	Input,
	toast,
	useForm,
} from "@picked/ui";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { z } from "zod";

const formSchema = z.object({
	email: z.string().email("Enter a valid email address."),
	password: z.string().min(8, "Password must be at least 8 characters."),
});

export function LoginForm({
	className,
	...props
}: React.ComponentProps<"div"> & { showGoogle?: boolean }) {
	const searchParams = useSafeSearchParams();
	const [isLoading, setIsLoading] = useState(false);
	const rawNext = searchParams.get("next");
	const nextUrl = rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";

	const form = useForm<z.infer<typeof formSchema>>({
		resolver: zodResolver(formSchema),
		defaultValues: { email: "", password: "" },
	});

	async function onSubmit(values: z.infer<typeof formSchema>) {
		setIsLoading(true);
		try {
			const res = await fetch("/api/picked/auth", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ action: "signin", ...values }),
			});
			const data = (await res.json()) as { error?: string; redirectTo?: string };
			if (!res.ok) {
				toast.error(data.error ?? "Invalid email or password.");
				setIsLoading(false);
				return;
			}
			window.location.href = nextUrl || data.redirectTo || "/dashboard";
		} catch {
			toast.error("Could not sign in right now. Please try again.");
			setIsLoading(false);
		}
	}

	return (
		<AuthFormChrome
			switchText="New to PICKED?"
			switchLabel="Create a business account"
			switchHref="/signup"
			className={className}
			{...props}
		>
			<Form {...form}>
				<form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
					<FormField
						control={form.control}
						name="email"
						render={({ field }) => (
							<FormItem>
								<FormLabel className={formLabelClassName}>Email</FormLabel>
								<FormControl>
									<Input
										type="email"
										autoComplete="email"
										placeholder="owner@restaurant.pk"
										className={formFieldClassName}
										{...field}
									/>
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>
					<PasswordField control={form.control} name="password" />
					<div className="space-y-2.5 pt-1">
						<Button type="submit" disabled={isLoading} className={formPrimaryButtonClassName}>
							{isLoading ? <Loader2 className="size-4 animate-spin" /> : "Sign in to workspace"}
						</Button>
						<p className="text-center text-xs text-gray-500 dark:text-gray-400">
							Just judging the demo?{" "}
							<Link
								href="/dashboard"
								className="font-medium text-gray-800 underline decoration-gray-300 underline-offset-4 hover:text-gray-950 dark:text-gray-200"
							>
								Open live SMASH workspace
							</Link>
						</p>
					</div>
				</form>
			</Form>
		</AuthFormChrome>
	);
}
