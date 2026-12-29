<?php

namespace Tests\Feature;

use App\Models\Board;
use App\Models\Project;
use App\Models\Task;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Switching workspace should hide the other workspace's work.
 *
 * The team scope used to span every team you belong to, so a board from the
 * workspace next door stayed open — and editable — after you switched. It is
 * now bounded to the workspace you are actually in. The one door across is
 * boards.show, which switches you over first.
 */
class BoardScopeTest extends TestCase
{
    use RefreshDatabase;

    /** A user in two workspaces, each with a project and a board. */
    private function twoWorkspaces(): array
    {
        $user = User::factory()->create();

        $here = Team::create(['name' => 'Here', 'slug' => 'here', 'owner_id' => $user->id]);
        $there = Team::create(['name' => 'There', 'slug' => 'there', 'owner_id' => $user->id]);
        $here->users()->attach($user->id, ['role' => 'owner', 'joined_at' => now()]);
        $there->users()->attach($user->id, ['role' => 'member', 'joined_at' => now()]);

        $make = function (Team $team, string $name) use ($user) {
            $project = Project::withoutGlobalScope('team')->create([
                'user_id' => $user->id, 'team_id' => $team->id, 'name' => $name . ' project',
            ]);

            return [$project, Board::withoutGlobalScope('team')->create([
                'user_id' => $user->id, 'team_id' => $team->id,
                'project_id' => $project->id, 'name' => $name . ' board',
            ])];
        };

        [$hereProject, $hereBoard] = $make($here, 'Here');
        [$thereProject, $thereBoard] = $make($there, 'There');

        return compact('user', 'here', 'there', 'hereProject', 'hereBoard', 'thereProject', 'thereBoard');
    }

    public function test_a_board_in_another_workspace_is_invisible_while_you_are_here(): void
    {
        ['user' => $user, 'here' => $here, 'hereBoard' => $hereBoard, 'thereBoard' => $thereBoard] = $this->twoWorkspaces();

        $this->actingAs($user);
        session(['current_team_id' => $here->id]);

        $ids = Board::query()->pluck('id')->all();

        $this->assertContains($hereBoard->id, $ids);
        $this->assertNotContains($thereBoard->id, $ids, 'The other workspace\'s board is still visible.');
        $this->assertNull(Board::find($thereBoard->id));
        $this->assertNull(Project::find($thereBoard->project_id));
    }

    public function test_the_board_page_switches_you_over_instead_of_refusing(): void
    {
        ['user' => $user, 'here' => $here, 'there' => $there, 'thereBoard' => $thereBoard] = $this->twoWorkspaces();

        $response = $this->actingAs($user)
            ->withSession(['current_team_id' => $here->id])
            ->get('/boards/' . $thereBoard->id);

        $response->assertOk();
        $this->assertSame($there->id, session('current_team_id'), 'Opening the board should move you into its workspace.');
    }

    public function test_a_board_tab_link_from_another_workspace_lands_on_the_board(): void
    {
        ['user' => $user, 'here' => $here, 'there' => $there, 'thereBoard' => $thereBoard] = $this->twoWorkspaces();

        // Bound to the current workspace, the tab's binding misses. It should be
        // handed to boards.show rather than dead-ending on a 404.
        $this->actingAs($user)
            ->withSession(['current_team_id' => $here->id])
            ->get('/boards/' . $thereBoard->id . '/summary')
            ->assertRedirect('/boards/' . $thereBoard->id);

        $this->actingAs($user)
            ->withSession(['current_team_id' => $here->id])
            ->get('/boards/' . $thereBoard->id . '/list')
            ->assertRedirect('/boards/' . $thereBoard->id);
    }

    public function test_a_task_cannot_be_filed_on_a_board_in_the_other_workspace(): void
    {
        ['user' => $user, 'here' => $here, 'thereBoard' => $thereBoard] = $this->twoWorkspaces();

        $this->actingAs($user)
            ->withSession(['current_team_id' => $here->id])
            ->post('/tasks', ['board_id' => $thereBoard->id, 'title' => 'Sneaky', 'status' => 'pending'])
            ->assertNotFound();

        $this->assertDatabaseMissing('tasks', ['title' => 'Sneaky']);
    }

