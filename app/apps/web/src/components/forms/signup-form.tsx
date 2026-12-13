"use client";

import {
	AuthFormChrome,
	formFieldClassName,
	formLabelClassName,
	formPrimaryButtonClassName,
} from "@/components/forms/auth-form-chrome";
import { PasswordField } from "@/components/forms/password-field";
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
	name: z.string().min(2, "Enter your full name."),
	email: z.string().email("Enter a valid email address."),
	password: z.string().min(8, "Password must be at least 8 characters."),
	businessName: z.string().optional(),
	websiteUrl: z.string().optional(),
	city: z.string().optional(),
});

export function SignupForm({
	className,
	...props
}: React.ComponentProps<"div"> & { showGoogle?: boolean }) {
	const [isLoading, setIsLoading] = useState(false);

	const form = useForm<z.infer<typeof formSchema>>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			name: "",
			email: "",
			password: "",
			businessName: "",
			websiteUrl: "",
			city: "",
		},
	});

	async function onSubmit(values: z.infer<typeof formSchema>) {
		setIsLoading(true);
		try {
			const res = await fetch("/api/picked/auth", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ action: "signup", ...values }),
			});
			const data = (await res.json()) as { error?: string; redirectTo?: string };
			if (!res.ok) {
				toast.error(data.error ?? "Could not create account.");
				setIsLoading(false);
				return;
			}
			window.location.href = data.redirectTo ?? "/monitoring#business-setup";
		} catch {
			toast.error("Could not create account right now. Please try again.");
			setIsLoading(false);
		}
	}

	return (
		<AuthFormChrome
			switchText="Already have an account?"
			switchLabel="Sign in"
			switchHref="/login"
			className={className}
			{...props}
		>
			<Form {...form}>
				<form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
					<FormField
						control={form.control}
						name="name"
						render={({ field }) => (
							<FormItem>
								<FormLabel className={formLabelClassName}>Your name</FormLabel>
								<FormControl>
									<Input
										autoComplete="name"
										placeholder="Zainab Tariq"
										className={formFieldClassName}
										{...field}
									/>
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>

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

					<PasswordField control={form.control} name="password" autoComplete="new-password" />

					<div className="space-y-3 border-t border-gray-100 pt-4 dark:border-white/10">
						<p className="text-xs font-medium text-gray-500 dark:text-gray-400">
							Business to audit (optional, you can configure later)
						</p>
						<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
							<FormField
								control={form.control}
								name="businessName"
								render={({ field }) => (
									<FormItem>
										<FormLabel className={formLabelClassName}>Business name</FormLabel>
										<FormControl>
											<Input
												placeholder="e.g. Zoro Burger"
												className={formFieldClassName}
												{...field}
											/>
										</FormControl>
									</FormItem>
								)}
							/>
							<FormField
								control={form.control}
								name="city"
								render={({ field }) => (
									<FormItem>
										<FormLabel className={formLabelClassName}>City</FormLabel>
										<FormControl>
											<Input
												placeholder="Lahore"
												className={formFieldClassName}
												{...field}
											/>
										</FormControl>
									</FormItem>
								)}
							/>
						</div>
						<FormField
							control={form.control}
							name="websiteUrl"
							render={({ field }) => (
								<FormItem>
									<FormLabel className={formLabelClassName}>Website URL</FormLabel>
									<FormControl>
										<Input
											placeholder="https://yourbusiness.pk"
											className={formFieldClassName}
											{...field}
										/>
									</FormControl>
								</FormItem>
							)}
						/>
					</div>

					<div className="space-y-2.5 pt-1">
						<Button type="submit" disabled={isLoading} className={formPrimaryButtonClassName}>
							{isLoading ? <Loader2 className="size-4 animate-spin" /> : "Create account and set up audit"}
						</Button>
						<p className="text-center text-xs text-gray-500 dark:text-gray-400">
							Want to see an existing run first?{" "}
							<Link
								href="/demo/overview"
								className="font-medium text-gray-800 underline decoration-gray-300 underline-offset-4 hover:text-gray-950 dark:text-gray-200"
							>
								Explore SMASH demo
							</Link>
						</p>
					</div>
				</form>
			</Form>
		</AuthFormChrome>
	);
}
