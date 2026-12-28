<?php

namespace Tests\Feature;

use App\Models\Board;
use App\Models\Project;
use App\Models\Task;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * SSO Stage E — workspace-aware action-item sync (MeenitsApp → MeenitsTrac).
 * A team Meenits org auto-provisions a matching Trac team (keyed by org uuid);
 * personal orgs land in the connector's personal team; assignees resolve by
 * meenits_user_id and are auto-added to the team.
 */
class TracSyncMappingTest extends TestCase
{
    use RefreshDatabase;

    /** The integration-token user (connector) with a personal team, acting via Sanctum. */
    private function connector(): User
    {
        $user = User::factory()->create();
        Team::createPersonalFor($user);
        Sanctum::actingAs($user, ['*']);

        return $user;
    }

    public function test_team_workspace_auto_provisions_a_trac_team_keyed_by_org_uuid(): void
    {
        $connector = $this->connector();

        $response = $this->postJson('/api/tasks/bulk', [
            'workspace' => ['type' => 'team', 'meenits_org_uuid' => 'org-uuid-1', 'name' => 'Acme Inc'],
            'tasks' => [['title' => 'Ship it', 'external_id' => 'meenits:actionitem:1']],
        ]);

        $response->assertCreated();

        $team = Team::where('meenits_org_uuid', 'org-uuid-1')->first();
        $this->assertNotNull($team);
        $this->assertSame('Acme Inc', $team->name);
        $this->assertTrue($team->hasMember($connector), 'connector should own the provisioned team');

        $board = Board::withoutGlobalScope('team')->where('team_id', $team->id)->first();
        $this->assertNotNull($board);
        $this->assertDatabaseHas('tasks', ['title' => 'Ship it', 'board_id' => $board->id]);

        // Idempotent on the org uuid: a second push reuses the same team.
        $this->postJson('/api/tasks/bulk', [
            'workspace' => ['type' => 'team', 'meenits_org_uuid' => 'org-uuid-1', 'name' => 'Acme Inc'],
            'tasks' => [['title' => 'Another', 'external_id' => 'meenits:actionitem:2']],
        ])->assertCreated();

        $this->assertSame(1, Team::where('meenits_org_uuid', 'org-uuid-1')->count());
    }

    public function test_personal_workspace_lands_in_the_connectors_personal_team(): void
    {
        $connector = $this->connector();
        $personalTeam = $connector->currentTeam();

        $this->postJson('/api/tasks/bulk', [
            'workspace' => ['type' => 'personal', 'meenits_org_uuid' => 'PER-abc', 'name' => 'My Workspace'],
            'tasks' => [['title' => 'Personal task', 'external_id' => 'meenits:actionitem:3']],
        ])->assertCreated();

        // No team got tagged with the personal org uuid.
        $this->assertNull(Team::where('meenits_org_uuid', 'PER-abc')->first());

        $board = Board::withoutGlobalScope('team')->where('team_id', $personalTeam->id)->first();
        $this->assertNotNull($board);
        $this->assertDatabaseHas('tasks', ['title' => 'Personal task', 'board_id' => $board->id]);
    }

    public function test_assignee_matched_by_meenits_identity_is_added_to_the_team_and_assigned(): void
    {
        $this->connector();
        $assignee = User::factory()->create(['meenits_user_id' => 4242, 'email' => 'a@example.com']);

        $this->postJson('/api/tasks/bulk', [
            'workspace' => ['type' => 'team', 'meenits_org_uuid' => 'org-uuid-2', 'name' => 'Beta'],
            'tasks' => [[
                'title' => 'Assigned task',
                'external_id' => 'meenits:actionitem:4',
                'assignee_meenits_user_id' => 4242,
                'assignee_email' => 'a@example.com',
            ]],
        ])->assertCreated();

        $team = Team::where('meenits_org_uuid', 'org-uuid-2')->first();
        $this->assertTrue($team->hasMember($assignee), 'matched assignee should be auto-added to the team');
        $this->assertDatabaseHas('tasks', ['title' => 'Assigned task', 'assigned_to' => $assignee->id]);
    }

