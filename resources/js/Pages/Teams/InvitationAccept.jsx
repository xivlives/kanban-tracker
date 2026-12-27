import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { MailCheck, UserRoundX } from 'lucide-react';
import InviteCard from '@/Components/InviteCard';
import { Button } from '@/Components/ui';
import { longDay } from '@/lib/tasks';

const Strong = ({ children }) => <strong className="font-semibold text-ink">{children}</strong>;

export default function InvitationAccept({ invitation, hasAccount, isLoggedIn, currentUserEmail, emailVerified }) {
    const [busy, setBusy] = useState(false);
    const rightAccount = isLoggedIn && currentUserEmail?.toLowerCase() === invitation.email.toLowerCase();
    const send = (name, ...params) => router.post(route(name, ...params), {}, { onStart: () => setBusy(true), onFinish: () => setBusy(false) });
    const head = <Head title={`Join ${invitation.team_name}`} />;

    if (isLoggedIn && !rightAccount) {
        return (
            <InviteCard icon={UserRoundX} title="This invitation is for someone else" text={<>You are signed in as <Strong>{currentUserEmail}</Strong>. The invitation was sent to <Strong>{invitation.email}</Strong>.</>}>
                {head}<Button kind="stroke" size="touch" className="w-full" disabled={busy} onClick={() => send('logout')}>Log out and switch account</Button>
            </InviteCard>
        );
    }
    if (rightAccount && !emailVerified) {
        return (
            <InviteCard icon={MailCheck} title="Verify your email first" text={<>Verify <Strong>{currentUserEmail}</Strong> in Meenits. Then log out, sign in again and reopen this invitation.</>}>
                {head}<Button kind="stroke" size="touch" className="w-full" disabled={busy} onClick={() => send('logout')}>Log out</Button>
            </InviteCard>
        );
    }

    const role = invitation.role === 'admin' ? 'an admin' : `a ${invitation.role}`;
    return (
        <InviteCard
            person={invitation.inviter_name || invitation.team_name}
            title={invitation.inviter_name ? `${invitation.inviter_name} invited you to ${invitation.team_name}` : `You are invited to ${invitation.team_name}`}
            text={<>You will join as {role}. The invitation was sent to <Strong>{invitation.email}</Strong>.</>}
            foot={invitation.expires_at && `Expires ${longDay(invitation.expires_at.slice(0, 10))}`}
        >
            {head}
            {rightAccount
                ? <Button size="touch" className="w-full" disabled={busy} onClick={() => send('team.invitations.accept', invitation.token)}>{busy ? 'Joining…' : 'Accept and join'}</Button>
                : <Button size="touch" className="w-full" href={route(hasAccount ? 'login' : 'register', { invitation: invitation.token })}>{hasAccount ? 'Log in to accept' : 'Create an account to join'}</Button>}
        </InviteCard>
    );
}
