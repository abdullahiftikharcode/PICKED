"use client";

import type { PickedSessionUser } from "@/lib/picked/local-auth";
import { withWorkspaceBase } from "@/lib/picked/routes";
import { createContext, useContext } from "react";

export { withWorkspaceBase };

export type WorkspaceMode = "demo" | "user";

interface WorkspaceModeValue {
	mode: WorkspaceMode;
	basePath: "" | "/demo";
	isDemo: boolean;
	sessionUser: PickedSessionUser | null;
}

const WorkspaceModeContext = createContext<WorkspaceModeValue>({
	mode: "user",
	basePath: "",
	isDemo: false,
	sessionUser: null,
});

export function WorkspaceModeProvider({
	mode,
	basePath,
	sessionUser = null,
	children,
}: {
	mode: WorkspaceMode;
	basePath: "" | "/demo";
	sessionUser?: PickedSessionUser | null;
	children: React.ReactNode;
}) {
	return (
		<WorkspaceModeContext.Provider
			value={{
				mode,
				basePath,
				isDemo: mode === "demo",
				sessionUser,
			}}
		>
			{children}
		</WorkspaceModeContext.Provider>
	);
}

export function useWorkspaceMode(): WorkspaceModeValue {
	return useContext(WorkspaceModeContext);
}

/** Prefixes internal dashboard paths with `basePath` (e.g. `/demo/overview`) without altering anchors/external URLs. */
