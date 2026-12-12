import { clickhouse } from "@picked/db";
import type {
	FetchUserPromptsForWorkspaceArgs,
	UserPrompt,
} from "@picked/types";

export async function fetchUserPromptsForWorkspace(
	args: FetchUserPromptsForWorkspaceArgs,
): Promise<UserPrompt[]> {
	const { workspaceId } = args;

	const result = await clickhouse.query({
		query: `
        SELECT *
        FROM analytics.user_prompts
        WHERE workspace_id = {workspaceId:String}
      `,
		query_params: { workspaceId },
		format: "JSONEachRow",
	});

	const data: UserPrompt[] = (await result.json()) as UserPrompt[];
	return data;
}
