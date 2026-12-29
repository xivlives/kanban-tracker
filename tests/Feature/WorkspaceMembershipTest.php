<?php

namespace Tests\Feature;

use App\Models\Team;
use App\Models\TeamInvitation;
use App\Models\User;
use App\Services\WorkspaceMembership;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * A Trac workspace should hold the same people as the Meenits org behind it.
 *
 * Before this, nothing carried membership across: every workspace in production
 * had exactly one member, and colleagues who were admins on Meenits could not
 * even see the board their own action items had been pushed to.
 */
class WorkspaceMembershipTest extends TestCase
{
    use RefreshDatabase;

    private function connector(): User
    {
        $user = User::factory()->create();
        Team::createPersonalFor($user);
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    private function push(array $workspace, string $externalId = 'meenits:actionitem:1'): \Illuminate\Testing\TestResponse
    {
        return $this->postJson('/api/tasks/bulk', [
            'workspace' => $workspace,
            'tasks' => [['title' => 'Ship it', 'external_id' => $externalId]],
        ]);
    }

    public function test_a_push_seats_members_who_have_trac_accounts_and_holds_the_rest(): void
    {
        $this->connector();

        $colleague = User::factory()->create(['email' => 'ada@acme.test']);
        $colleague->forceFill(['meenits_user_id' => 31])->save();

        $this->push([
            'type' => 'team',
            'meenits_org_uuid' => 'org-1',
            'name' => 'Acme Inc',
            'members' => [
                ['meenits_user_id' => 31, 'email' => 'ada@acme.test', 'name' => 'Ada', 'role' => 'admin'],
                ['meenits_user_id' => 32, 'email' => 'grace@acme.test', 'name' => 'Grace', 'role' => 'member'],
            ],
        ])->assertCreated();

        $team = Team::where('meenits_org_uuid', 'org-1')->firstOrFail();

        $this->assertTrue($team->hasMember($colleague), 'a colleague with a Trac account should be seated');
        $this->assertSame('admin', $team->memberRole($colleague));

        // Grace has never opened Trac, so she waits as a pending invitation.
        $this->assertDatabaseHas('team_invitations', [
            'team_id' => $team->id,
            'email' => 'grace@acme.test',
            'meenits_user_id' => 32,
            'source' => 'meenits',
            'accepted_at' => null,
        ]);

        // And one that never expires: it is a seat, not a letter someone sent.
        $this->assertNull(TeamInvitation::where('email', 'grace@acme.test')->firstOrFail()->expires_at);
    }

    public function test_a_second_push_does_not_duplicate_anything(): void
    {
        $this->connector();

        $workspace = [
            'type' => 'team',
            'meenits_org_uuid' => 'org-1',
            'name' => 'Acme Inc',
            'members' => [['meenits_user_id' => 32, 'email' => 'grace@acme.test', 'role' => 'member']],
        ];

        $this->push($workspace, 'meenits:actionitem:1')->assertCreated();
        $this->push($workspace, 'meenits:actionitem:2')->assertCreated();

        $this->assertSame(1, TeamInvitation::where('email', 'grace@acme.test')->count());
    }

    public function test_signing_in_seats_the_person_and_closes_their_pending_row(): void
    {
        $this->connector();

        $this->push([
            'type' => 'team',
            'meenits_org_uuid' => 'org-1',
            'name' => 'Acme Inc',
            'members' => [['meenits_user_id' => 32, 'email' => 'grace@acme.test', 'role' => 'member']],
        ])->assertCreated();

        $team = Team::where('meenits_org_uuid', 'org-1')->firstOrFail();

        // Grace signs in through Meenits for the first time.
        $grace = User::factory()->create(['email' => 'grace@acme.test']);
        $grace->forceFill(['meenits_user_id' => 32])->save();
        Team::createPersonalFor($grace);

        $landing = app(WorkspaceMembership::class)->joinForUser($grace, [
            ['uuid' => 'org-1', 'name' => 'Acme Inc', 'type' => 'team', 'role' => 'member'],
        ]);

        $this->assertSame($team->id, $landing?->id, 'she should land in the org workspace, not her own');
        $this->assertTrue($team->fresh()->hasMember($grace));
        $this->assertNotNull(TeamInvitation::where('email', 'grace@acme.test')->firstOrFail()->accepted_at);
    }

    public function test_an_org_with_no_trac_workspace_yet_is_left_for_the_join_prompt(): void
    {
        $user = User::factory()->create();
        Team::createPersonalFor($user);

        $landing = app(WorkspaceMembership::class)->joinForUser($user, [
            ['uuid' => 'org-nobody-pushed', 'name' => 'Acme Inc', 'type' => 'team', 'role' => 'owner'],
        ]);

        $this->assertNull($landing);
        $this->assertSame(0, Team::where('meenits_org_uuid', 'org-nobody-pushed')->count());
    }

    public function test_a_shared_address_on_another_meenits_identity_is_not_seated(): void
    {
        $this->connector();

        // Someone already holds this address in Trac, linked to a different person on Meenits.
        $other = User::factory()->create(['email' => 'shared@acme.test']);
        $other->forceFill(['meenits_user_id' => 99])->save();

        $this->push([
            'type' => 'team',
            'meenits_org_uuid' => 'org-1',
            'name' => 'Acme Inc',
            'members' => [['meenits_user_id' => 32, 'email' => 'shared@acme.test', 'role' => 'admin']],
        ])->assertCreated();

        $team = Team::where('meenits_org_uuid', 'org-1')->firstOrFail();

        $this->assertFalse($team->hasMember($other), 'a shared address must not hand over someone else\'s account');
        $this->assertDatabaseHas('team_invitations', ['team_id' => $team->id, 'email' => 'shared@acme.test']);
    }

    public function test_a_personal_workspace_push_carries_no_roster(): void
    {
        $connector = $this->connector();

        $this->push([
            'type' => 'personal',
            'meenits_org_uuid' => 'per-1',
            'name' => "Ada's Workspace",
            'owner_meenits_user_id' => $connector->meenits_user_id,
            'members' => [['meenits_user_id' => 32, 'email' => 'grace@acme.test', 'role' => 'member']],
        ])->assertCreated();

        $this->assertSame(0, TeamInvitation::count(), 'a personal workspace is a room of one');
    }

    public function test_the_current_workspace_prefers_an_org_team_over_the_personal_one(): void
    {
        $user = User::factory()->create();
        $personal = Team::createPersonalFor($user);

        $org = Team::findOrCreateForMeenitsOrg('org-1', 'Acme Inc', $user, 'owner');

        session()->forget('current_team_id');

        $this->assertSame($org->id, $user->fresh()->currentTeam()?->id);
        $this->assertNotSame($personal->id, $user->fresh()->currentTeam()?->id);
    }

    public function test_the_org_list_survives_a_session_with_nothing_in_it(): void
    {
        $user = User::factory()->create();
        $orgs = [['uuid' => 'org-1', 'name' => 'Acme Inc', 'type' => 'team', 'role' => 'owner']];

        $user->rememberMeenitsOrgs($orgs);
        session()->forget('meenits_orgs');

        $this->assertSame($orgs, $user->fresh()->meenitsOrgs());
    }
}
