<?php

namespace App\Http\Controllers;

use App\Models\Board;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * A board: one kanban list of tasks, inside a project.
 *
 * Was ProjectController until the 2026_12_28 split. The Inertia page names and
 * prop keys below still say "project" — they are renamed in the UI pass, along
 * with the routes, so that this change stays database-and-models only.
 */
class BoardController extends Controller
{
    /**
     * What the header, the filters and the task dialogs need on every board view.
     *
     * @return array<string, mixed>
     */
    private function shared(Board $board): array
    {
        $board->loadCount(['tasks', 'tasks as done_tasks_count' => fn ($query) => $query->where('status', 'done')]);

        return [
            // Without the relation, so the page is not sent the whole team record.
            'project' => $board->withoutRelations(),
            // Only people in the board's team can be given its tasks.
            'users' => $board->team->users()->get(['users.id', 'users.name', 'users.email']),
            'labels' => $board->tasks()->whereNotNull('label')->distinct()->pluck('label')->sort()->values(),
        ];
    }

    public function index(Request $request): Response
    {
        $team = $request->user()->currentTeam();
        $boards = $team ? $team->boards()->withCount('tasks')->get() : collect();

        return Inertia::render('Projects/Index', [
            'projects' => $boards,
        ]);
    }

    public function show(Board $board): Response
    {
        abort_unless(auth()->user()->belongsToTeam($board->team), 403);

        $tasks = $board->tasks()
            ->with('assignedUser')
            ->orderBy('sort_order', 'asc')
            ->get()
            ->groupBy('status');

        return Inertia::render('Projects/Show', [
            ...$this->shared($board),
            'tasks' => [
                'pending'     => $tasks->get('pending', collect())->values(),
                'in-progress' => $tasks->get('in-progress', collect())->values(),
                'in-review'   => $tasks->get('in-review', collect())->values(),
                'done'        => $tasks->get('done', collect())->values(),
            ],
        ]);
    }

    /** Summary: board overview — counts, progress, breakdowns, recent activity. */
    public function summary(Board $board): Response
    {
        abort_unless(auth()->user()->belongsToTeam($board->team), 403);

        $tasks = $board->tasks()->with('assignedUser')->get();

        $byStatus = $tasks->groupBy('status')->map->count();
        $byPriority = $tasks->groupBy('priority')->map->count();
        $byAssignee = $tasks->groupBy(fn ($t) => $t->assignedUser?->name ?? 'Unassigned')->map->count();
        $done = (int) ($byStatus['done'] ?? 0);

        return Inertia::render('Projects/Summary', [
            ...$this->shared($board),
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
    public function timeline(Board $board): Response
    {
        abort_unless(auth()->user()->belongsToTeam($board->team), 403);

        $tasks = $board->tasks()->with('assignedUser')->orderBy('due_date')->get();

        return Inertia::render('Projects/Timeline', [
            ...$this->shared($board),
            'tasks' => $tasks,
        ]);
    }

    /** Backlog: everything not yet Done, prioritised. */
    public function backlog(Board $board): Response
    {
        abort_unless(auth()->user()->belongsToTeam($board->team), 403);

        $tasks = $board->tasks()
            ->with('assignedUser')
            ->where('status', '!=', 'done')
            ->orderByRaw("FIELD(priority,'urgent','high','medium','low')")
            ->orderBy('sort_order')
            ->get();

        return Inertia::render('Projects/Backlog', [
            ...$this->shared($board),
            'tasks' => $tasks,
        ]);
    }

    /** Calendar: tasks by due date; tasks without one are listed beside the month. */
    public function calendar(Board $board): Response
    {
        abort_unless(auth()->user()->belongsToTeam($board->team), 403);

        $tasks = $board->tasks()
            ->with('assignedUser')
            ->orderBy('due_date')
            ->get();

        return Inertia::render('Projects/Calendar', [
            ...$this->shared($board),
            'tasks' => $tasks,
        ]);
    }

    /** Flat list (table) of every task on the board. */
    public function list(Board $board): Response
    {
        abort_unless(auth()->user()->belongsToTeam($board->team), 403);

        $tasks = $board->tasks()
            ->with('assignedUser')
            ->orderByRaw("FIELD(status,'pending','in-progress','in-review','done')")
            ->orderBy('sort_order')
            ->get();

        return Inertia::render('Projects/List', [
            ...$this->shared($board),
            'tasks' => $tasks,
        ]);
    }

    /** Goals — placeholder until a goals model exists. */
    public function goals(Board $board): Response
    {
        abort_unless(auth()->user()->belongsToTeam($board->team), 403);

        return Inertia::render('Projects/Goals', [
            ...$this->shared($board),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
        ]);

        $team = $request->user()->currentTeam();
        $board = $team->boards()->create(array_merge($validated, [
            'user_id' => $request->user()->id,
        ]));

        return redirect()->route('projects.show', $board)
            ->with('success', 'Board created');
    }

    public function update(Request $request, Board $board): RedirectResponse
    {
        abort_unless(auth()->user()->belongsToTeam($board->team), 403);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
        ]);

        $board->update($validated);

        return back()->with('success', 'Board updated');
    }

    public function destroy(Board $board): RedirectResponse
    {
        abort_unless(auth()->user()->belongsToTeam($board->team), 403);

        $board->delete();

        return redirect()->route('dashboard')
            ->with('success', 'Board deleted');
    }
}