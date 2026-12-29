<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Pending members that came from a Meenits org rather than from someone typing
 * an email here.
 *
 * A Meenits org's members cannot all be made Trac members at once: a person who
 * has never opened Trac has no account here to attach. So they are held as
 * pending invitations and become real members the moment they first sign in.
 *
 * `meenits_user_id` is how that match is made — the email can be changed on
 * either side, the Meenits id cannot. `source` keeps these apart from invitations
 * a human sent, which expire and are addressed to someone who may not be in the
 * org at all.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('team_invitations', function (Blueprint $table) {
            $table->unsignedBigInteger('meenits_user_id')->nullable()->after('email');
            $table->string('source')->default('manual')->after('role');
            $table->index(['team_id', 'meenits_user_id']);
        });
    }

    public function down(): void
    {
        Schema::table('team_invitations', function (Blueprint $table) {
            $table->dropIndex(['team_id', 'meenits_user_id']);
            $table->dropColumn(['meenits_user_id', 'source']);
        });
    }
};
