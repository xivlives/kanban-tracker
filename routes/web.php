<?php

use App\Http\Controllers\BacklogController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\IntegrationController;
use App\Http\Controllers\IssueController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\BoardController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\TeamController;
use App\Http\Controllers\TeamInvitationController;
use App\Http\Controllers\TeamMemberController;
use App\Http\Controllers\WorkspaceController;
use Illuminate\Foundation\Application;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// Landing page (public)
Route::get('/', function () {
    return Inertia::render('Welcome', [
        'canLogin' => Route::has('login'),
        'canRegister' => Route::has('register'),
        'laravelVersion' => Application::VERSION,
        'phpVersion' => PHP_VERSION,
    ]);
})->name('welcome');

// A fresh CSRF token for a page that has been open longer than the session lives.
// The axios interceptor in resources/js/bootstrap.js calls this after a 419 and
// retries the write, so a long-idle tab saves instead of showing "Page Expired".
// Reading it also refreshes the XSRF-TOKEN cookie (VerifyCsrfToken does that on
// every GET), and touching auth here lets the remember-me cookie restore the
// login into the new session before the retry arrives.
Route::get('csrf-token', function (Request $request) {
    $request->user();

    return response()->json([
        'token' => csrf_token(),
        'authenticated' => Auth::check(),
    ]);
})->name('csrf.token');

// Protected routes (requires authentication)
Route::middleware(['auth', 'verified'])->group(function () {
    // Dashboard
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');
    
    // Profile Management
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
    
    // Teams
    Route::post('teams/{team}/switch', [TeamController::class, 'switch'])->name('teams.switch');

    // Join a Meenits org's Trac workspace (Stage F — unified org workspaces).
    Route::post('workspaces/{meenitsOrgUuid}/join', [WorkspaceController::class, 'join'])
        ->name('workspaces.join');

    // Team members (settings)
    Route::get('team/members', [TeamMemberController::class, 'index'])->name('team.members.index');
    Route::patch('team/members/{user}/role', [TeamMemberController::class, 'updateRole'])->name('team.members.updateRole');
    Route::delete('team/members/{user}', [TeamMemberController::class, 'destroy'])->name('team.members.destroy');

    // Team invitations (management)
    Route::post('team/invitations', [TeamInvitationController::class, 'store'])->name('team.invitations.store');
    Route::delete('team/invitations/{invitation}', [TeamInvitationController::class, 'destroy'])->name('team.invitations.destroy');

    // Projects — the containers boards sit in.
    Route::get('projects', [ProjectController::class, 'index'])->name('projects.index');
    Route::post('projects', [ProjectController::class, 'store'])->name('projects.store');
    Route::get('projects/{project}', [ProjectController::class, 'show'])->whereNumber('project')->name('projects.show');
    Route::put('projects/{project}', [ProjectController::class, 'update'])->name('projects.update');
    Route::delete('projects/{project}', [ProjectController::class, 'destroy'])->name('projects.destroy');

    // Boards. `boards.show` is also the link Meenits gives people for a meeting's
    // action items, so a board URL saved before this split still opens the board.
    Route::post('boards', [BoardController::class, 'store'])->name('boards.store');
    Route::get('boards/{board}', [BoardController::class, 'show'])->whereNumber('board')->name('boards.show');
    Route::put('boards/{board}', [BoardController::class, 'update'])->name('boards.update');
    Route::delete('boards/{board}', [BoardController::class, 'destroy'])->name('boards.destroy');
    // Board views (Jira-style tabs): Summary · Timeline · Board · Backlog · Calendar · List · Goals
    //
    // Route-model binding here is bounded to the current workspace, so a tab link
    // saved while in another workspace no longer resolves. Rather than a bare 404,
    // hand it to boards.show — the one place allowed to look across workspaces:
    // it either switches you into the right one or says plainly that you can't
    // get in. Only the GETs; a PUT/DELETE that misses stays a 404.
    $crossWorkspace = fn (Request $request) => redirect()->route('boards.show', $request->route('board'));

    Route::get('boards/{board}/summary', [BoardController::class, 'summary'])->missing($crossWorkspace)->name('boards.summary');
    Route::get('boards/{board}/timeline', [BoardController::class, 'timeline'])->missing($crossWorkspace)->name('boards.timeline');
    Route::get('boards/{board}/backlog', [BoardController::class, 'backlog'])->missing($crossWorkspace)->name('boards.backlog');
    Route::get('boards/{board}/calendar', [BoardController::class, 'calendar'])->missing($crossWorkspace)->name('boards.calendar');
    Route::get('boards/{board}/list', [BoardController::class, 'list'])->missing($crossWorkspace)->name('boards.list');
    Route::get('boards/{board}/goals', [BoardController::class, 'goals'])->missing($crossWorkspace)->name('boards.goals');

    // Tasks
    Route::post('tasks', [TaskController::class, 'store'])->name('tasks.store');
    Route::put('tasks/{task}', [TaskController::class, 'update'])->name('tasks.update');
    Route::patch('tasks/{task}/status', [TaskController::class, 'updateStatus'])->name('tasks.updateStatus');
    Route::delete('tasks/{task}', [TaskController::class, 'destroy'])->name('tasks.destroy');
    Route::post('tasks/reorder', [TaskController::class, 'reorder'])->name('tasks.reorder');
    
    // Reports
    Route::get('reports', [ReportController::class, 'index'])->name('reports.index');
    Route::post('reports/generate', [ReportController::class, 'generate'])->name('reports.generate');

    // Backlog — all pending tasks across projects
    Route::get('backlog', [BacklogController::class, 'index'])->name('backlog.index');

    // Issues — flat list of all tasks with filters
    Route::get('issues', [IssueController::class, 'index'])->name('issues.index');

    // Meenits integration — mint/revoke API tokens for the action-item push
    Route::get('integration', [IntegrationController::class, 'index'])->name('integration.index');
    Route::post('integration/tokens', [IntegrationController::class, 'storeToken'])->name('integration.tokens.store');
    Route::delete('integration/tokens/{id}', [IntegrationController::class, 'destroyToken'])->name('integration.tokens.destroy');
});

// Invitation accept flow — accessible without auth (email links).
Route::get('invitations/{token}', [TeamInvitationController::class, 'show'])->name('team.invitations.show');
Route::post('invitations/{token}/accept', [TeamInvitationController::class, 'accept'])
    ->middleware('auth')
    ->name('team.invitations.accept');

require __DIR__.'/auth.php';