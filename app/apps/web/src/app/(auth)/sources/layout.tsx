import { redirectInLocalMode } from "@/lib/picked/local-redirect";

export const dynamic = "force-dynamic";

export default function LocalModeRedirectLayout({
	children,
}: { children: React.ReactNode }) {
	redirectInLocalMode("/why-you-lost");
	return children;
}
