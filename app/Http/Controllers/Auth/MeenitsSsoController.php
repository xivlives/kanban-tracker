<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Team;
use App\Models\User;
use App\Services\WorkspaceMembership;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Throwable;

/**
 * "Login with Meenits" — OAuth2 client flow against the MeenitsApp identity
 * provider. MeenitsApp owns identity; this controller mirrors a local Trac user
 * keyed by meenits_user_id and logs them in. See SSO_PLAN.md (Stages B, D, G).
 */
class MeenitsSsoController extends Controller
{
    /** Kick off the OAuth2 handshake (redirect to MeenitsApp /oauth/authorize). */
    public function redirect(): RedirectResponse
    {
        return Socialite::driver('meenits')->redirect();
    }

    /**
     * Handle the callback for the OAuth2 authorization code grant.
     */
    public function callback(): RedirectResponse
    {
        try {
            $meenitsUser = Socialite::driver('meenits')->user();
        } catch (Throwable $e) {
            Log::warning('Meenits SSO callback failed', [
                'type' => $e::class,
                'error' => $e->getMessage(),
            ]);

            return redirect()->route('login')
                ->withErrors(['email' => 'Could not sign in with Meenits. Please try again.']);
        }

        $meenitsId = $meenitsUser->getId();
        $email = $meenitsUser->getEmail();

        if (! $meenitsId || ! $email) {
            return redirect()->route('login')
                ->withErrors(['email' => 'Meenits did not return a usable profile.']);
        }

        $emailVerified = ($meenitsUser->getRaw()['email_verified'] ?? null) === true;

        if (! $this->resolveAndLoginUser($meenitsId, $email, $meenitsUser->getName() ?: $email, $emailVerified)) {
            return $this->refuseUnverifiedLink();
        }

        // Pull the user's Meenits orgs so we can offer to join their workspaces (Stage F).
        $this->cacheMeenitsOrganizations($meenitsUser->token);

        return redirect()->intended(route('dashboard', absolute: false));
    }

