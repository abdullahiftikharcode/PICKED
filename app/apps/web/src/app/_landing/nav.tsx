import Image from "next/image";
import { ButtonLink, Container, FOCUS, cx } from "./ui";

const LINKS = [
	{ href: "#how", label: "How it works" },
	{ href: "#olostep", label: "Olostep" },
	{ href: "#report", label: "Results" },
	{ href: "#demo", label: "Demo" },
];

export function SiteNav({
	repoUrl,
	signedIn = false,
}: {
	repoUrl: string;
	signedIn?: boolean;
}) {
	return (
		<header className="sticky top-0 z-50 border-stone-200 border-b bg-white/80 backdrop-blur-lg backdrop-saturate-150">
			<Container className="flex h-16 items-center justify-between gap-4">
				<div className="flex items-center gap-8">
					<a
						href="#top"
						className={cx(
							"-mx-1.5 flex h-11 items-center gap-2.5 rounded-lg px-1.5 text-gray-950",
							FOCUS,
						)}
					>
						<Image
							src="/logo.png"
							alt=""
							width={28}
							height={28}
							className="size-7 rounded-md"
							priority
						/>
						<span className="font-display font-semibold text-[1.0625rem] tracking-[-0.02em]">
							PICKED
						</span>
					</a>
					<nav aria-label="Main" className="max-md:hidden">
						<ul className="flex items-center gap-1">
							{LINKS.map((l) => (
								<li key={l.href}>
									<a
										href={l.href}
										className={cx(
											"rounded-full px-3 py-2 text-gray-600 text-sm transition-colors duration-150 hover:text-gray-950",
											FOCUS,
										)}
									>
										{l.label}
									</a>
								</li>
							))}
						</ul>
					</nav>
				</div>
				<div className="flex items-center gap-2.5">
					<ButtonLink
						href={repoUrl}
						variant="secondary"
						size="sm"
						className="max-md:hidden"
					>
						GitHub
					</ButtonLink>
					<ButtonLink
						href={signedIn ? "/overview" : "/login"}
						variant="secondary"
						size="sm"
						className="max-sm:hidden"
					>
						{signedIn ? "My workspace" : "Sign in"}
					</ButtonLink>
					<ButtonLink
						href="/demo/overview"
						size="sm"
						className="after:-inset-y-0.5 relative after:absolute after:inset-x-0 max-md:h-10"
					>
						<span className="md:hidden">See the report</span>
						<span className="max-md:hidden">See the SMASH report</span>
					</ButtonLink>
				</div>
			</Container>
		</header>
	);
}
