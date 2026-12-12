import { env } from "@/env";
import { resolveAppMode } from "@picked/types";
import { redirect } from "next/navigation";

// In local mode, PICKED signs in to the AI apps from Setup & monitoring ("AI assistants").
// The old provider screen needs the database and a query provider, which local mode does not run.
export default function LocalProvidersPage() {
	redirect(resolveAppMode(env.NEXT_PUBLIC_PICKED_APP_MODE) === "local" ? "/monitoring" : "/providers");
}
