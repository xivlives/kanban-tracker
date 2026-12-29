<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Keep the user's Meenits orgs with the user, not only in their session.
 *
 * The list was fetched at sign-in and written to the session alone. A session
 * restored from the remember-me cookie is not a sign-in, so it never had the
 * list: the join banner vanished, and opening a board of a workspace the person
 * belonged to on Meenits answered "you don't have access — ask an admin", with
 * no way offered to join. Stored on the row, the list outlives the session.
 *
 * `meenits_orgs_synced_at` says how old it is. Meenits remains the source of
 * truth; this is a copy, refreshed at every sign-in.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->json('meenits_orgs')->nullable()->after('meenits_user_id');
            $table->timestamp('meenits_orgs_synced_at')->nullable()->after('meenits_orgs');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['meenits_orgs', 'meenits_orgs_synced_at']);
        });
    }
};
