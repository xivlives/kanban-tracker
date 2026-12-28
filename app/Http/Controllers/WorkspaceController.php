<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\TakesWorkspaceSeat;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Joining a Meenits org's Trac workspace (Stage F — unified org workspaces). A member
 * who signed in via SSO claims their seat on the matching Trac team.
 *
 * Opening a board link from Meenits takes a seat the same way; that lives on
 * BoardController@show, so /boards/{id} is both the deep link and the board.
 */
class WorkspaceController extends Controller
{
    use TakesWorkspaceSeat;

    public function join(Request $request, string $meenitsOrgUuid): RedirectResponse
    {
        $user = $request->user();
        $org = $this->meenitsOrg($meenitsOrgUuid);

        abort_unless($org, 403, 'You are not a member of that workspace.');

        $team = $this->takeSeat($user, $org);

        return redirect()->route('dashboard')->with('success', "You've joined {$team->name}.");
    }
}
