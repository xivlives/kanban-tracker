<?php

namespace App\Http\Controllers\Concerns;

use App\Models\Team;
use App\Models\User;
use App\Services\WorkspaceMembership;

/**
 * Claiming a seat on the Trac team behind a Meenits org (Stage F).
 *
 * The Meenits org is the canonical, suite-wide workspace. Gated by the org list
 * Meenits returned for this person, so a user can only join workspaces they really
 * belong to on Meenits. Shared by the join route and by opening a board link.
 */
trait TakesWorkspaceSeat
{
    /**
     * One of the user's Meenits team workspaces, or null.
     *
     * Reads User::meenitsOrgs(), which prefers the session copy but falls back to
     * the row — a session restored from a "remember me" cookie never went through
     * the sign-in that fills the session, and used to come back empty here, which
     * is how a legitimate member got told to ask an admin for access.
     */
    protected function meenitsOrg(string $uuid): ?array
    {
        $user = auth()->user();

        if (! $user instanceof User) {
            return null;
        }

        return collect($user->meenitsOrgs())->first(
            fn ($o) => ($o['uuid'] ?? null) === $uuid && ($o['type'] ?? null) === 'team'
        );
    }

    protected function takeSeat(User $user, array $org): Team
    {
        $role = Team::mapMeenitsRole($org['role'] ?? 'member');

        // Provision the team on first join (this user becomes its owner), or reuse it.
        $team = Team::findOrCreateForMeenitsOrg($org['uuid'], $org['name'] ?? 'Workspace', $user, $role);

        if (! $team->hasMember($user)) {
            $team->users()->attach($user->id, ['role' => $role, 'joined_at' => now()]);
        }

        // They may have been waiting here as a pending row since the first push.
        app(WorkspaceMembership::class)->settlePendingFor($user, $team);

        session(['current_team_id' => $team->id]);
        // They may have become a member after currentTeam() was already asked
        // this request — the memo would still hold the old answer.
        $user->forgetCurrentTeam();

        return $team;
    }
}
