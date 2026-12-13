import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
	SESSION_COOKIE_NAME,
	getPickedSession,
	hashPassword,
	readLocalUsers,
	signSessionToken,
	verifyPassword,
	writeLocalUsers,
	type PickedSessionUser,
} from "@/lib/picked/local-auth";

export const dynamic = "force-dynamic";

function sessionCookieOptions() {
	return {
		httpOnly: true,
		sameSite: "lax" as const,
		path: "/",
		maxAge: 60 * 60 * 24 * 7,
	};
}

function normalizeUrl(raw?: string): string | undefined {
	const trimmed = raw?.trim();
	if (!trimmed) return undefined;
	return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export async function GET() {
	const user = await getPickedSession();
	return NextResponse.json({ user });
}

export async function POST(req: Request) {
	try {
		const body = (await req.json()) as {
			action?: "signup" | "signin" | "signout";
			name?: string;
			email?: string;
			password?: string;
			businessName?: string;
			websiteUrl?: string;
			city?: string;
		};

		if (body.action === "signout") {
			const res = NextResponse.json({ ok: true });
			res.cookies.delete(SESSION_COOKIE_NAME);
			return res;
		}

		const email = body.email?.trim().toLowerCase() ?? "";
		const password = body.password ?? "";
		if (!email || !email.includes("@")) {
			return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
		}
		if (password.length < 8) {
			return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
		}

		const users = readLocalUsers();

		if (body.action === "signup") {
			const name = body.name?.trim() ?? "";
			if (name.length < 2) {
				return NextResponse.json({ error: "Enter your full name." }, { status: 400 });
			}
			if (users.some((u) => u.email.toLowerCase() === email)) {
				return NextResponse.json(
					{ error: "An account with this email already exists. Sign in instead." },
					{ status: 409 },
				);
			}

			const businessName = body.businessName?.trim() || undefined;
			const websiteUrl = normalizeUrl(body.websiteUrl);
			const city = body.city?.trim() || undefined;

			const record = {
				id: `usr_${crypto.randomUUID()}`,
				name,
				email,
				passwordHash: hashPassword(password),
				businessName,
				websiteUrl,
				city,
				createdAt: new Date().toISOString(),
			};
			users.push(record);
			writeLocalUsers(users);

			const sessionUser: PickedSessionUser = {
				id: record.id,
				name: record.name,
				email: record.email,
				businessName: record.businessName,
				websiteUrl: record.websiteUrl,
				city: record.city,
			};
			const token = signSessionToken(sessionUser);

			let redirectTo = "/dashboard";
			if (businessName || websiteUrl) {
				const params = new URLSearchParams();
				if (businessName) params.set("prefillName", businessName);
				if (websiteUrl) params.set("prefillUrl", websiteUrl);
				if (city) params.set("prefillCity", city);
				redirectTo = `/monitoring?${params.toString()}#business-setup`;
			}

			const res = NextResponse.json({ ok: true, user: sessionUser, redirectTo });
			res.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());
			return res;
		}

		if (body.action === "signin") {
			const found = users.find((u) => u.email.toLowerCase() === email);
			if (!found || !verifyPassword(password, found.passwordHash)) {
				return NextResponse.json(
					{ error: "Invalid email or password. New here? Create an account first." },
					{ status: 401 },
				);
			}
			const sessionUser: PickedSessionUser = {
				id: found.id,
				name: found.name,
				email: found.email,
				businessName: found.businessName,
				websiteUrl: found.websiteUrl,
				city: found.city,
			};
			const token = signSessionToken(sessionUser);
			const res = NextResponse.json({ ok: true, user: sessionUser, redirectTo: "/dashboard" });
			res.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());
			return res;
		}

		return NextResponse.json({ error: "Unsupported auth action." }, { status: 400 });
	} catch (err) {
		return NextResponse.json(
			{ error: err instanceof Error ? err.message : "Authentication failed." },
			{ status: 500 },
		);
	}
}
