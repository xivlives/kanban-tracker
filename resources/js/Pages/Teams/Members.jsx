import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { Crown, Mail, ShieldCheck, User, UserMinus, UserPlus } from 'lucide-react';
import { Avatar, Button, ConfirmDialog, Dialog, Field, IconButton, Panel } from '@/Components/ui';
import SidebarLayout from '@/Layouts/SidebarLayout';
import { isoDay, shortDay } from '@/lib/tasks';

const ROLES = { owner: ['Owner', Crown], admin: ['Admin', ShieldCheck], member: ['Member', User] };
const roleName = (role) => (ROLES[role] ?? ROLES.member)[0];

function Role({ role }) {
    const [label, Icon] = ROLES[role] ?? ROLES.member;
    return <span className="inline-flex items-center gap-1.5 align-middle"><Icon size={16} strokeWidth={1.8} aria-hidden className={role === 'member' ? 'text-sub' : 'text-trac-800'} />{label}</span>;
}

function InviteDialog({ onClose }) {
    const { data, setData, post, processing, errors } = useForm({ email: '', role: 'member' });
    const submit = (e) => {
        e.preventDefault();
        post(route('team.invitations.store'), { preserveScroll: true, onSuccess: onClose });
    };
    return (
        <Dialog
            onClose={onClose} onSubmit={submit} width={480}
            title="Invite someone" sub="They will get an email with a link to join."
            footer={<><Button kind="stroke" onClick={onClose}>Cancel</Button><Button type="submit" disabled={processing}>{processing ? 'Sending…' : 'Send invitation'}</Button></>}
        >
            <Field label="Email address" type="email" icon={Mail} required autoFocus placeholder="colleague@example.com" value={data.email} onChange={(e) => setData('email', e.target.value)} error={errors.email} />
            <Field label="Role" as="select" value={data.role} onChange={(e) => setData('role', e.target.value)} error={errors.role}>
                <option value="member">Member: can view and edit tasks</option>
                <option value="admin">Admin: can also manage members and settings</option>
            </Field>
        </Dialog>
    );
}

export default function Members({ team, members = [], invitations = [], canManage, currentUserId }) {
    const [inviting, setInviting] = useState(false);
    const [removing, setRemoving] = useState(null);
    const [busy, setBusy] = useState(false);
    const isOwner = members.find((m) => m.id === currentUserId)?.role === 'owner';

    // Mirrors the server: nobody changes the owner or themself, and only the owner makes or removes admins.
    const manageable = (m) => canManage && m.role !== 'owner' && m.id !== currentUserId;
    const canChange = (m) => manageable(m) && (isOwner || m.role === 'admin');
    const canRemove = (m) => manageable(m) && (isOwner || m.role === 'member');

    const remove = () => router.delete(route('team.members.destroy', removing.id), {
        preserveScroll: true,
        onStart: () => setBusy(true),
        onFinish: () => { setBusy(false); setRemoving(null); },
    });

    return (
        <SidebarLayout
            title="Members"
            sub={`${team.name}, ${members.length} ${members.length === 1 ? 'member' : 'members'}`}
            actions={canManage && <Button icon={UserPlus} onClick={() => setInviting(true)}>Invite someone</Button>}
            fab={canManage ? { label: 'Invite someone', onClick: () => setInviting(true) } : undefined}
            bodyClass="gap-5"
        >
            <div className="panel relative flex-none overflow-x-auto">
                <table className="data-table sm:min-w-[640px]">
                    <caption className="sr-only">People in {team.name}</caption>
                    <thead>
                        <tr>
                            <th scope="col" className="sm:w-[32%]">Member</th>
                            <th scope="col" className="w-[36%] max-sm:hidden">Email</th>
                            <th scope="col" className="w-[22%] max-sm:w-[136px]">Role</th>
                            {canManage && <th scope="col" className="w-[10%] max-sm:w-[60px]"><span className="block text-right max-sm:sr-only">Remove</span></th>}
                        </tr>
                    </thead>
                    <tbody>
                        {members.map((m) => (
                            <tr key={m.id}>
                                <th scope="row">
                                    <span className="flex min-w-0 items-center gap-3">
                                        <Avatar name={m.name} size={32} />
                                        <span className="min-w-0 py-1.5 [overflow-wrap:anywhere] sm:truncate sm:py-0">{m.name}{m.id === currentUserId && <span className="font-normal text-sub"> (you)</span>}<span className="block text-[13px] font-normal text-sub sm:hidden">{m.email}</span></span>
                                    </span>
                                </th>
                                <td className="max-sm:hidden"><span className="text-sub">{m.email}</span></td>
                                <td>
                                    {canChange(m) ? (
                                        <span className="inline-block w-[124px] align-middle max-sm:w-[112px]">
                                            <select
                                                aria-label={`Role for ${m.name}`}
                                                value={m.role}
                                                onChange={(e) => router.patch(route('team.members.updateRole', m.id), { role: e.target.value }, { preserveScroll: true })}
                                                className="field h-9 py-0 pl-3 pr-8 max-sm:h-11"
                                            >
                                                <option value="admin">Admin</option>
                                                <option value="member">Member</option>
                                            </select>
                                        </span>
                                    ) : <Role role={m.role} />}
                                </td>
                                {canManage && <td>{canRemove(m) && <span className="flex justify-end"><IconButton icon={UserMinus} label={`Remove ${m.name}`} onClick={() => setRemoving(m)} /></span>}</td>}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {canManage && invitations.length > 0 && (
                <Panel title="Waiting to join" side={`${invitations.length} ${invitations.length === 1 ? 'invitation' : 'invitations'}`} flush className="flex-none">
                    <ul className="mt-2">
                        {invitations.map((i) => (
                            <li key={i.id} className="flex flex-wrap items-center gap-3 border-t border-hair px-5 py-4">
                                <span className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-full border border-dashed border-[#99A0AE] text-sub"><Mail size={15} strokeWidth={1.8} aria-hidden /></span>
                                <div className="min-w-0 flex-[1_1_220px]">
                                    <div className="break-words text-sm font-medium leading-5">{i.email}</div>
                                    <div className="text-[13px] leading-[18px] text-sub">
                                        {i.source === 'meenits'
                                            ? `${roleName(i.role)}, from your Meenits workspace. Joins automatically the first time they sign in here.`
                                            : <>{roleName(i.role)}{i.inviter_name && `, invited by ${i.inviter_name}`}.{i.expires_at && ` Expires ${shortDay(isoDay(new Date(i.expires_at)))}.`}</>}
                                    </div>
                                </div>
                                <Button kind="stroke" className="h-9 max-sm:h-11" onClick={() => router.delete(route('team.invitations.destroy', i.id), { preserveScroll: true })}>Cancel invitation</Button>
                            </li>
                        ))}
                    </ul>
                </Panel>
            )}

            {inviting && <InviteDialog onClose={() => setInviting(false)} />}
            <ConfirmDialog
                open={Boolean(removing)} onClose={() => setRemoving(null)} onConfirm={remove} busy={busy}
                title={`Remove ${removing?.name ?? 'member'}?`}
                text={`They will no longer be able to open ${team.name} or its projects. You can invite them again later.`}
                action="Remove"
            />
        </SidebarLayout>
    );
}
