<?php

namespace App\Http\Controllers;

use App\Models\Project;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * A project: the container boards sit in. Team → Project → Board → Task.
 *
 * Added by the 2026_12_28 split. What used to be called a project is now a Board;
 * see BoardController.
 */
class ProjectController extends Controller
{
    /** Boards with the per-status counts the cards show. */
    private function boardsOf(Project $project)
    {
        return $project->boards()
            ->withCount([
                'tasks',
                'tasks as pending_tasks_count' => fn ($q) => $q->where('status', 'pending'),
                'tasks as in_progress_tasks_count' => fn ($q) => $q->where('status', 'in-progress'),
                'tasks as in_review_tasks_count' => fn ($q) => $q->where('status', 'in-review'),
                'tasks as done_tasks_count' => fn ($q) => $q->where('status', 'done'),
            ])
            ->orderBy('name')
            ->get();
    }

    public function index(Request $request): Response
    {
        $team = $request->user()->currentTeam();

        $projects = $team
            ? $team->projects()
                ->with(['boards' => fn ($q) => $q->withCount('tasks')->orderBy('name')])
                ->withCount('boards')
                ->orderBy('name')
                ->get()
            : collect();

        return Inertia::render('Projects/Index', [
            'projects' => $projects,
        ]);
    }

    public function show(Project $project): Response
    {
        abort_unless(auth()->user()->belongsToTeam($project->team), 403);

        return Inertia::render('Projects/Show', [
            'project' => $project->withoutRelations(),
            'boards' => $this->boardsOf($project),
            'users' => $project->team->users()->get(['users.id', 'users.name', 'users.email']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
        ]);

        $team = $request->user()->currentTeam();

        abort_unless($team, 403, 'Join or create a workspace first.');

        $project = $team->projects()->create([
            ...$validated,
            'user_id' => $request->user()->id,
        ]);

        return redirect()->route('projects.show', $project)
            ->with('success', 'Project created');
    }

    public function update(Request $request, Project $project): RedirectResponse
    {
        abort_unless(auth()->user()->belongsToTeam($project->team), 403);

        $project->update($request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
        ]));

        return back()->with('success', 'Project updated');
    }

    /**
     * Deleting a project would cascade to its boards and every task on them, so a
     * project that still holds boards is not deleted: move or delete them first.
     * One slip should not take a quarter of work with it.
     */
    public function destroy(Project $project): RedirectResponse
    {
        abort_unless(auth()->user()->belongsToTeam($project->team), 403);

        $boards = $project->boards()->count();

        if ($boards > 0) {
            return back()->with('error', "{$project->name} still holds {$boards} ".($boards === 1 ? 'board' : 'boards').'. Move or delete them first.');
        }

        $project->delete();

        return redirect()->route('projects.index')->with('success', 'Project deleted');
    }
}
