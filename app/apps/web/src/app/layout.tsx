import "../styles/globals.css";
import { appIcons } from "@/lib/app-metadata";
import { Toaster } from "@picked/ui";
import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import { Geist } from "next/font/google";

export const metadata: Metadata = {
	title: "PICKED — Does AI pick your business?",
	description:
		"Autonomous customer-discovery intelligence agent showing whether AI assistants recommend your local business, why competitors win, and where customers get stuck.",
	robots: {
		index: false,
		follow: false,
	},
	icons: appIcons,
};

const geist = Geist({
	subsets: ["latin"],
	variable: "--font-geist-sans",
});

export default async function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>): Promise<React.JSX.Element> {
	return (
		<html lang="en" className={`${geist.variable}`} suppressHydrationWarning>
			<body>
				<ThemeProvider attribute="class" defaultTheme="light" enableSystem>
					{children}
					<Toaster />
				</ThemeProvider>
			</body>
		</html>
	);
}