    public function test_an_existing_task_in_the_other_workspace_cannot_be_moved(): void
    {
        ['user' => $user, 'here' => $here, 'thereBoard' => $thereBoard] = $this->twoWorkspaces();

        $task = Task::create([
            'board_id' => $thereBoard->id, 'title' => 'Theirs', 'status' => 'pending',
        ]);

        // authorizeTaskOwnership asks the board scope whether this board is yours.
        $this->actingAs($user)
            ->withSession(['current_team_id' => $here->id])
            ->put('/tasks/' . $task->id, ['title' => 'Mine now', 'status' => 'done'])
            ->assertForbidden();

        $this->assertDatabaseHas('tasks', ['id' => $task->id, 'title' => 'Theirs']);
    }

    public function test_switching_workspace_mid_request_is_not_served_from_the_memo(): void
    {
        ['user' => $user, 'here' => $here, 'there' => $there, 'hereBoard' => $hereBoard, 'thereBoard' => $thereBoard] = $this->twoWorkspaces();

        $this->actingAs($user);
        session(['current_team_id' => $here->id]);

        $this->assertSame($here->id, $user->currentTeamId());

        session(['current_team_id' => $there->id]);
        $user->forgetCurrentTeam();

        $this->assertSame($there->id, $user->currentTeamId());
        $this->assertSame([$thereBoard->id], Board::query()->pluck('id')->all());
        $this->assertNotContains($hereBoard->id, Board::query()->pluck('id')->all());
    }

    public function test_the_project_page_switches_you_over_instead_of_a_bare_404(): void
    {
        ['user' => $user, 'here' => $here, 'there' => $there, 'thereProject' => $thereProject] = $this->twoWorkspaces();

        $this->actingAs($user)
            ->withSession(['current_team_id' => $here->id])
            ->get('/projects/' . $thereProject->id)
            ->assertOk();

        $this->assertSame($there->id, session('current_team_id'));
    }

    public function test_a_project_you_do_not_belong_to_says_so_rather_than_404(): void
    {
        ['thereProject' => $thereProject] = $this->twoWorkspaces();

        $outsider = User::factory()->create();
        $own = Team::create(['name' => 'Mine', 'slug' => 'mine', 'owner_id' => $outsider->id]);
        $own->users()->attach($outsider->id, ['role' => 'owner', 'joined_at' => now()]);

        $this->actingAs($outsider)
            ->withSession(['current_team_id' => $own->id])
            ->get('/projects/' . $thereProject->id)
            ->assertRedirect('/dashboard')
            ->assertSessionHas('error');

        $this->assertSame($own->id, session('current_team_id'), 'A refusal must not move them.');
    }

    public function test_switching_away_from_a_board_does_not_bounce_you_back_into_its_workspace(): void
    {
        ['user' => $user, 'here' => $here, 'there' => $there, 'thereBoard' => $thereBoard] = $this->twoWorkspaces();

        // Open a board in "There", then switch to "Here" from that page.
        $this->actingAs($user)->withSession(['current_team_id' => $there->id])
            ->get('/boards/' . $thereBoard->id)->assertOk();

        $this->actingAs($user)
            ->withSession(['current_team_id' => $there->id])
            ->from('/boards/' . $thereBoard->id)
            ->post('/teams/' . $here->id . '/switch')
            ->assertRedirect('/dashboard');

        // Follow it: landing back on the board would put you straight back in
        // its workspace, which is exactly what used to undo the switch.
        $this->actingAs($user)->get('/dashboard')->assertOk();

        $this->assertSame($here->id, session('current_team_id'), 'The switch was undone by the board page.');
    }

    public function test_switching_from_a_neutral_page_still_returns_you_there(): void
    {
        ['user' => $user, 'here' => $here, 'there' => $there] = $this->twoWorkspaces();

        $this->actingAs($user)
            ->withSession(['current_team_id' => $there->id])
            ->from('/profile')
            ->post('/teams/' . $here->id . '/switch')
            ->assertRedirect('/profile');
    }

    public function test_with_no_current_workspace_nothing_is_visible(): void
    {
        $stranger = User::factory()->create();

        $this->twoWorkspaces();
        $this->actingAs($stranger);

        $this->assertSame([], Board::query()->pluck('id')->all());
        $this->assertSame([], Project::query()->pluck('id')->all());
    }
}
