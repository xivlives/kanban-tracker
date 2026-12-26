<?php

namespace Tests\Feature;

use App\Models\Team;
use App\Models\TeamInvitation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Laravel\Socialite\Contracts\Provider;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as SocialiteUser;
use Mockery;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * SSO Stage B/D — "Login with Meenits" OAuth2 client on MeenitsTrac.
 * Covers the three identity-resolution paths in the callback plus the redirect.
 */
class MeenitsSsoTest extends TestCase
{
    use RefreshDatabase;

    /** Stub Socialite so the callback gets a fixed Meenits identity (no real IdP). */
    private function fakeMeenitsUser(int $id, string $name, string $email, array $claims = ['email_verified' => true]): void
    {
        $socialiteUser = (new SocialiteUser)->setRaw(compact('id', 'name', 'email') + $claims)->map([
            'id' => $id,
            'name' => $name,
            'email' => $email,
            'avatar' => null,
        ]);

        $provider = Mockery::mock(Provider::class);
        $provider->shouldReceive('user')->andReturn($socialiteUser);
        Socialite::shouldReceive('driver')->with('meenits')->andReturn($provider);
    }

    public function test_redirect_route_sends_user_to_meenits_authorize_url(): void
    {
        config([
            'services.meenits.client_id' => 'test-client',
            'services.meenits.authorize_url' => 'https://app.meenits.app/oauth/authorize',
            'services.meenits.redirect' => 'https://trac.meenits.app/auth/meenits/callback',
        ]);

        $response = $this->get(route('auth.meenits.redirect'));

        $response->assertredirectContains('https://app.meenits.app/oauth/authorize');
        $response->assertredirectContains('client_id=test-client');
    }

    public function test_new_meenits_user_is_created_with_a_personal_team_and_logged_in(): void
    {
        $this->fakeMeenitsUser(555, 'Grace Hopper', 'grace@example.com');

        $response = $this->get(route('auth.meenits.callback', ['code' => 'abc', 'state' => 'xyz']));

        $response->assertRedirect(route('dashboard', absolute: false));
        $this->assertAuthenticated();

        $user = User::where('email', 'grace@example.com')->first();
        $this->assertNotNull($user);
        $this->assertSame(555, (int) $user->meenits_user_id);
        $this->assertNull($user->password);
        $this->assertNotNull($user->email_verified_at);

        // A personal team was provisioned and the user owns it.
        $team = Team::where('owner_id', $user->id)->first();
        $this->assertNotNull($team);
        $this->assertTrue($team->isPersonal());
        $this->assertTrue($team->hasMember($user));
    }

    public function test_existing_local_user_is_linked_by_email_on_first_sso_login(): void
    {
        $existing = User::factory()->create([
            'email' => 'ada@example.com',
            'meenits_user_id' => null,
        ]);

        $this->fakeMeenitsUser(777, 'Ada Lovelace', 'ada@example.com');

        $response = $this->get(route('auth.meenits.callback', ['code' => 'abc']));

        $response->assertRedirect(route('dashboard', absolute: false));
        $this->assertAuthenticatedAs($existing->fresh());

        // Linked, not duplicated.
        $this->assertSame(1, User::where('email', 'ada@example.com')->count());
        $this->assertSame(777, (int) $existing->fresh()->meenits_user_id);
    }

    public function test_already_linked_user_is_just_logged_in(): void
    {
        $linked = User::factory()->create([
            'email' => 'linked@example.com',
            'meenits_user_id' => 999,
        ]);

        $this->fakeMeenitsUser(999, 'Linked User', 'linked@example.com');

        $response = $this->get(route('auth.meenits.callback', ['code' => 'abc']));

        $response->assertRedirect(route('dashboard', absolute: false));
        $this->assertAuthenticatedAs($linked->fresh());
        $this->assertSame(1, User::count());
    }

