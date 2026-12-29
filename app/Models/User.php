<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'meenits_user_id',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'meenits_orgs' => 'array',
            'meenits_orgs_synced_at' => 'datetime',
        ];
    }

    /**
     * The Meenits orgs this person belongs to, as of their last sign-in.
     *
     * The session copy wins when it is there — it is the freshest — but the row
     * is what makes a restored session (remember-me) know anything at all.
     */
    public function meenitsOrgs(): array
    {
        $session = session('meenits_orgs');

        if (is_array($session) && $session !== []) {
            return $session;
        }

        return is_array($this->meenits_orgs) ? $this->meenits_orgs : [];
    }

    /** Keep the list with the user, and in the session for this request onward. */
    public function rememberMeenitsOrgs(array $orgs): void
    {
        session(['meenits_orgs' => $orgs]);

        $this->forceFill([
            'meenits_orgs' => $orgs,
            'meenits_orgs_synced_at' => now(),
        ])->save();
    }

    public function projects()
    {
        return $this->hasMany(Project::class);
    }

    public function boards()
    {
        return $this->hasMany(Board::class);
    }

    public function tasks()
    {
        return $this->hasMany(Task::class, 'assigned_to');
    }

    // ── Teams ──────────────────────────────────────────────────────────

    public function teams()
    {
        return $this->belongsToMany(Team::class, 'team_user')
            ->withPivot('role', 'joined_at')
            ->withTimestamps();
    }

    public function ownedTeams()
    {
        return $this->hasMany(Team::class, 'owner_id');
    }

    /** IDs of teams this user belongs to (uses the cached relation — one query/request). */
    public function teamIds(): array
    {
        return $this->teams->pluck('id')->all();
    }

    /** The active team: the session's current_team_id (if a member), else the first team. */
    public function currentTeam(): ?Team
    {
        $id = session('current_team_id');

        if ($id) {
            $team = $this->teams()->where('teams.id', $id)->first();
            if ($team) {
                return $team;
            }
        }

        // A shared workspace before a personal one. Everybody gets a personal team
        // the second they first sign in, so it is always the oldest thing they own
        // — picking by age landed people in an empty room while their org's
        // meetings, boards and colleagues sat in the workspace next door.
        return $this->teams()
            ->orderByRaw('teams.meenits_org_uuid is not null desc')
            ->orderByRaw('teams.owner_id = ? desc', [$this->id])
            ->orderBy('teams.created_at')
            ->first();
    }

    public function belongsToTeam(Team $team): bool
    {
        return $this->teams()->whereKey($team->id)->exists();
    }

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    public function isMember(): bool
    {
        return $this->role === 'member';
    }
    /**
     * Accounts that sign in through Meenits have no password here. The framework compares
     * this value when it reads a "remember me" cookie and crashes on null, so give it an
     * empty string: password checks always reject that.
     */
    public function getAuthPassword(): string
    {
        return $this->password ?? '';
    }

}