    public function test_legacy_push_without_workspace_falls_back_to_personal_team(): void
    {
        $connector = $this->connector();
        $personalTeam = $connector->currentTeam();

        $this->postJson('/api/tasks/bulk', [
            'tasks' => [['title' => 'Legacy', 'external_id' => 'meenits:actionitem:5']],
        ])->assertCreated();

        $board = Board::withoutGlobalScope('team')->where('team_id', $personalTeam->id)->first();
        $this->assertNotNull($board);
        $this->assertDatabaseHas('tasks', ['title' => 'Legacy', 'board_id' => $board->id]);
    }

    // ── Part 2: identity-routed push over the platform service credential ──

    public function test_team_push_is_owned_by_the_org_owner_identity_not_the_caller(): void
    {
        $this->connector(); // the (service/system) caller
        $owner = User::factory()->create(['meenits_user_id' => 7001]);

        $this->postJson('/api/tasks/bulk', [
            'workspace' => [
                'type' => 'team', 'meenits_org_uuid' => 'org-id-7', 'name' => 'Acme',
                'owner_meenits_user_id' => 7001,
            ],
            'tasks' => [['title' => 'X', 'external_id' => 'e7']],
        ])->assertCreated();

        $team = Team::where('meenits_org_uuid', 'org-id-7')->first();
        $this->assertSame($owner->id, $team->owner_id, 'team is owned by the Meenits owner, not the service caller');
    }

    public function test_personal_push_routes_to_the_owner_personal_team_by_identity(): void
    {
        $this->connector();
        $owner = User::factory()->create(['meenits_user_id' => 7002]);
        $ownerTeam = Team::createPersonalFor($owner);

        $this->postJson('/api/tasks/bulk', [
            'workspace' => [
                'type' => 'personal', 'meenits_org_uuid' => 'PER-7', 'name' => 'Mine',
                'owner_meenits_user_id' => 7002,
            ],
            'tasks' => [['title' => 'P', 'external_id' => 'e8']],
        ])->assertCreated();

        $board = Board::withoutGlobalScope('team')->where('team_id', $ownerTeam->id)->first();
        $this->assertNotNull($board);
        $this->assertDatabaseHas('tasks', ['title' => 'P', 'board_id' => $board->id]);
    }

    public function test_personal_push_for_a_user_without_a_trac_account_is_skipped(): void
    {
        $this->connector();

        $response = $this->postJson('/api/tasks/bulk', [
            'workspace' => [
                'type' => 'personal', 'meenits_org_uuid' => 'PER-9', 'name' => 'Ghost',
                'owner_meenits_user_id' => 999999, // no Trac user with this identity
            ],
            'tasks' => [['title' => 'Should not land', 'external_id' => 'e9']],
        ]);

        $response->assertOk(); // graceful skip, not an error
        $response->assertJson(['count' => 0]);
        $this->assertDatabaseMissing('tasks', ['title' => 'Should not land']);
    }

    public function test_sending_an_item_again_keeps_what_people_changed_on_the_board(): void
    {
        $this->connector();
        $helper = User::factory()->create(['meenits_user_id' => 555]);
        $push = fn () => $this->postJson('/api/tasks/bulk', [
            'workspace' => ['type' => 'team', 'meenits_org_uuid' => 'org-uuid-7', 'name' => 'Acme'],
            'tasks' => [[
                'title' => 'Order boxes', 'status' => 'pending', 'due_date' => '2027-01-05',
                'external_id' => 'meenits:actionitem:70', 'assignee_meenits_user_id' => 555,
            ]],
        ])->assertCreated();

        $id = $push()->json('tasks.0.id');
        $team = Team::where('meenits_org_uuid', 'org-uuid-7')->first();
        $this->assertTrue($team->hasMember($helper));

        // Someone finishes it, renames it, moves the date, and the helper leaves the team.
        \App\Models\Task::find($id)->update([
            'title' => 'Order 200 boxes', 'status' => 'done', 'due_date' => '2027-01-09', 'assigned_to' => null,
        ]);
        $team->users()->detach($helper->id);

        $push()->assertJsonPath('tasks.0.id', $id)->assertJsonPath('tasks.0.action', 'kept')->assertJsonPath('count', 1);

        $task = \App\Models\Task::find($id);
        $this->assertSame(1, \App\Models\Task::count());
        $this->assertSame('Order 200 boxes', $task->title);
        $this->assertSame('done', $task->status);
        $this->assertSame('2027-01-09', $task->due_date->toDateString());
        $this->assertNull($task->assigned_to);
        $this->assertFalse($team->fresh()->hasMember($helper));
    }

