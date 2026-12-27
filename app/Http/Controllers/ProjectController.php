<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProjectController extends Controller
{
    /**
     * What the header, the filters and the task dialogs need on every project view.
     *
     * @return array<string, mixed>
     */
    private function shared(Project $project): array
    {
        $project->loadCount(['tasks', 'tasks as done_tasks_count' => fn ($query) => $query->where('status', 'done')]);

        return [
            // Without the relation, so the page is not sent the whole team record.
            'project' => $project->withoutRelations(),
            // Only people in the project's team can be given its tasks.
            'users' => $project->team->users()->get(['users.id', 'users.name', 'users.email']),
            'labels' => $project->tasks()->whereNotNull('label')->distinct()->pluck('label')->sort()->values(),
        ];
    }

    public function index(Request $request): Response
    {
        $team = $request->user()->currentTeam();
        $projects = $team ? $team->projects()->withCount('tasks')->get() : collect();

        return Inertia::render('Projects/Index', [
            'projects' => $projects,
        ]);
    }

    public function show(Project $project): Response
    {
        abort_unless(auth()->user()->belongsToTeam($project->team), 403);

        $tasks = $project->tasks()
            ->with('assignedUser')
            ->orderBy('sort_order', 'asc')
            ->get()
            ->groupBy('status');

        return Inertia::render('Projects/Show', [
            ...$this->shared($project),
            'tasks' => [
                'pending'     => $tasks->get('pending', collect())->values(),
                'in-progress' => $tasks->get('in-progress', collect())->values(),
                'in-review'   => $tasks->get('in-review', collect())->values(),
                'done'        => $tasks->get('done', collect())->values(),
            ],
        ]);
    }

    /** Summary: project overview — counts, progress, breakdowns, recent activity. */
    public function summary(Project $project): Response
    {
        abort_unless(auth()->user()->belongsToTeam($project->team), 403);

        $tasks = $project->tasks()->with('assignedUser')->get();

        $byStatus = $tasks->groupBy('status')->map->count();
        $byPriority = $tasks->groupBy('priority')->map->count();
        $byAssignee = $tasks->groupBy(fn ($t) => $t->assignedUser?->name ?? 'Unassigned')->map->count();
        $done = (int) ($byStatus['done'] ?? 0);

        return Inertia::render('Projects/Summary', [
            ...$this->shared($project),
            'stats' => [
                'total' => $tasks->count(),
                'done' => $done,
                'in_progress' => (int) ($byStatus['in-progress'] ?? 0),
                'todo' => (int) ($byStatus['pending'] ?? 0),
                'in_review' => (int) ($byStatus['in-review'] ?? 0),
                'progress' => $tasks->count() ? (int) round($done / $tasks->count() * 100) : 0,
            ],
            'byStatus' => $byStatus,
            'byPriority' => $byPriority,
            'byAssignee' => $byAssignee,
            'late' => $tasks->filter(fn ($t) => $t->status !== 'done' && $t->due_date?->lt(today()))->count(),
            'recent' => $tasks->sortByDesc('updated_at')->take(6)->values(),
        ]);
    }

    /** Timeline (roadmap) — backed by due/created dates. */
    public function timeline(Project $project): Response
    {
        abort_unless(auth()->user()->belongsToTeam($project->team), 403);

        $tasks = $project->tasks()->with('assignedUser')->orderBy('due_date')->get();

        return Inertia::render('Projects/Timeline', [
            ...$this->shared($project),
            'tasks' => $tasks,
        ]);
    }

    /** Backlog: everything not yet Done, prioritised. */
    public function backlog(Project $project): Response
    {
        abort_unless(auth()->user()->belongsToTeam($project->team), 403);

        $tasks = $project->tasks()
            ->with('assignedUser')
            ->where('status', '!=', 'done')
            ->orderByRaw("FIELD(priority,'urgent','high','medium','low')")
            ->orderBy('sort_order')
            ->get();

        return Inertia::render('Projects/Backlog', [
            ...$this->shared($project),
            'tasks' => $tasks,
        ]);
    }

    /** Calendar: tasks by due date; tasks without one are listed beside the month. */
    public function calendar(Project $project): Response
    {
        abort_unless(auth()->user()->belongsToTeam($project->team), 403);

        $tasks = $project->tasks()
            ->with('assignedUser')
            ->orderBy('due_date')
            ->get();

        return Inertia::render('Projects/Calendar', [
            ...$this->shared($project),
            'tasks' => $tasks,
        ]);
    }

    /** Flat list (table) of every task in the project. */
    public function list(Project $project): Response
    {
        abort_unless(auth()->user()->belongsToTeam($project->team), 403);

        $tasks = $project->tasks()
            ->with('assignedUser')
            ->orderByRaw("FIELD(status,'pending','in-progress','in-review','done')")
            ->orderBy('sort_order')
            ->get();

        return Inertia::render('Projects/List', [
            ...$this->shared($project),
            'tasks' => $tasks,
        ]);
    }

    /** Goals — placeholder until a goals model exists. */
    public function goals(Project $project): Response
    {
        abort_unless(auth()->user()->belongsToTeam($project->team), 403);

        return Inertia::render('Projects/Goals', [
            ...$this->shared($project),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
        ]);

        $team = $request->user()->currentTeam();
        $project = $team->projects()->create(array_merge($validated, [
            'user_id' => $request->user()->id,
        ]));

        return redirect()->route('projects.show', $project)
            ->with('success', 'Project created');
    }

    public function update(Request $request, Project $project): RedirectResponse
    {
        abort_unless(auth()->user()->belongsToTeam($project->team), 403);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
        ]);

        $project->update($validated);

        return back()->with('success', 'Project updated');
    }

    public function destroy(Project $project): RedirectResponse
    {
        abort_unless(auth()->user()->belongsToTeam($project->team), 403);

        $project->delete();

        return redirect()->route('dashboard')
            ->with('success', 'Project deleted');
    }
}