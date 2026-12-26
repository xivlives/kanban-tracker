<?php

namespace Tests\Feature;

use App\Mail\TeamInvitationMail;
use App\Models\Team;
use App\Models\TeamInvitation;
use App\Models\User;
use Tests\TestCase;

class TeamInvitationMailTest extends TestCase
{
    private function html(string $role = 'member', bool $complete = true): string
    {
        $invitation = (new TeamInvitation)->forceFill([
            'role' => $role,
            'token' => 'tok',
            'expires_at' => $complete ? '2027-01-02 10:00:00' : null,
        ]);
        $invitation->setRelation('team', (new Team)->forceFill(['name' => "O'Hara & <b>Sons</b>"]));
        $invitation->setRelation('inviter', $complete ? (new User)->forceFill(['name' => "Tunde D'Souza"]) : null);

        return (new TeamInvitationMail($invitation))->render();
    }

    private function text(string $html): string
    {
        $body = preg_replace('#<style.*?</style>#s', '', $html);

        return trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags($body), ENT_QUOTES | ENT_HTML5)));
    }

    public function test_it_names_the_team_inviter_role_and_end_date(): void
    {
        $html = $this->html();
        $text = $this->text($html);

        if ($dir = getenv('MAIL_DUMP')) {
            file_put_contents("{$dir}/trac-invite.html", $html);
        }

        $this->assertStringContainsString("Join O'Hara & <b>Sons</b>", $text);
        $this->assertStringContainsString('on MeenitsTrac as a member.', $text);
        $this->assertStringContainsString('ends on 2 January 2027. After that, ask Tunde for a new one.', $text);
        $this->assertStringContainsString(url('/invitations/tok'), $text);
        $this->assertStringNotContainsString('<b>Sons', $html);
        $this->assertStringNotContainsString('&amp;#039;', $html);
        $this->assertStringContainsString('as an admin.', $this->text($this->html('admin')));
    }

    public function test_it_reads_properly_without_an_inviter_or_end_date(): void
    {
        $text = $this->text($this->html(complete: false));

        $this->assertStringContainsString('A team admin invited you to join', $text);
        $this->assertStringNotContainsString('ends on', $text);
    }

    public function test_the_logo_exists(): void
    {
        $this->assertFileExists(public_path('logo-mark-dark.png'));
    }
}