    public function test_a_task_keeps_its_meeting_link_and_the_name_said_in_the_meeting(): void
    {
        config(['services.meenits.url' => 'https://meenits.test']);
        $this->connector();

        $this->postJson('/api/tasks/bulk', ['tasks' => [
            ['title' => 'Named', 'description' => 'Two pages.', 'external_id' => 'm:1', 'assignee_name' => 'Ngozi',
                'source_ref' => ['meeting_id' => 7, 'meeting_url' => 'https://meenits.test/open/meeting/7?x=1']],
            ['title' => 'Older', 'external_id' => 'm:2', 'source_ref' => ['meeting_id' => 8]],
        ]])->assertCreated();

        $named = Task::where('external_id', 'm:1')->first();
        $this->assertNull($named->assigned_to);
        $this->assertSame("For: Ngozi\n\nTwo pages.", $named->description);
        $this->assertSame('https://meenits.test/open/meeting/7?x=1', $named->toArray()['meeting_link']);

        $older = Task::where('external_id', 'm:2')->first();
        $this->assertNull($older->description);
        $this->assertSame('https://meenits.test/open/meeting/8', $older->meeting_link);

        // The board shows the "From meeting" tag for this source.
        $this->assertSame('meenits', $older->source_app);
        $this->assertStringContainsString("source_app === 'meenits'", file_get_contents(resource_path('js/lib/tasks.js')));
    }

    public function test_a_task_typed_by_hand_has_no_meeting_link(): void
    {
        $this->assertNull((new Task(['title' => 'Mine']))->meeting_link);
        $this->assertNull((new Task(['title' => 'Mine']))->meeting_player);
    }

    public function test_the_player_address_is_always_on_meenits(): void
    {
        config(['services.meenits.url' => 'https://meenits.test']);
        $player = fn (array $task) => (new Task)->forceFill($task + ['source_app' => 'meenits'])->toArray()['meeting_player'];

        $this->assertSame('https://meenits.test/open/meeting/7/player?item=41', $player([
            'external_id' => 'meenits:actionitem:41',
            'source_ref' => ['meeting_id' => 7, 'meeting_url' => 'https://evil.test/open/meeting/7'],
        ]));
        $this->assertSame('https://meenits.test/open/meeting/7/player', $player(['external_id' => 'other:41', 'source_ref' => ['meeting_id' => '7']]));
        $this->assertNull($player(['source_ref' => ['meeting_id' => '7/../../x']]));
        $this->assertNull($player(['source_ref' => null]));
        $this->assertNull($player(['source_app' => 'elsewhere', 'source_ref' => ['meeting_id' => 7]]));
    }

    public function test_each_meeting_gets_its_own_board_under_the_chosen_project(): void
    {
        $connector = $this->connector();
        $team = $connector->currentTeam();
        $emr = Project::withoutGlobalScope('team')->create([
            'team_id' => $team->id, 'user_id' => $connector->id, 'name' => 'EMR',
        ]);

        $push = fn (string $title, string $key, int $item) => $this->postJson('/api/tasks/bulk', [
            'project_id' => $emr->id,
            'board' => $title,
            'board_key' => $key,
            'tasks' => [['title' => "Task {$item}", 'external_id' => "meenits:actionitem:{$item}"]],
        ]);

        $push('Kickoff with Acme', 'meenits:meeting:11', 1)->assertCreated();
        $push('Review with Acme', 'meenits:meeting:12', 2)->assertCreated();

        $boards = Board::withoutGlobalScope('team')->where('team_id', $team->id)->get();
        $this->assertCount(2, $boards, 'two meetings should make two boards');
        $this->assertEqualsCanonicalizing(['Kickoff with Acme', 'Review with Acme'], $boards->pluck('name')->all());
        $this->assertSame([$emr->id, $emr->id], $boards->pluck('project_id')->all());
    }

