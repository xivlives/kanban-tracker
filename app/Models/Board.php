<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

/**
 * A board: one kanban list of tasks. This is what the code used to call a
 * Project. Boards now sit inside a Project, which is the container a team
 * groups them under — see the 2026_12_28 migration.
 */
class Board extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'team_id',
        'project_id',
        'name',
        'external_key',
        'description',
    ];

    /**
     * Global scope (security chokepoint): a user can only ever query boards
     * belonging to the workspace they are currently in — not every workspace
     * they belong to. Switching workspaces therefore hides the other one's
     * boards, instead of leaving a board from the workspace next door open and
     * editable. Applied on every authenticated web request — route-model
     * binding, relations and ad-hoc queries are all bounded automatically.
     * Skipped when no web user is authenticated (e.g. the token API / queue
     * jobs), which scope by team explicitly instead.
     *
     * The one door across workspaces is BoardController@show: it looks the
     * board up withoutGlobalScope('team'), checks membership, and switches
     * current_team_id before the page is built — so the scope agrees with it.
     */
    protected static function booted(): void
    {
        static::addGlobalScope('team', function (Builder $query) {
            if (Auth::check()) {
                // No current team => nothing visible, same as the old empty whereIn.
                $query->where($query->getModel()->getTable() . '.team_id', Auth::user()->currentTeamId() ?? 0);
            }
        });
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function team()
    {
        return $this->belongsTo(Team::class);
    }

    public function project()
    {
        return $this->belongsTo(Project::class);
    }

    public function tasks()
    {
        return $this->hasMany(Task::class);
    }

    public function reports()
    {
        return $this->hasMany(Report::class);
    }

    public function latestReport()
    {
        return $this->hasOne(Report::class)->latestOfMany('last_generated_at');
    }
}
