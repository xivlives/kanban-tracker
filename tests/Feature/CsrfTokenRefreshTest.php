<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * A page left open longer than the session lives sends a token the server has
 * forgotten, and every save comes back 419 "Page Expired". The axios interceptor
 * in resources/js/bootstrap.js answers a 419 by reading this route for a fresh
 * token and replaying the request, so this route has to work for a signed-in user
 * and has to say plainly when nobody is signed in any more.
 */
class CsrfTokenRefreshTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_signed_in_user_gets_a_fresh_token(): void
    {
        $response = $this->actingAs(User::factory()->create())->getJson('/csrf-token');

        $response->assertOk()->assertJson(['authenticated' => true]);
        $this->assertNotEmpty($response->json('token'));
    }

    public function test_the_token_matches_the_session_so_the_replay_is_accepted(): void
    {
        $this->actingAs(User::factory()->create())
            ->getJson('/csrf-token')
            ->assertJson(['token' => csrf_token()]);
    }

    public function test_a_signed_out_visitor_is_told_so_rather_than_sent_to_login(): void
    {
        // The interceptor needs an answer, not a redirect: a 302 would be read as a
        // failed refresh and the user would lose what they had typed.
        $this->getJson('/csrf-token')
            ->assertOk()
            ->assertJson(['authenticated' => false]);
    }
}