    /** Sign in by either route with the same Meenits identity. */
    private function signIn(string $via, array $claims, int $id = 777, string $email = 'ada@example.com'): TestResponse
    {
        if ($via === 'oauth') {
            $this->fakeMeenitsUser($id, 'Ada Lovelace', $email, $claims);

            return $this->get(route('auth.meenits.callback', ['code' => 'abc']));
        }

        config([
            'services.meenits.token_url' => 'https://meenits.test/oauth/token',
            'services.meenits.userinfo_url' => 'https://meenits.test/api/user',
            'services.meenits.organizations_url' => 'https://meenits.test/api/user/organizations',
        ]);
        Http::fake([
            'meenits.test/oauth/token' => Http::response(['access_token' => 'token']),
            'meenits.test/api/user/organizations' => Http::response([]),
            'meenits.test/api/user' => Http::response(['id' => $id, 'name' => 'Ada Lovelace', 'email' => $email] + $claims),
        ]);

        return $this->post(route('auth.meenits.password'), ['email' => $email, 'password' => 'secret']);
    }

    public static function routes(): array
    {
        return ['oauth' => ['oauth'], 'password' => ['password']];
    }

    /** Anything but a real `true` counts as unverified, including an older MeenitsApp without the field. */
    public static function unverified(): array
    {
        $cases = [];
        foreach (['oauth', 'password'] as $via) {
            $cases["$via, unverified"] = [$via, ['email_verified' => false]];
            $cases["$via, field missing"] = [$via, []];
            $cases["$via, not a boolean"] = [$via, ['email_verified' => 'false']];
        }

        return $cases;
    }

    #[DataProvider('unverified')]
    public function test_unverified_meenits_email_cannot_take_over_an_existing_account(string $via, array $claims): void
    {
        $victim = User::factory()->unverified()->create(['email' => 'ada@example.com']);

        $response = $this->signIn($via, $claims);

        $response->assertRedirect(route('login'));
        $response->assertSessionHasErrors(['email' => 'A Trac account already uses this email. Verify your email in Meenits first, then sign in here again.']);
        $this->assertGuest();
        $this->assertNull($victim->fresh()->meenits_user_id);
        $this->assertNull($victim->fresh()->email_verified_at);
    }

    #[DataProvider('routes')]
    public function test_verified_meenits_email_links_the_existing_account(string $via): void
    {
        $existing = User::factory()->unverified()->create(['email' => 'ada@example.com']);

        $this->signIn($via, ['email_verified' => true])->assertRedirect(route('dashboard', absolute: false));

        $this->assertAuthenticatedAs($existing);
        $this->assertSame(777, (int) $existing->fresh()->meenits_user_id);
        $this->assertNotNull($existing->fresh()->email_verified_at);
    }

    #[DataProvider('unverified')]
    public function test_already_linked_user_signs_in_without_a_verified_email(string $via, array $claims): void
    {
        $linked = User::factory()->unverified()->create(['email' => 'ada@example.com', 'meenits_user_id' => 777]);

        $this->signIn($via, $claims)->assertRedirect(route('dashboard', absolute: false));

        $this->assertAuthenticatedAs($linked);
        $this->assertNull($linked->fresh()->email_verified_at);
    }

    #[DataProvider('unverified')]
    public function test_new_user_with_an_unverified_email_gets_an_account_not_marked_verified(string $via, array $claims): void
    {
        $this->signIn($via, $claims)->assertRedirect(route('dashboard', absolute: false));

        $user = User::where('meenits_user_id', 777)->firstOrFail();
        $this->assertAuthenticatedAs($user);
        $this->assertNull($user->email_verified_at);
        $this->get(route('dashboard'))->assertOk();
    }

    #[DataProvider('routes')]
    public function test_verifying_in_meenits_is_picked_up_at_the_next_sign_in(string $via): void
    {
        $linked = User::factory()->unverified()->create(['email' => 'ada@example.com', 'meenits_user_id' => 777]);

        $this->signIn($via, ['email_verified' => true]);

        $this->assertNotNull($linked->fresh()->email_verified_at);
    }

