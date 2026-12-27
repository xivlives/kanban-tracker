<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\Team;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Joining a Meenits org's Trac workspace (Stage F). The Meenits org is the canonical,
 * suite-wide workspace; here a member who signed in via SSO claims their seat on the
 * matching Trac team. Gated by the session org list (set at login) so a user can only
 * join workspaces they actually belong to on Meenits.
 */
class WorkspaceController extends Controller
{
    public function join(Request $request, string $meenitsOrgUuid): RedirectResponse
    {
        $user = $request->user();
        $org = $this->meenitsOrg($meenitsOrgUuid);

        abort_unless($org, 403, 'You are not a member of that workspace.');

        $team = $this->takeSeat($user, $org);

        return redirect()->route('dashboard')->with('success', "You've joined {$team->name}.");
    }

    /**
     * The link Meenits gives people for a meeting's board. Someone opening their
     * organisation's board for the first time has no seat on its Trac team yet, so a
     * plain project link would be a "not found" page. Same gate as join().
     */
    public function openBoard(Request $request, int $board): RedirectResponse
    {
        $user = $request->user();
        $project = Project::withoutGlobalScope('team')->with('team')->find($board);
        $team = $project?->team;

        if ($team && $user->belongsToTeam($team)) {
            session(['current_team_id' => $team->id]);

            return redirect()->route('projects.show', $project->id);
        }

        $org = $team?->meenits_org_uuid ? $this->meenitsOrg($team->meenits_org_uuid) : null;

        if ($org) {
            $this->takeSeat($user, $org);

            return redirect()->route('projects.show', $project->id);
        }

        return redirect()->route('dashboard')->with('error', "You don't have access to that board. Ask a workspace admin to add you.");
    }

    /** One of the user's Meenits team workspaces (captured at sign-in), or null. */
    private function meenitsOrg(string $uuid): ?array
    {
        return collect(session('meenits_orgs', []))->first(
            fn ($o) => ($o['uuid'] ?? null) === $uuid && ($o['type'] ?? null) === 'team'
        );
    }

    private function takeSeat(User $user, array $org): Team
    {
        $role = Team::mapMeenitsRole($org['role'] ?? 'member');

        // Provision the team on first join (this user becomes its owner), or reuse it.
        $team = Team::findOrCreateForMeenitsOrg($org['uuid'], $org['name'] ?? 'Workspace', $user, $role);

        if (! $team->hasMember($user)) {
            $team->users()->attach($user->id, ['role' => $role, 'joined_at' => now()]);
        }

        session(['current_team_id' => $team->id]);

        return $team;
    }
}
