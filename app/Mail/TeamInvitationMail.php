<?php

namespace App\Mail;

use App\Models\TeamInvitation;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class TeamInvitationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public TeamInvitation $invitation
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "You've been invited to join {$this->invitation->team->name} on MeenitsTrac",
        );
    }

    public function content(): Content
    {
        $inviter = $this->invitation->inviter?->name;

        return new Content(
            view: 'emails.team-invitation',
            with: [
                'teamName' => $this->invitation->team->name,
                'inviterName' => $inviter ?? 'A team admin',
                'inviterFirst' => $inviter ? explode(' ', trim($inviter))[0] : 'the team admin',
                'role' => $this->invitation->role,
                'acceptUrl' => url("/invitations/{$this->invitation->token}"),
                'expiresAt' => $this->invitation->expires_at?->format('j F Y'),
            ],
        );
    }
}
