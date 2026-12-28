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
 * Task keys ("MEE-1") are the board's own numbering, shown on the card and
 * searched. They count per board, so two boards may share a key, and a number
 * is never handed out twice on one board.
 */
class TaskKeyTest extends TestCase
{
    use RefreshDatabase;

    private function board(string $name): Board
    {
        $user = User::factory()->create();
        $team = Team::createPersonalFor($user);
        $project = Project::withoutGlobalScope('team')->create([
            'team_id' => $team->id, 'user_id' => $user->id, 'name' => 'General',
        ]);

        return Board::withoutGlobalScope('team')->create([
            'team_id' => $team->id, 'project_id' => $project->id, 'user_id' => $user->id, 'name' => $name,
        ]);
    }

    public function test_two_boards_with_alike_names_each_start_at_one(): void
    {
        // A board per meeting makes this ordinary — both prefixes are MEE.
        $first = $this->board('Meeting with Ada')->tasks()->create(['title' => 'One']);
        $second = $this->board('Meeting with Ben')->tasks()->create(['title' => 'Two']);

        $this->assertSame('MEE-1', $first->task_key);
        $this->assertSame('MEE-1', $second->task_key);
    }

    public function test_a_key_still_on_the_board_is_never_handed_out_again(): void
    {
        $board = $this->board('Kickoff');

        $first = $board->tasks()->create(['title' => 'One']);
        $board->tasks()->create(['title' => 'Two']);
        $board->tasks()->create(['title' => 'Three']);

        // Deleting from the middle leaves KIC-2 and KIC-3 in place. Numbering from
        // how many rows are left would offer KIC-3 again.
        $first->delete();
        $next = $board->tasks()->create(['title' => 'Four']);

        $this->assertSame('KIC-4', $next->task_key);
        $this->assertSame(3, Task::where('board_id', $board->id)->count());
    }
}
