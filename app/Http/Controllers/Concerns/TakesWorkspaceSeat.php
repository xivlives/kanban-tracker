<?php

namespace App\Http\Controllers\Concerns;

use App\Models\Team;
use App\Models\User;

/**
 * Claiming a seat on the Trac team behind a Meenits org (Stage F).
 *
 * The Meenits org is the canonical, suite-wide workspace. Gated by the session org
 * list captured at sign-in, so a user can only join workspaces they really belong to
 * on Meenits. Shared by the join route and by opening a board link from Meenits.
 */
trait TakesWorkspaceSeat
{
    /** One of the user's Meenits team workspaces (captured at sign-in), or null. */
    protected function meenitsOrg(string $uuid): ?array
    {
        return collect(session('meenits_orgs', []))->first(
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

        session(['current_team_id' => $team->id]);

        return $team;
    }
}
