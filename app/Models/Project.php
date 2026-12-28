<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

/**
 * A project: the container a team groups its boards under. It holds no tasks of
 * its own — a board does that. Before the 2026_12_28 migration this model was
 * the task list itself; that is now App\Models\Board.
 */
class Project extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'team_id',
        'name',
        'description',
    ];

    /** Same chokepoint as Board: never reachable outside the user's teams. */
    protected static function booted(): void
    {
        static::addGlobalScope('team', function (Builder $query) {
            if (Auth::check()) {
                $query->whereIn($query->getModel()->getTable() . '.team_id', Auth::user()->teamIds());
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

    public function boards()
    {
        return $this->hasMany(Board::class);
    }

    public function tasks()
    {
        return $this->hasManyThrough(Task::class, Board::class);
    }
}
