import { Head } from '@inertiajs/react';
import { CircleCheck, Clock } from 'lucide-react';
import InviteCard from '@/Components/InviteCard';
import { Button } from '@/Components/ui';

export default function InvitationInvalid({ reason }) {
    const accepted = reason === 'accepted';
    return (
        <InviteCard
            icon={accepted ? CircleCheck : Clock}
            tone={accepted ? ['oklch(95% 0.05 150)', 'oklch(41% 0.1 150)'] : ['oklch(95% 0.045 65)', 'oklch(45% 0.12 55)']}
            title={accepted ? 'You have already joined' : 'This invitation has expired'}
            text={accepted ? 'This invitation was accepted. Log in to open the workspace.' : 'Ask the person who invited you to send a new one.'}
        >
            <Head title={accepted ? 'Already joined' : 'Invitation expired'} />
            <Button kind="stroke" size="touch" className="w-full" href={route('login')}>Go to log in</Button>
        </InviteCard>
    );
}
