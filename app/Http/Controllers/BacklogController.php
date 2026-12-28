<?php

namespace App\Http\Controllers;

use App\Models\Task;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BacklogController extends Controller
{
    /**
     * The Backlog shows all tasks across the user's projects that are still
     * in "pending" status — essentially work that hasn't been started yet.
     * Users can drag tasks from here into the board or bulk-manage them.
     */
    public function index(Request $request): Response
    {
        $team = $request->user()->currentTeam();
        $boardIds = $team ? $team->boards()->pluck('id') : collect();

        $tasks = Task::whereIn('board_id', $boardIds)
            ->where('status', 'pending')
            ->with(['board:id,name', 'assignedUser:id,name'])
            ->orderBy('sort_order', 'asc')
            ->orderBy('created_at', 'desc')
            ->get();

        $labels = Task::whereIn('board_id', $boardIds)
            ->whereNotNull('label')
            ->distinct()
            ->pluck('label')
            ->sort()
            ->values();

        $boards = $team ? $team->boards()->get(['id', 'name']) : collect();

        return Inertia::render('Backlog/Index', [
            'tasks' => $tasks,
            'labels' => $labels,
            'projects' => $boards,
            'users' => $team ? $team->users()->get(['users.id', 'users.name']) : collect(),
        ]);
    }
}
