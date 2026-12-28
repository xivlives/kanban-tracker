<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A stable handle for a board that came from somewhere else.
 *
 * Meenits now sends one board per meeting, named after the meeting. The name
 * is not a key — the meeting can be retitled, and people rename boards here —
 * so the push carries `external_key` ("meenits:meeting:24") instead. Pushing
 * the same meeting twice finds the board by that key and adds to it rather
 * than standing up a second board beside it.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('boards', function (Blueprint $table) {
            $table->string('external_key')->nullable()->after('name');
            // Unique per team, not globally: two workspaces can each hold their
            // own board for the same Meenits meeting. MySQL lets nulls repeat
            // under a unique index, so hand-made boards are unaffected.
            $table->unique(['team_id', 'external_key']);
        });
    }

    public function down(): void
    {
        Schema::table('boards', function (Blueprint $table) {
            $table->dropUnique(['team_id', 'external_key']);
            $table->dropColumn('external_key');
        });
    }
};
