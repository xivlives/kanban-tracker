<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Board;
use App\Models\Project;
use App\Models\Task;
use App\Models\Team;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Inbound integration API for MeenitsApp.
 *
 * Authenticated by a Sanctum personal access token the MeenitsTrac user pastes
 * into their MeenitsApp org integration settings. MeenitsApp pushes meeting
 * action items here; they land as kanban tasks in the user's "Action Items from
 * Meenits" project. Idempotent on `external_id`: an item that is already on the board
 * is left exactly as Trac has it, because the board is where people move, rename and
 * reassign it. Sending it again must never undo that.
 */
class TaskIntegrationController extends Controller
{
    /** The board a push lands on when the caller names none. */
    private const DEFAULT_PROJECT = 'Action Items from Meenits';

    /** The project that board is filed under. */
    private const DEFAULT_PROJECT_CONTAINER = 'Meenits meetings';

    /** Identify the token owner — used by MeenitsApp to validate a pasted token. */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'product' => 'meenitstrac',
        ]);
    }

    /** Create kanban tasks from a batch of meeting action items; ones already there are kept. */
    public function bulkTasks(Request $request): JsonResponse
    {
        $data = $request->validate([
            'tasks' => ['required', 'array', 'min:1', 'max:100'],
            'tasks.*.title' => ['required', 'string', 'max:255'],
            'tasks.*.description' => ['nullable', 'string'],
            'tasks.*.status' => ['nullable', 'in:pending,in-progress,in-review,done'],
            'tasks.*.due_date' => ['nullable', 'date'],
            'tasks.*.external_id' => ['nullable', 'string', 'max:191'],
            'tasks.*.source_ref' => ['nullable', 'array'],
            'tasks.*.assignee_email' => ['nullable', 'email', 'max:255'],
            'tasks.*.assignee_name' => ['nullable', 'string', 'max:255'],
            // Exact assignee match by Meenits identity (preferred over email).
            'tasks.*.assignee_meenits_user_id' => ['nullable', 'integer'],
            // Optional project name override; defaults to the Meenits inbox project.
            'project' => ['nullable', 'string', 'max:255'],
            // Source Meenits workspace — routes tasks to the matching Trac team
            // (personal → owner's personal team; team → a team keyed by the org uuid).
            'workspace' => ['nullable', 'array'],
            'workspace.meenits_org_uuid' => ['nullable', 'string', 'max:191'],
            'workspace.type' => ['nullable', 'in:personal,team'],
            'workspace.name' => ['nullable', 'string', 'max:255'],
            // The Meenits org owner's identity — lets a platform/service caller own & route
            // the team without being the human connector (Stage F, Part 2).
            'workspace.owner_meenits_user_id' => ['nullable', 'integer'],
        ]);

        $tokenUser = $request->user();
        // Route to the Trac team that mirrors the source Meenits workspace (auto-
        // provisioned for team orgs). Falls back to the token user's personal team
        // for personal workspaces or legacy pushes with no workspace descriptor.
        $team = $this->resolveTargetTeam($tokenUser, $data['workspace'] ?? null);

        // Personal push for a user who hasn't joined Trac yet → skip gracefully (don't
        // create their private tasks under the service account). They'll sync once they
        // sign in. Not an error — report zero synced.
        if (! $team) {
            return response()->json([
                'message' => 'The target user has not joined MeenitsTrac yet — nothing was synced.',
                'tasks' => [],
                'count' => 0,
            ], 200);
        }

        // The 'team' global scope keys off the web guard, which is absent on a token
        // request, so we bypass it explicitly on both lookups.
        //
        // Until the handoff screen ships, a push still lands in one bucket board per
        // team rather than a board per meeting; the board is filed under the team's
        // catch-all project so the hierarchy holds.
        $project = Project::withoutGlobalScope('team')->firstOrCreate(
            ['team_id' => $team->id, 'name' => self::DEFAULT_PROJECT_CONTAINER],
            ['user_id' => $tokenUser->id, 'description' => 'Boards that arrived from Meenits.'],
        );

        $board = Board::withoutGlobalScope('team')->firstOrCreate(
            ['team_id' => $team->id, 'project_id' => $project->id, 'name' => $data['project'] ?? self::DEFAULT_PROJECT],
            ['user_id' => $tokenUser->id, 'description' => 'Action items synced from your Meenits meetings.'],
        );

        // Pre-load team members (keyed by email) for fallback assignee resolution.
        $teamMembers = $team->users()->get()->keyBy(fn ($u) => strtolower($u->email));

        $results = [];
        foreach ($data['tasks'] as $t) {
            // Already on the board: keep the column, date, person and title people gave it
            // here. Checked before the assignee so a repeat can't re-add someone to the team.
            $existing = ! empty($t['external_id'])
                ? Task::where('board_id', $board->id)->where('external_id', $t['external_id'])->first()
                : null;

            if ($existing) {
                $results[] = ['id' => $existing->id, 'action' => 'kept', 'external_id' => $existing->external_id];

                continue;
            }

            $sourceRef = $t['source_ref'] ?? [];

            // Resolve assignee by Meenits identity first (auto-adding them to the team),
            // then by an existing team member's email; else stash for visibility.
            $assignee = $this->resolveAssignee($team, $t, $teamMembers);
            $assignedTo = $assignee?->id;

            $description = $t['description'] ?? null;

            if (! $assignee && (! empty($t['assignee_email']) || ! empty($t['assignee_name']))) {
                $sourceRef['assignee_email'] = $t['assignee_email'] ?? null;
                $sourceRef['assignee_name'] = $t['assignee_name'] ?? null;

                // Nobody here to give it to, so say on the task who the meeting named.
                if (! empty($t['assignee_name'])) {
                    $description = trim("For: {$t['assignee_name']}\n\n{$description}");
                }
            }

            $attrs = [
                'title' => $t['title'],
                'description' => $description,
                'status' => $t['status'] ?? 'pending',
                'due_date' => $t['due_date'] ?? null,
                'assigned_to' => $assignedTo,
                'source_app' => 'meenits',
                'source_ref' => $sourceRef ?: null,
                'external_id' => $t['external_id'] ?? null,
            ];

            $task = $board->tasks()->create($attrs);
            $results[] = ['id' => $task->id, 'action' => 'created', 'external_id' => $task->external_id];
        }

        return response()->json([
            'project' => ['id' => $board->id, 'name' => $board->name],
            'board_url' => route('boards.show', $board->id),
            'tasks' => $results,
            'count' => count($results),
        ], 201);
    }

    /**
     * Resolve the Trac team a batch should land in, from the source Meenits workspace.
     *
     * - team workspace (with org uuid) → a Trac team keyed by that uuid (auto-provisioned,
     *   connector = owner);
     * - personal workspace, or a legacy push with no descriptor → the token user's
     *   personal team.
     */
    private function resolveTargetTeam(User $caller, ?array $workspace): ?Team
    {
        // The Meenits org owner, resolved by identity — so a platform/service caller routes
        // and owns teams correctly. Falls back to the authenticated caller (legacy per-org
        // token owner) for team provisioning when the owner has no Trac account yet.
        $ownerId = $workspace['owner_meenits_user_id'] ?? null;
        $owner = $ownerId ? User::where('meenits_user_id', $ownerId)->first() : null;

        if (($workspace['type'] ?? null) === 'team' && ! empty($workspace['meenits_org_uuid'])) {
            return Team::findOrCreateForMeenitsOrg(
                $workspace['meenits_org_uuid'],
                $workspace['name'] ?? 'Meenits Workspace',
                $owner ?? $caller,
            );
        }

        // Personal workspace. When an owner identity is given (platform/service push) but that
        // user hasn't joined Trac, skip — don't dump their private tasks into the service/
        // caller account. Legacy per-org token pushes (no identity) use the caller's own team.
        if ($ownerId) {
            return $owner ? ($owner->currentTeam() ?? Team::createPersonalFor($owner)) : null;
        }

        return $caller->currentTeam() ?? Team::createPersonalFor($caller);
    }

    /**
     * Resolve a task's assignee to a local user:
     *  1. exact match by Meenits identity (meenits_user_id) — auto-added to the team if
     *     not already a member (identity-based member sync);
     *  2. else an existing team member matched by email.
     *
     * @param  \Illuminate\Support\Collection<string,User>  $teamMembersByEmail
     */
    private function resolveAssignee(Team $team, array $t, $teamMembersByEmail): ?User
    {
        if (! empty($t['assignee_meenits_user_id'])) {
            $user = User::where('meenits_user_id', $t['assignee_meenits_user_id'])->first();

            if ($user) {
                if (! $team->hasMember($user)) {
                    $team->users()->attach($user->id, ['role' => 'member', 'joined_at' => now()]);
                }

                return $user;
            }
        }

        if (! empty($t['assignee_email'])) {
            return $teamMembersByEmail->get(strtolower($t['assignee_email']));
        }

        return null;
    }
}