    public function test_a_verified_meenits_email_does_not_verify_a_different_trac_email(): void
    {
        $linked = User::factory()->unverified()->create(['email' => 'someone-else@example.com', 'meenits_user_id' => 777]);

        $this->signIn('oauth', ['email_verified' => true])->assertRedirect(route('dashboard', absolute: false));

        $this->assertNull($linked->fresh()->email_verified_at);
    }

    /** Give the account an open session, a "remember me" cookie token and an API token. */
    private function giveAccess(User $user): void
    {
        config(['session.driver' => 'database']);
        $user->forceFill(['remember_token' => 'old-remember-token'])->save();
        $user->createToken('old');
        DB::table('sessions')->insert([
            'id' => 'old-session-'.$user->id, 'user_id' => $user->id, 'payload' => '', 'last_activity' => time(),
        ]);
    }

    #[DataProvider('routes')]
    public function test_relinking_to_another_meenits_account_ends_the_previous_holders_access(string $via): void
    {
        $account = User::factory()->create(['email' => 'ada@example.com', 'meenits_user_id' => 111]);
        $bystander = User::factory()->create(['meenits_user_id' => 222]);
        $this->giveAccess($account);
        $this->giveAccess($bystander);

        $this->signIn($via, ['email_verified' => true])->assertRedirect(route('dashboard', absolute: false));

        $this->assertAuthenticatedAs($account);
        $this->assertSame(777, (int) $account->fresh()->meenits_user_id);
        $this->assertDatabaseMissing('sessions', ['id' => 'old-session-'.$account->id]);
        $this->assertNotSame('old-remember-token', $account->fresh()->remember_token);
        $this->assertSame(0, $account->tokens()->count());

        $this->assertDatabaseHas('sessions', ['id' => 'old-session-'.$bystander->id]);
        $this->assertSame('old-remember-token', $bystander->fresh()->remember_token);
        $this->assertSame(1, $bystander->tokens()->count());
    }

    public function test_signing_in_to_an_already_linked_account_keeps_other_sessions(): void
    {
        $linked = User::factory()->create(['email' => 'ada@example.com', 'meenits_user_id' => 777]);
        $this->giveAccess($linked);

        $this->signIn('oauth', ['email_verified' => true]);

        $this->assertDatabaseHas('sessions', ['id' => 'old-session-'.$linked->id]);
        $this->assertSame('old-remember-token', $linked->fresh()->remember_token);
        $this->assertSame(1, $linked->tokens()->count());
    }

    private function invitationFor(string $email): TeamInvitation
    {
        $owner = User::factory()->create();

        return TeamInvitation::create([
            'team_id' => Team::createPersonalFor($owner)->id, 'email' => $email, 'role' => 'admin',
            'token' => str_repeat('a', 64), 'invited_by' => $owner->id, 'expires_at' => now()->addDays(7),
        ]);
    }

    public function test_unverified_email_cannot_claim_a_team_invitation(): void
    {
        $invitation = $this->invitationFor('ada@example.com');
        $this->signIn('oauth', ['email_verified' => false]);
        $user = User::where('meenits_user_id', 777)->firstOrFail();

        $this->get(route('team.invitations.show', $invitation->token))
            ->assertInertia(fn ($page) => $page->where('emailVerified', false));
        $this->post(route('team.invitations.accept', $invitation->token))->assertSessionHasErrors('email');

        $this->assertFalse($invitation->team->hasMember($user));
        $this->assertNull($invitation->fresh()->accepted_at);
    }

    public function test_verified_email_can_accept_a_team_invitation(): void
    {
        $invitation = $this->invitationFor('ada@example.com');
        $this->signIn('oauth', ['email_verified' => true]);

        $this->post(route('team.invitations.accept', $invitation->token))->assertRedirect(route('dashboard'));

        $this->assertTrue($invitation->team->hasMember(User::where('meenits_user_id', 777)->firstOrFail()));
    }

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }
}