    /**
     * Handle direct login via OAuth2 password grant.
     * Takes email/password, validates against MeenitsApp server-to-server.
     */
    public function passwordLogin(Request $request): RedirectResponse
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        try {
            // 1. Authenticate with MeenitsApp via password grant
            $tokenResponse = Http::timeout(10)
                ->asForm()
                ->post((string) config('services.meenits.token_url'), [
                    'grant_type' => 'password',
                    'client_id' => config('services.meenits.password_client_id'),
                    'client_secret' => config('services.meenits.password_client_secret'),
                    'username' => $request->email,
                    'password' => $request->password,
                    'scope' => '',
                ]);

            if ($tokenResponse->failed()) {
                // Avoid leaking if the email exists or not
                return redirect()->route('login')
                    ->withErrors(['email' => 'Email or password incorrect.']);
            }

            $token = $tokenResponse->json('access_token');

            // 2. Fetch the user's profile
            $userResponse = Http::timeout(10)
                ->withToken($token)
                ->acceptJson()
                ->get((string) config('services.meenits.userinfo_url'));

            if ($userResponse->failed()) {
                return redirect()->route('login')
                    ->withErrors(['email' => 'Could not fetch profile from Meenits.']);
            }

            $profile = $userResponse->json();
            $meenitsId = $profile['id'] ?? null;
            $email = $profile['email'] ?? null;
            $name = $profile['name'] ?? $email;

            if (! $meenitsId || ! $email) {
                return redirect()->route('login')
                    ->withErrors(['email' => 'Meenits did not return a usable profile.']);
            }

            // 3. Reuse the existing account resolution logic
            $emailVerified = ($profile['email_verified'] ?? null) === true;

            if (! $this->resolveAndLoginUser($meenitsId, $email, $name, $emailVerified)) {
                return $this->refuseUnverifiedLink();
            }

            // 4. Fetch the user's Meenits orgs so we can offer to join their workspaces (Stage F).
            $this->cacheMeenitsOrganizations($token);

            return redirect()->intended(route('dashboard', absolute: false));

        } catch (Throwable $e) {
            Log::warning('Meenits password grant failed', [
                'type' => $e::class,
                'error' => $e->getMessage(),
            ]);

            return redirect()->route('login')
                ->withErrors(['email' => 'Could not sign in with Meenits. Please try again.']);
        }
    }

    /**
     * Shared logic to find or create a user based on their Meenits identity and log them in.
     * Returns false, with nobody logged in, when linking is refused.
     *
     * Anyone can sign up on Meenits with an address they don't own, so an email is only
     * trusted when Meenits says it is verified (a missing field counts as unverified).
     *
     * Resolution order (identity-first):
     *   1. existing user by meenits_user_id (already linked);
     *   2. else existing user by email → link it if the email is verified, else refuse;  [Stage D]
     *   3. else create a new user + personal team.
     */
    private function resolveAndLoginUser(int|string $meenitsId, string $email, string $name, bool $emailVerified): bool
    {
        $user = User::where('meenits_user_id', $meenitsId)->first();

        if (! $user) {
            // Link an existing local account by email (first SSO login), or create one.
            $user = DB::transaction(function () use ($name, $meenitsId, $email, $emailVerified) {
                $existing = User::where('email', $email)->lockForUpdate()->first();

                if ($existing) {
                    if (! $emailVerified) {
                        return null;
                    }

                    // Linked to someone else until now: whoever held it before is out.
                    if ($existing->meenits_user_id) {
                        $this->endExistingAccess($existing);
                    }

                    $existing->forceFill([
                        'meenits_user_id' => $meenitsId,
                        'email_verified_at' => $existing->email_verified_at ?? now(),
                    ])->save();

                    return $existing;
                }

                $created = User::create([
                    'name' => $name,
                    'email' => $email,
                    'meenits_user_id' => $meenitsId,
                ]);

                // password (none — SSO user) + email_verified_at are not
                // mass-fillable, so set them explicitly.
                $created->forceFill([
                    'password' => null,
                    'email_verified_at' => $emailVerified ? now() : null,
                ])->save();

                Team::createPersonalFor($created);

                return $created;
            });

            if (! $user) {
                return false;
            }
        } elseif ($emailVerified && ! $user->email_verified_at && strcasecmp($user->email, $email) === 0) {
            // Verified in Meenits since the last sign-in.
            $user->forceFill(['email_verified_at' => now()])->save();
        }

        Auth::login($user, remember: true);

        return true;
    }

    /** Sign the account out everywhere: "remember me" cookies, API tokens and open sessions. */
    private function endExistingAccess(User $user): void
    {
        $user->setRememberToken(Str::random(60)); // saved by the caller
        $user->tokens()->delete();

        if (config('session.driver') === 'database') {
            DB::connection(config('session.connection'))
                ->table(config('session.table'))
                ->where('user_id', $user->id)
                ->delete();
        }
    }

    private function refuseUnverifiedLink(): RedirectResponse
    {
        return redirect()->route('login')->withErrors([
            'email' => 'A Trac account already uses this email. Verify your email in Meenits first, then sign in here again.',
        ]);
    }

    /**
     * Fetch the user's Meenits organizations with their fresh OAuth token, keep them, and
     * seat the person in the Trac workspace of every org that has one.
     *
     * The list used to live in the session alone, so a session restored from a
     * "remember me" cookie — which is most of them, since Auth::login passes
     * remember: true — knew of no orgs at all: the dashboard's join prompt went
     * quiet and a board click could not place the person. It is now written to
     * the row as well, and the seats are taken here rather than being deferred
     * until something needs them.
     *
     * Best-effort — never blocks login. See SSO_PLAN.md F.
     */
    private function cacheMeenitsOrganizations(?string $token): void
    {
        if (! $token) {
            return;
        }

        $user = Auth::user();

        if (! $user instanceof User) {
            return;
        }

        try {
            $response = Http::timeout(10)
                ->withToken($token)
                ->acceptJson()
                ->get((string) config('services.meenits.organizations_url'));

            if (! $response->successful()) {
                // This used to fail in silence, which is how a misconfigured
                // organizations_url survived in production unnoticed.
                Log::warning('Meenits organizations request refused', [
                    'status' => $response->status(),
                    'url' => (string) config('services.meenits.organizations_url'),
                    'user_id' => $user->id,
                ]);

                return;
            }

            $orgs = $response->json();

            if (! is_array($orgs)) {
                Log::warning('Meenits organizations response was not a list', ['user_id' => $user->id]);

                return;
            }

            $user->rememberMeenitsOrgs($orgs);

            $landing = app(WorkspaceMembership::class)->joinForUser($user, $orgs);

            // Land in the org's workspace rather than the personal one. Only on
            // sign-in: a deliberate switch later is the person's own and stands.
            if ($landing) {
                session(['current_team_id' => $landing->id]);
            }
        } catch (Throwable $e) {
            Log::warning('Could not fetch Meenits organizations', [
                'error' => $e->getMessage(),
                'user_id' => $user->id,
            ]);
        }
    }
}
