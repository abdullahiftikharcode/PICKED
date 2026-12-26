import "../styles/globals.css";
import { appIcons } from "@/lib/app-metadata";
import { Toaster } from "@picked/ui";
import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import { Bricolage_Grotesque, Geist } from "next/font/google";

export const metadata: Metadata = {
	metadataBase: new URL(
		process.env.NEXT_PUBLIC_APP_URL ?? "https://d27v0wcyl0feqn.cloudfront.net",
	),
	title: "PICKED — Does AI pick your business?",
	description:
		"See whether ChatGPT, Gemini, and Perplexity recommend your business, why rivals win via Olostep, and where customers get stuck.",
	openGraph: {
		type: "website",
		url: "/",
		siteName: "PICKED",
		title: "PICKED — Does AI pick your business?",
		description:
			"See whether ChatGPT, Gemini, and Perplexity recommend your business, why rivals win via Olostep, and where customers get stuck.",
		images: [
			{
				url: "/opengraph-image.png",
				width: 1200,
				height: 630,
				alt: "PICKED — Does AI pick your business?",
				type: "image/png",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "PICKED — Does AI pick your business?",
		description:
			"See whether ChatGPT, Gemini, and Perplexity recommend your business, why rivals win via Olostep, and where customers get stuck.",
		images: ["/twitter-image.png"],
	},
	icons: appIcons,
};

const geist = Geist({
	subsets: ["latin"],
	variable: "--font-geist-sans",
});

// Display face for page titles, findings and big numbers; Geist stays the UI face.
const display = Bricolage_Grotesque({
	subsets: ["latin"],
	variable: "--font-display-face",
	weight: ["500", "600", "700"],
});

export default async function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>): Promise<React.JSX.Element> {
	return (
		<html lang="en" className={`${geist.variable} ${display.variable}`} suppressHydrationWarning>
			<body>
				<ThemeProvider attribute="class" defaultTheme="light" enableSystem>
					{children}
					<Toaster />
				</ThemeProvider>
			</body>
		</html>
	);
}
