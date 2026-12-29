<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\TakesWorkspaceSeat;
use App\Models\Board;
use App\Models\Project;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * A board: one kanban list of tasks, inside a project. Usually one meeting's worth.
 */
class BoardController extends Controller
{
    use TakesWorkspaceSeat;

    /**
     * What the header, the breadcrumb, the filters and the task dialogs need on
     * every board view.
     *
     * @return array<string, mixed>
     */
    private function shared(Board $board): array
    {
        $board->loadCount(['tasks', 'tasks as done_tasks_count' => fn ($query) => $query->where('status', 'done')]);

        return [
            // Without the relations, so the page is not sent the whole team record.
            'board' => $board->withoutRelations(),
            // The container, for the breadcrumb. Null only for a board the backfill
            // could not file, which the UI shows as "Unfiled".
            'project' => $board->project?->withoutRelations(),
            // Every project the board could be moved into — its own team's only.
            'projects' => $board->team->projects()->orderBy('name')->get(['id', 'name']),
            // Only people in the board's team can be given its tasks.
            'users' => $board->team->users()->get(['users.id', 'users.name', 'users.email']),
            'labels' => $board->tasks()->whereNotNull('label')->distinct()->pluck('label')->sort()->values(),
        ];
    }

    /**
     * The board — and the link Meenits gives people for a meeting's action items.
     *
     * Someone opening their organisation's board for the first time has no seat on
     * its Trac team yet, so the board is found without the team scope and the seat is
     * taken first; otherwise a legitimate member would meet a "not found" page.
     */
    public function show(Request $request, int $board): Response|RedirectResponse
    {
        $model = Board::withoutGlobalScope('team')->with('team')->find($board);
        $team = $model?->team;
        $user = $request->user();

        if (! $team) {
            return redirect()->route('dashboard')->with('error', 'That board no longer exists.');
        }

        if (! $user->belongsToTeam($team)) {
            $org = $team->meenits_org_uuid ? $this->meenitsOrg($team->meenits_org_uuid) : null;

            if (! $org) {
                return redirect()->route('dashboard')
                    ->with('error', "You don't have access to that board. Ask a workspace admin to add you.");
            }

            $this->takeSeat($user, $org);
        } elseif ($user->currentTeam()?->id !== $team->id) {
            // Arrived from another workspace (a Meenits link, a bookmark): switch to it,
            // so the sidebar and every list on the page agree with what is on screen.
            session(['current_team_id' => $team->id]);
            $user->forgetCurrentTeam();
        }

        $tasks = $model->tasks()
            ->with('assignedUser')
            ->orderBy('sort_order', 'asc')
            ->get()
            ->groupBy('status');

        return Inertia::render('Boards/Show', [
            ...$this->shared($model),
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

        return Inertia::render('Boards/Summary', [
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

        return Inertia::render('Boards/Timeline', [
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

        return Inertia::render('Boards/Backlog', [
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

        return Inertia::render('Boards/Calendar', [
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

        return Inertia::render('Boards/List', [
            ...$this->shared($board),
            'tasks' => $tasks,
        ]);
    }

    /** Goals — placeholder until a goals model exists. */
    public function goals(Board $board): Response
    {
        abort_unless(auth()->user()->belongsToTeam($board->team), 403);

        return Inertia::render('Boards/Goals', [
            ...$this->shared($board),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'project_id' => 'required|integer',
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
        ]);

        // The Project global scope means findOrFail only matches a project in one of
        // the user's teams, so a board cannot be filed into someone else's project.
        $project = Project::findOrFail($validated['project_id']);

        $board = $project->boards()->create([
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
            'team_id' => $project->team_id,
            'user_id' => $request->user()->id,
        ]);

        return redirect()->route('boards.show', $board)
            ->with('success', 'Board created');
    }

    public function update(Request $request, Board $board): RedirectResponse
    {
        abort_unless(auth()->user()->belongsToTeam($board->team), 403);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
            'project_id' => 'nullable|integer',
        ]);

        // Moving a board to another project: same scope guard as creating one.
        if (! empty($validated['project_id']) && $validated['project_id'] != $board->project_id) {
            $project = Project::findOrFail($validated['project_id']);
            $validated['team_id'] = $project->team_id;
        } else {
            unset($validated['project_id']);
        }

        $board->update($validated);

        return back()->with('success', 'Board updated');
    }

    public function destroy(Board $board): RedirectResponse
    {
        abort_unless(auth()->user()->belongsToTeam($board->team), 403);

        $project = $board->project;
        $board->delete();

        return redirect()->route($project ? 'projects.show' : 'dashboard', $project ? [$project->id] : [])
            ->with('success', 'Board deleted');
    }
}
