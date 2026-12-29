<?php

namespace App\Services;

use App\Models\Team;
use App\Models\TeamInvitation;
use App\Models\User;
use Illuminate\Support\Str;

/**
 * Keeping a Trac workspace's people in step with the Meenits org behind it.
 *
 * The two sides cannot be made identical, because a Trac member has to be a Trac
 * user, and most of an org has never opened Trac. So membership arrives in two
 * movements:
 *
 *   1. A push from Meenits carries the org's member list. Anyone who already has
 *      a Trac account is seated right away; everyone else is held as a pending
 *      invitation, which is what the workspace's member page already shows.
 *   2. When one of those people signs in through Meenits for the first time,
 *      their own org list seats them, and their pending row is marked accepted.
 *
 * Nothing here invents access. Every seat is granted because Meenits said that
 * person is in that org — either in the member list it pushed, or in the org list
 * returned for the person signing in.
 */
class WorkspaceMembership
{
    /**
     * Seat a person in the Trac workspaces of the Meenits orgs they belong to.
     * Returns the workspace to put them in, if any.
     *
     * Only joins workspaces that already exist: an org with no Trac workspace yet
     * is offered on the dashboard instead, so signing in never litters Trac with
     * empty workspaces for orgs that will never use it.
     */
    public function joinForUser(User $user, array $orgs): ?Team
    {
        $landing = null;

        foreach ($orgs as $org) {
            if (($org['type'] ?? null) !== 'team' || empty($org['uuid'])) {
                continue;
            }

            $team = Team::where('meenits_org_uuid', $org['uuid'])->first();

            if (! $team) {
                continue;
            }

            if (! $team->hasMember($user)) {
                $team->users()->attach($user->id, [
                    'role' => Team::mapMeenitsRole($org['role'] ?? 'member'),
                    'joined_at' => now(),
                ]);
            }

            $landing ??= $team;
        }

        $this->settlePendingFor($user);
        $user->forgetCurrentTeam();

        return $landing;
    }

    /**
     * Take the member list that came with a push and give the workspace the same
     * people. Returns what changed, for the push's own answer.
     *
     * @param  list<array{meenits_user_id?:int|string|null,email?:string|null,name?:string|null,role?:string|null}>  $members
     * @return array{seated:int,pending:int}
     */
    public function syncOrgMembers(Team $team, array $members, ?User $actor = null): array
    {
        $seated = 0;
        $pending = 0;

        foreach ($members as $member) {
            $meenitsId = $member['meenits_user_id'] ?? null;
            $email = trim((string) ($member['email'] ?? ''));

            if (! $meenitsId && $email === '') {
                continue;
            }

            $role = Team::mapMeenitsRole($member['role'] ?? 'member');
            $user = $this->findTracUser($meenitsId, $email);

            if ($user) {
                if (! $team->hasMember($user)) {
                    $team->users()->attach($user->id, ['role' => $role, 'joined_at' => now()]);
                    $seated++;
                }

                $this->settlePendingFor($user, $team);

                continue;
            }

            // No Trac account yet. Hold them by email, which is all an invitation
            // can be addressed to, and remember the Meenits id so the match still
            // works if they change their address on either side before signing in.
            if ($email === '') {
                continue;
            }

            $held = TeamInvitation::where('team_id', $team->id)
                ->whereNull('accepted_at')
                ->whereRaw('lower(email) = ?', [mb_strtolower($email)])
                ->first();

            if ($held) {
                $held->update(['role' => $role, 'meenits_user_id' => $meenitsId, 'source' => 'meenits']);

                continue;
            }

            TeamInvitation::create([
                'team_id' => $team->id,
                'email' => $email,
                'meenits_user_id' => $meenitsId,
                'role' => $role,
                'source' => 'meenits',
                'token' => Str::random(40),
                'invited_by' => $actor?->id,
                // Never expires: this is not a letter someone sent, it is a seat
                // waiting for a colleague who has not opened Trac yet.
                'expires_at' => null,
            ]);

            $pending++;
        }

        return ['seated' => $seated, 'pending' => $pending];
    }

    /**
     * The Trac account for a Meenits person, or null.
     *
     * The Meenits id is the identity; the email is only a fallback for an account
     * made here before SSO existed. An account already linked to a *different*
     * Meenits person is never matched on a shared address — they stay pending, and
     * sign-in resolves who they really are.
     */
    private function findTracUser(int|string|null $meenitsId, string $email): ?User
    {
        if ($meenitsId) {
            $byId = User::where('meenits_user_id', $meenitsId)->first();

            if ($byId) {
                return $byId;
            }
        }

        if ($email === '') {
            return null;
        }

        $byEmail = User::whereRaw('lower(email) = ?', [mb_strtolower($email)])->first();

        if ($byEmail && $meenitsId && $byEmail->meenits_user_id
            && (string) $byEmail->meenits_user_id !== (string) $meenitsId) {
            return null;
        }

        return $byEmail;
    }

    /**
     * Close the pending rows this person no longer needs: they hold a seat now.
     * Scoped to teams they are actually in, so a stale row cannot let anyone in.
     */
    public function settlePendingFor(User $user, ?Team $team = null): void
    {
        $teamIds = $team ? [$team->id] : $user->teams()->pluck('teams.id')->all();

        if ($teamIds === []) {
            return;
        }

        TeamInvitation::whereNull('accepted_at')
            ->whereIn('team_id', $teamIds)
            ->where(function ($q) use ($user) {
                $q->whereRaw('lower(email) = ?', [mb_strtolower((string) $user->email)]);

                if ($user->meenits_user_id) {
                    $q->orWhere('meenits_user_id', $user->meenits_user_id);
                }
            })
            ->update(['accepted_at' => now()]);
    }
}
