<?php

namespace Tests\Feature;

use App\Mail\TeamInvitationMail;
use App\Models\Team;
use App\Models\TeamInvitation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Testing\Fakes\MailFake;
use RuntimeException;
use Tests\TestCase;

class TeamInvitationSendTest extends TestCase
{
    use RefreshDatabase;

    private function invite(User $owner)
    {
        return $this->actingAs($owner)->post(route('team.invitations.store'), [
            'email' => 'new@example.com',
            'role' => 'member',
        ]);
    }

    public function test_a_sent_invitation_is_kept_and_confirmed(): void
    {
        Mail::fake();

        $this->invite($this->owner())
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success', 'Invitation sent to new@example.com.');

        Mail::assertSent(TeamInvitationMail::class, fn ($mail) => $mail->hasTo('new@example.com'));
        $this->assertSame(1, TeamInvitation::count());
    }

    public function test_a_failed_email_says_so_and_can_be_tried_again(): void
    {
        $owner = $this->owner();
        $mailer = Mail::getFacadeRoot();
        Mail::shouldReceive('to')->once()->andThrow(new RuntimeException('mail service down'));

        $this->invite($owner)->assertSessionHasErrors('email')->assertSessionMissing('success');
        $this->assertSame(0, TeamInvitation::count());

        Mail::swap(new MailFake($mailer));
        $this->invite($owner)->assertSessionHasNoErrors();
        $this->assertSame(1, TeamInvitation::count());
    }

    private function owner(): User
    {
        $user = User::factory()->create();
        Team::createPersonalFor($user);

        return $user;
    }
}
