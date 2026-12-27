<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Accounts that sign in through Meenits have no password in Trac. */
class RememberMeTest extends TestCase
{
    use RefreshDatabase;

    private function passwordlessUser(): User
    {
        $user = User::factory()->create(['remember_token' => 'remember-token']);
        $user->forceFill(['password' => null])->save();

        return $user;
    }

    public static function cookieHashes(): array
    {
        return ['made before Laravel 12.78' => [false], 'made now' => [true]];
    }

    #[DataProvider('cookieHashes')]
    public function test_a_remembered_user_without_a_password_stays_signed_in(bool $hashed): void
    {
        $user = $this->passwordlessUser();
        $hash = $hashed ? Auth::guard('web')->hashPasswordForCookie('') : '';

        $this->withCookie(Auth::guard('web')->getRecallerName(), "{$user->id}|remember-token|{$hash}")
            ->get(route('profile.edit'))
            ->assertOk();

        $this->assertAuthenticatedAs($user);
    }

    public function test_an_account_without_a_password_cannot_be_signed_in_with_an_empty_one(): void
    {
        $user = $this->passwordlessUser();

        $this->assertFalse(Auth::attempt(['email' => $user->email, 'password' => '']));
    }
}
