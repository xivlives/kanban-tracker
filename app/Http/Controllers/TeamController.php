<?php

namespace App\Http\Controllers;

use App\Models\Team;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class TeamController extends Controller
{
    /** Switch the active team (must be a member). */
    public function switch(Request $request, Team $team): RedirectResponse
    {
        abort_unless($request->user()->belongsToTeam($team), 403);

        $request->session()->put('current_team_id', $team->id);
        $request->user()->forgetCurrentTeam();

        $to = $this->belongsToAWorkspace(url()->previous())
            ? redirect()->route('dashboard')
            : back();

        return $to->with('success', "Switched to {$team->name}.");
    }

    /**
     * Is this page one particular board or project, rather than a list?
     *
     * Switching used to send you back to the page you were on. On a board that
     * undid the switch: boards.show is the one route allowed to cross
     * workspaces, so arriving back at a board you still belong to put you
     * straight back in its workspace. Land on the new workspace's dashboard
     * instead — a switch should take you to the thing you switched to.
     *
     * Lists (projects, backlog, issues, reports) are not in this set: they read
     * the current workspace, so staying put simply shows you the new one's work.
     */
    private function belongsToAWorkspace(?string $previous): bool
    {
        $path = trim((string) parse_url((string) $previous, PHP_URL_PATH), '/');

        return str_starts_with($path, 'boards/') || str_starts_with($path, 'projects/');
    }
}
