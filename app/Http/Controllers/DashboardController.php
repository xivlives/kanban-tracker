<?php

namespace App\Http\Controllers;

use App\Models\Task;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(): Response
    {
        $team = auth()->user()->currentTeam();
        $boardIds = $team ? $team->boards()->pluck('id') : collect();

        // Boards nested under their project, so the dashboard reads as the hierarchy
        // does. Boards the backfill could not file come back under "Unfiled".
        $counts = [
            'tasks',
            'tasks as pending_tasks_count' => fn ($query) => $query->where('status', 'pending'),
            'tasks as in_progress_tasks_count' => fn ($query) => $query->where('status', 'in-progress'),
            'tasks as in_review_tasks_count' => fn ($query) => $query->where('status', 'in-review'),
            'tasks as done_tasks_count' => fn ($query) => $query->where('status', 'done'),
        ];

        $projects = $team
            ? $team->projects()
                ->with(['boards' => fn ($q) => $q->withCount($counts)->orderBy('name')])
                ->orderBy('name')
                ->get()
            : collect();

        $unfiled = $team
            ? $team->boards()->whereNull('project_id')->withCount($counts)->orderBy('name')->get()
            : collect();

        // My open tasks within the current team.
        $myTasks = Task::where('assigned_to', auth()->id())
            ->whereIn('board_id', $boardIds)
            ->where('status', '!=', 'done')
            ->with('board')
            ->orderBy('created_at', 'desc')
            ->get();

        return Inertia::render('Dashboard', [
            'projects' => $projects,
            'unfiled' => $unfiled,
            'myTasks' => $myTasks,
            'users' => $team ? $team->users()->get(['users.id', 'users.name']) : collect(),
            'labels' => Task::whereIn('board_id', $boardIds)->whereNotNull('label')->distinct()->pluck('label')->sort()->values(),
        ]);
    }
}