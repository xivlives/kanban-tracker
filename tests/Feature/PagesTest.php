<?php

namespace Tests\Feature;

use App\Models\Board;
use App\Models\Project;
use App\Models\Report;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Every signed-in page opens, and a task can go from created to deleted. */
class PagesTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private Project $project;

    private Board $board;

    protected function setUp(): void
    {
        parent::setUp();

        // MySQL's FIELD(), which the backlog and list queries sort with.
        DB::connection()->getPdo()->sqliteCreateFunction('FIELD', function ($value, ...$options) {
            $i = array_search($value, $options, true);

            return $i === false ? 0 : $i + 1;
        });

        $this->user = User::factory()->create();
        $team = Team::createPersonalFor($this->user);
        $this->project = $team->projects()->create(['name' => 'Client work', 'user_id' => $this->user->id]);
        $this->board = $this->project->boards()->create(['name' => 'Website', 'team_id' => $team->id, 'user_id' => $this->user->id]);
        $this->actingAs($this->user);
    }

    public static function pages(): array
    {
        return [
            ['dashboard', 'Dashboard'],
            ['backlog.index', 'Backlog/Index'],
            ['issues.index', 'Issues/Index'],
            ['reports.index', 'Reports/Index'],
            ['integration.index', 'Integration/Index'],
            ['team.members.index', 'Teams/Members'],
            ['profile.edit', 'Profile/Edit'],
            ['projects.index', 'Projects/Index'],
            ['projects.show', 'Projects/Show'],
            ['boards.show', 'Boards/Show'],
            ['boards.summary', 'Boards/Summary'],
            ['boards.timeline', 'Boards/Timeline'],
            ['boards.backlog', 'Boards/Backlog'],
            ['boards.calendar', 'Boards/Calendar'],
            ['boards.list', 'Boards/List'],
            ['boards.goals', 'Boards/Goals'],
        ];
    }

    #[DataProvider('pages')]
    public function test_page_opens(string $route, string $component): void
    {
        $this->board->tasks()->create(['title' => 'Draft', 'status' => 'pending', 'due_date' => now()->addDay()]);
        $params = match (true) {
            str_starts_with($route, 'boards.') => [$this->board],
            $route === 'projects.show' => [$this->project],
            default => [],
        };

        $this->get(route($route, $params))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component($component));
    }

    public function test_a_task_can_be_created_edited_moved_and_deleted(): void
    {
        $this->post(route('tasks.store'), [
            'board_id' => $this->board->id, 'title' => 'Draft', 'status' => 'pending',
        ])->assertSessionHasNoErrors()->assertRedirect();

        $task = $this->board->tasks()->firstOrFail();

        $this->put(route('tasks.update', $task), ['title' => 'Final'])->assertSessionHasNoErrors();
        $this->patch(route('tasks.updateStatus', $task), ['status' => 'done'])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('tasks', ['id' => $task->id, 'title' => 'Final', 'status' => 'done']);

        $this->delete(route('tasks.destroy', $task))->assertRedirect();
        $this->assertDatabaseMissing('tasks', ['id' => $task->id]);
    }

    public function test_a_board_can_be_moved_to_another_project(): void
    {
        $team = $this->user->currentTeam();
        $emr = $team->projects()->create(['name' => 'EMR', 'user_id' => $this->user->id]);

        $this->put(route('boards.update', $this->board), [
            'name' => $this->board->name,
            'project_id' => $emr->id,
        ])->assertSessionHasNoErrors();

        $this->assertDatabaseHas('boards', ['id' => $this->board->id, 'project_id' => $emr->id]);
    }

    public function test_a_board_cannot_be_moved_into_another_teams_project(): void
    {
        $other = User::factory()->create();
        $theirs = Team::createPersonalFor($other)->projects()->create(['name' => 'Theirs', 'user_id' => $other->id]);

        $this->put(route('boards.update', $this->board), [
            'name' => $this->board->name,
            'project_id' => $theirs->id,
        ])->assertNotFound();

        $this->assertDatabaseHas('boards', ['id' => $this->board->id, 'project_id' => $this->project->id]);
    }

    public function test_reports_show_only_the_users_own_projects(): void
    {
        $other = User::factory()->create();
        $theirs = Team::createPersonalFor($other)->boards()->create(['name' => 'Secret', 'user_id' => $other->id]);
        foreach ([$this->board, $theirs] as $board) {
            Report::create(['board_id' => $board->id, 'total_tasks' => 3, 'last_generated_at' => now()]);
        }

        $this->get(route('reports.index'))->assertInertia(fn (AssertableInertia $page) => $page
            ->has('reports', 1)
            ->where('reports.0.board_id', $this->board->id));
    }
}
