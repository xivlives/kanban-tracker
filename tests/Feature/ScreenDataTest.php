<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Team;
use App\Models\TeamInvitation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/** The facts each screen shows are sent to it. */
class ScreenDataTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private Team $team;

    private Project $project;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create(['name' => 'Ada Obi']);
        $this->team = Team::createPersonalFor($this->user);
        $this->project = $this->team->projects()->create(['name' => 'Website', 'user_id' => $this->user->id]);
        $this->actingAs($this->user);
    }

    private function task(array $attributes): void
    {
        $this->project->tasks()->create(['title' => 'Draft', 'status' => 'pending', ...$attributes]);
    }

    public function test_project_pages_get_progress_people_and_labels(): void
    {
        $this->task(['label' => 'Design']);
        $this->task(['label' => 'Design', 'status' => 'done']);
        $this->task(['label' => 'Content']);

        $this->get(route('projects.show', $this->project))->assertInertia(fn (AssertableInertia $page) => $page
            ->where('project.tasks_count', 3)
            ->where('project.done_tasks_count', 1)
            ->missing('project.team')
            ->has('users', 1)
            ->where('users.0.name', 'Ada Obi')
            ->where('labels', ['Content', 'Design']));
    }

    public function test_calendar_includes_tasks_without_a_date(): void
    {
        $this->task(['title' => 'Dated', 'due_date' => today()]);
        $this->task(['title' => 'Undated']);

        $this->get(route('projects.calendar', $this->project))
            ->assertInertia(fn (AssertableInertia $page) => $page->has('tasks', 2));
    }

    public function test_summary_counts_only_unfinished_past_tasks_as_late(): void
    {
        $this->task(['due_date' => today()->subDay()]);
        $this->task(['due_date' => today()->subDay(), 'status' => 'done']);
        $this->task(['due_date' => today()]);
        $this->task([]);

        $this->get(route('projects.summary', $this->project))
            ->assertInertia(fn (AssertableInertia $page) => $page->where('late', 1));
    }

    public function test_issues_can_be_narrowed_to_unassigned_tasks(): void
    {
        $this->task(['title' => 'Mine', 'assigned_to' => $this->user->id]);
        $this->task(['title' => 'Nobody']);

        $this->get(route('issues.index', ['assigned_to' => 'none']))->assertInertia(fn (AssertableInertia $page) => $page
            ->has('tasks.data', 1)
            ->where('tasks.data.0.title', 'Nobody'));
    }

    public function test_messages_reach_the_page(): void
    {
        $this->withSession(['success' => 'Saved.'])->get(route('dashboard'))
            ->assertInertia(fn (AssertableInertia $page) => $page->where('flash.success', 'Saved.'));
    }

    public function test_integration_page_opens_when_a_token_exists(): void
    {
        $this->post(route('integration.tokens.store'), ['name' => 'Laptop'])->assertRedirect();

        $this->get(route('integration.index'))->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->has('tokens', 1)
            ->where('tokens.0.name', 'Laptop')
            ->where('tokens.0.created_at', $this->user->tokens()->first()->created_at->toIso8601String())
            ->where('tokens.0.last_used_at', null));
    }

    public function test_an_invitation_names_the_person_who_sent_it(): void
    {
        $invitation = (new TeamInvitation)->forceFill([
            'team_id' => $this->team->id, 'email' => 'new@example.com', 'role' => 'member',
            'token' => 'tok', 'invited_by' => $this->user->id, 'expires_at' => now()->addWeek(),
        ]);
        $invitation->save();

        $this->get(route('team.invitations.show', 'tok'))
            ->assertInertia(fn (AssertableInertia $page) => $page->where('invitation.inviter_name', 'Ada Obi'));
    }

    public function test_sign_in_links_to_the_meenits_password_reset(): void
    {
        config(['services.meenits.authorize_url' => 'https://meenits.test/oauth/authorize']);
        auth()->logout();

        $this->get(route('login'))->assertInertia(fn (AssertableInertia $page) => $page
            ->where('forgotUrl', 'https://meenits.test/forgot-password'));
    }
}