    public function test_pushing_the_same_meeting_again_adds_to_its_board(): void
    {
        $connector = $this->connector();
        $team = $connector->currentTeam();

        $this->postJson('/api/tasks/bulk', [
            'board' => 'Kickoff with Acme',
            'board_key' => 'meenits:meeting:11',
            'tasks' => [['title' => 'First', 'external_id' => 'meenits:actionitem:1']],
        ])->assertCreated();

        // The meeting was retitled in Meenits and the board renamed here. Neither
        // should split the board in two, and neither should be overwritten.
        $board = Board::withoutGlobalScope('team')->where('external_key', 'meenits:meeting:11')->firstOrFail();
        $board->update(['name' => 'Acme — kickoff notes']);

        $this->postJson('/api/tasks/bulk', [
            'board' => 'Kickoff with Acme (edited)',
            'board_key' => 'meenits:meeting:11',
            'tasks' => [['title' => 'Second', 'external_id' => 'meenits:actionitem:2']],
        ])->assertCreated()->assertJsonPath('board.id', $board->id);

        $this->assertSame(1, Board::withoutGlobalScope('team')->where('team_id', $team->id)->count());
        $this->assertSame('Acme — kickoff notes', $board->fresh()->name);
        $this->assertSame(2, $board->tasks()->count());
    }

    public function test_a_push_cannot_file_a_board_under_another_workspaces_project(): void
    {
        $this->connector();
        $stranger = User::factory()->create();
        $theirs = Project::withoutGlobalScope('team')->create([
            'team_id' => Team::createPersonalFor($stranger)->id, 'user_id' => $stranger->id, 'name' => 'Private',
        ]);

        $this->postJson('/api/tasks/bulk', [
            'project_id' => $theirs->id,
            'tasks' => [['title' => 'Nope', 'external_id' => 'meenits:actionitem:9']],
        ])->assertStatus(422)->assertJsonValidationErrors('project_id');

        $this->assertSame(0, $theirs->boards()->count());
        $this->assertDatabaseMissing('tasks', ['title' => 'Nope']);
    }

    public function test_a_named_project_is_created_once_and_reused(): void
    {
        $connector = $this->connector();

        foreach ([1, 2] as $i) {
            $this->postJson('/api/tasks/bulk', [
                'project_name' => 'EMR',
                'board' => "Meeting {$i}",
                'board_key' => "meenits:meeting:{$i}",
                'tasks' => [['title' => "Task {$i}", 'external_id' => "meenits:actionitem:{$i}"]],
            ])->assertCreated()->assertJsonPath('project.name', 'EMR');
        }

        $projects = Project::withoutGlobalScope('team')
            ->where('team_id', $connector->currentTeam()->id)->where('name', 'EMR')->get();

        $this->assertCount(1, $projects);
        $this->assertSame(2, $projects->first()->boards()->count());
    }

    public function test_the_project_list_shows_only_the_callers_workspace(): void
    {
        $connector = $this->connector();
        $team = $connector->currentTeam();
        Project::withoutGlobalScope('team')->create(['team_id' => $team->id, 'user_id' => $connector->id, 'name' => 'EMR']);

        $stranger = User::factory()->create();
        Project::withoutGlobalScope('team')->create([
            'team_id' => Team::createPersonalFor($stranger)->id, 'user_id' => $stranger->id, 'name' => 'Private',
        ]);

        $this->getJson('/api/projects')
            ->assertOk()
            ->assertJsonCount(1, 'projects')
            ->assertJsonPath('projects.0.name', 'EMR')
            ->assertJsonPath('projects.0.boards_count', 0);
    }

    public function test_the_project_list_creates_nothing_for_a_workspace_that_has_none(): void
    {
        $this->connector();

        $this->getJson('/api/projects?'.http_build_query([
            'workspace' => ['type' => 'team', 'meenits_org_uuid' => 'org-not-here', 'name' => 'Acme'],
        ]))->assertOk()->assertJsonCount(0, 'projects');

        $this->assertDatabaseMissing('teams', ['meenits_org_uuid' => 'org-not-here']);
    }
}
