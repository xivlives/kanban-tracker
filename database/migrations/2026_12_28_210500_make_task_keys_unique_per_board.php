<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Task keys count per board, so they must be unique per board — not globally.
 *
 * `task_key` is built from the board's name and a counter ("MEE-1"), but the
 * column was unique across the whole table. Two boards whose names start alike
 * both want "MEE-1", and the second insert fails. Nothing looks a task up by
 * key — it is shown on the card and searched — so the key belongs to its board,
 * the way Jira numbers issues inside a project.
 *
 * This was harmless while every Meenits push landed on one shared board. A
 * board per meeting makes the collision ordinary: "Meeting with Ada" and
 * "Meeting with Ben" are both MEE.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropUnique(['task_key']);
            $table->unique(['board_id', 'task_key']);
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropUnique(['board_id', 'task_key']);
            $table->unique(['task_key']);
        });
    }
};
