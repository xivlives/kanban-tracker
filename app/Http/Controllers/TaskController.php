<?php

namespace App\Http\Controllers;

use App\Models\Board;
use App\Models\Task;
use App\Services\TaskService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TaskController extends Controller
{
    public function __construct(
        protected TaskService $taskService
    ) {}

    public function store(Request $request): RedirectResponse
    {
        // `project_id` is what the current frontend still sends for a board; it is
        // accepted as an alias until the UI pass renames it. Prefer `board_id`.
        if (! $request->filled('board_id') && $request->filled('project_id')) {
            $request->merge(['board_id' => $request->input('project_id')]);
        }

        $validated = $request->validate([
            'board_id'    => 'required|exists:boards,id',
            'title'       => 'required|string|max:255',
            'description' => 'nullable|string',
            'status'      => 'required|in:pending,in-progress,in-review,done',
            'label'       => 'nullable|string|max:50',
            'priority'    => 'nullable|in:low,medium,high,urgent',
            'assigned_to' => 'nullable|exists:users,id',
            'due_date'    => 'nullable|date',
        ]);

        // Team-scoped: findOrFail honours the Board global scope (404 if not in
        // one of the user's teams). Assignee must belong to that board's team.
        $board = Board::findOrFail($validated['board_id']);
        $this->assertAssigneeInTeam($board, $validated['assigned_to'] ?? null);

        $this->taskService->createTask($validated);

        return back()->with('success', 'Task created successfully.');
    }

    public function update(Request $request, Task $task): RedirectResponse
    {
        $this->authorizeTaskOwnership($request, $task);

        $validated = $request->validate([
            'title'       => 'sometimes|required|string|max:255',
            'description' => 'nullable|string',
            'status'      => 'sometimes|required|in:pending,in-progress,in-review,done',
            'label'       => 'nullable|string|max:50',
            'priority'    => 'nullable|in:low,medium,high,urgent',
            'assigned_to' => 'nullable|exists:users,id',
            'due_date'    => 'nullable|date',
        ]);

        $this->assertAssigneeInTeam($task->board, $validated['assigned_to'] ?? null);

        $this->taskService->updateTask($task, $validated);

        return back()->with('success', 'Task updated successfully.');
    }

    public function updateStatus(Request $request, Task $task): RedirectResponse
    {
        $this->authorizeTaskOwnership($request, $task);

        $validated = $request->validate([
            'status' => 'required|in:pending,in-progress,in-review,done',
        ]);

        $this->taskService->updateTaskStatus($task, $validated['status']);

        return back();
    }

    /**
     * Reorder tasks within a column after a drag & drop.
     * Accepts an array of { id, sort_order } for the destination column.
     */
    public function reorder(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tasks'              => 'required|array',
            'tasks.*.id'         => 'required|integer|exists:tasks,id',
            'tasks.*.sort_order' => 'required|integer|min:0',
        ]);

        foreach ($validated['tasks'] as $item) {
            $task = Task::find($item['id']);
            if ($task) {
                // Verify access through the board's team (global scope applies)
                $ownsBoard = Board::whereKey($task->board_id)->exists();
                if ($ownsBoard) {
                    $task->update(['sort_order' => $item['sort_order']]);
                }
            }
        }

        return response()->json(['status' => 'ok']);
    }

    public function destroy(Request $request, Task $task): RedirectResponse
    {
        $this->authorizeTaskOwnership($request, $task);

        $this->taskService->deleteTask($task);

        return back()->with('success', 'Task deleted successfully.');
    }

    protected function authorizeTaskOwnership(Request $request, Task $task): void
    {
        // Board global scope means this only matches boards in the user's teams.
        abort_unless(Board::whereKey($task->board_id)->exists(), 403);
    }

    /** A task's assignee, if set, must be a member of the board's team. */
    protected function assertAssigneeInTeam(Board $board, $assigneeId): void
    {
        if (! empty($assigneeId)) {
            abort_unless(
                $board->team->users()->whereKey($assigneeId)->exists(),
                422,
                'Assignee must be a member of this board\'s team.'
            );
        }
    }
}