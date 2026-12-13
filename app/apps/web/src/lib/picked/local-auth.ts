import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import { resolvePickedRoot } from "./load-bundle";

export const SESSION_COOKIE_NAME = "picked_session";

export interface PickedUserRecord {
	id: string;
	name: string;
	email: string;
	passwordHash: string;
	businessName?: string;
	websiteUrl?: string;
	city?: string;
	createdAt: string;
}

export interface PickedSessionUser {
	id: string;
	name: string;
	email: string;
	businessName?: string;
	websiteUrl?: string;
	city?: string;
}

function authSecret(): string {
	return process.env.BETTER_AUTH_SECRET?.trim() || "picked-local-dev-secret";
}

function usersFilePath(): string {
	const root = resolvePickedRoot();
	const dir = path.join(root, "app", ".picked-storage", "auth");
	fs.mkdirSync(dir, { recursive: true });
	return path.join(dir, "users.json");
}

export function readLocalUsers(): PickedUserRecord[] {
	const file = usersFilePath();
	if (!fs.existsSync(file)) return [];
	try {
		const raw = JSON.parse(fs.readFileSync(file, "utf8"));
		return Array.isArray(raw) ? (raw as PickedUserRecord[]) : [];
	} catch {
		return [];
	}
}

export function writeLocalUsers(users: PickedUserRecord[]): void {
	const file = usersFilePath();
	fs.writeFileSync(file, JSON.stringify(users, null, 2), "utf8");
}

export function hashPassword(password: string): string {
	const salt = crypto.randomBytes(16).toString("hex");
	const derived = crypto.scryptSync(password, salt, 64).toString("hex");
	return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
	const [salt, expectedHex] = stored.split(":");
	if (!salt || !expectedHex) return false;
	const derived = crypto.scryptSync(password, salt, 64);
	const expected = Buffer.from(expectedHex, "hex");
	if (derived.length !== expected.length) return false;
	return crypto.timingSafeEqual(derived, expected);
}

export function signSessionToken(user: PickedSessionUser): string {
	const payload = Buffer.from(
		JSON.stringify({
			...user,
			exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
		}),
		"utf8",
	).toString("base64url");
	const sig = crypto
		.createHmac("sha256", authSecret())
		.update(payload)
		.digest("base64url");
	return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): PickedSessionUser | null {
	if (!token) return null;
	const parts = token.split(".");
	if (parts.length !== 2) return null;
	const [payload, sig] = parts;
	if (!payload || !sig) return null;

	const expected = crypto
		.createHmac("sha256", authSecret())
		.update(payload)
		.digest("base64url");
	const a = Buffer.from(sig, "utf8");
	const b = Buffer.from(expected, "utf8");
	if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

	try {
		const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as PickedSessionUser & {
			exp?: number;
		};
		if (!parsed?.id || !parsed?.email) return null;
		if (parsed.exp && parsed.exp < Date.now()) return null;
		return {
			id: parsed.id,
			name: parsed.name,
			email: parsed.email,
			businessName: parsed.businessName,
			websiteUrl: parsed.websiteUrl,
			city: parsed.city,
		};
	} catch {
		return null;
	}
}

export async function getPickedSession(): Promise<PickedSessionUser | null> {
	const store = await cookies();
	return verifySessionToken(store.get(SESSION_COOKIE_NAME)?.value);
}
