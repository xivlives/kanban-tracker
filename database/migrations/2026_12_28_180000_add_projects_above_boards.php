<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Projects sit above boards.
 *
 * What the code called a `project` has always been one list of tasks — the thing
 * the UI calls a board ("Your boards" on the dashboard). One entity, two names.
 * This splits them for real: a team owns projects, a project holds boards, a
 * board holds tasks. A meeting pushed over from Meenits becomes its own board
 * under a project you choose, instead of everything landing in one bucket.
 *
 * Existing boards are not reorganised for you: each team gets a project called
 * "General" holding everything it has today, and you move them where you want.
 */
return new class extends Migration
{
    public function up(): void
    {
        // 1. Rename the old table to what it has always actually been.
        Schema::rename('projects', 'boards');

        Schema::table('tasks', function (Blueprint $table) {
            $table->renameColumn('project_id', 'board_id');
        });

        Schema::table('reports', function (Blueprint $table) {
            $table->renameColumn('project_id', 'board_id');
        });

        // 2. The new `projects` table is the container, not the task list.
        Schema::create('projects', function (Blueprint $table) {
            $table->id();
            $table->foreignId('team_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->text('description')->nullable();
            $table->timestamps();
            $table->index(['team_id', 'name']);
        });

        // Nullable on purpose: the backfill below cannot place a board whose team
        // has gone, and a failed migration on production is worse than an unfiled
        // board. The app always sets it; a null reads as "not in a project yet".
        Schema::table('boards', function (Blueprint $table) {
            $table->foreignId('project_id')->nullable()->after('team_id')->constrained()->cascadeOnDelete();
        });

        $this->fileExistingBoards();
    }

    public function down(): void
    {
        Schema::table('boards', function (Blueprint $table) {
            $table->dropForeign(['project_id']);
            $table->dropColumn('project_id');
        });

        Schema::dropIfExists('projects');

        Schema::table('reports', function (Blueprint $table) {
            $table->renameColumn('board_id', 'project_id');
        });

        Schema::table('tasks', function (Blueprint $table) {
            $table->renameColumn('board_id', 'project_id');
        });

        Schema::rename('boards', 'projects');
    }

    /** One "General" project per team, holding every board that team has today. */
    private function fileExistingBoards(): void
    {
        $boards = DB::table('boards')->select('id', 'team_id', 'user_id')->orderBy('id')->get();

        if ($boards->isEmpty()) {
            return;
        }

        $now = now();

        // A board from before teams existed has no team_id; group those by owner
        // so they still end up together rather than one project each.
        $groups = $boards->groupBy(fn ($board) => $board->team_id ?: 'user:' . $board->user_id);

        foreach ($groups as $group) {
            $first = $group->first();

            $teamId = $first->team_id
                ?: DB::table('team_user')->where('user_id', $first->user_id)->value('team_id');

            // No team to attach it to. Leave it unfiled rather than guess — the
            // app shows it under "Not in a project" and it can be moved by hand.
            if (! $teamId) {
                continue;
            }

            $ownerId = DB::table('teams')->where('id', $teamId)->value('owner_id') ?: $first->user_id;

            $projectId = DB::table('projects')->insertGetId([
                'team_id' => $teamId,
                'user_id' => $ownerId,
                'name' => 'General',
                'description' => 'Everything that existed before boards were grouped into projects.',
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            DB::table('boards')
                ->whereIn('id', $group->pluck('id'))
                ->update(['project_id' => $projectId, 'team_id' => $teamId]);
        }
    }
};
