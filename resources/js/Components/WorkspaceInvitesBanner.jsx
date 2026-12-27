import { useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { Building2, X } from 'lucide-react';
import { Button } from '@/Components/ui';

/**
 * Offers the Meenits workspaces the user belongs to but has not joined here yet
 * (the shared `pendingWorkspaceInvites` prop, set at sign-in).
 */
export default function WorkspaceInvitesBanner() {
    const { pendingWorkspaceInvites = [] } = usePage().props;
    const [dismissed, setDismissed] = useState([]);
    const [joining, setJoining] = useState(null);
    const invites = pendingWorkspaceInvites.filter((i) => !dismissed.includes(i.uuid));
    if (!invites.length) return null;

    const join = (uuid) => {
        setJoining(uuid);
        router.post(route('workspaces.join', uuid), {}, { onFinish: () => setJoining(null) });
    };

    return (
        <ul className="flex flex-col gap-3">
            {invites.map(({ uuid, name }) => (
                <li key={uuid} className="flex items-center gap-3 rounded-xl border border-trac-200 bg-trac-50 py-3 pl-4 pr-2">
                    <Building2 size={20} strokeWidth={1.8} aria-hidden className="flex-none text-trac-800" />
                    <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-semibold">Join {name}</p>
                        <p className="text-[13px] leading-[18px] text-sub">You are a member of this workspace in Meenits.</p>
                    </div>
                    <Button onClick={() => join(uuid)} disabled={joining === uuid}>{joining === uuid ? 'Joining…' : 'Join'}</Button>
                    <button type="button" aria-label={`Dismiss the invitation to ${name}`} onClick={() => setDismissed((d) => [...d, uuid])} className="icon-btn"><X size={18} strokeWidth={1.8} aria-hidden /></button>
                </li>
            ))}
        </ul>
    );
}
