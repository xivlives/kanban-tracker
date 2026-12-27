import { useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import { ArrowUpRight, Mail, Trash2 } from 'lucide-react';
import { Avatar, Button, Dialog, Field } from '@/Components/ui';
import SidebarLayout from '@/Layouts/SidebarLayout';

const Section = ({ title, text, children }) => (
    <section className="flex flex-wrap gap-x-12 gap-y-4 border-t border-line py-7">
        <div className="max-w-[320px] flex-[1_1_240px]">
            <h2 className="text-base font-semibold">{title}</h2>
            <p className="mt-1 text-pretty text-sm leading-5 text-sub">{text}</p>
        </div>
        <div className="flex min-w-0 max-w-[520px] flex-[2_1_360px] flex-col gap-4 max-sm:basis-full">{children}</div>
    </section>
);

function DeleteDialog({ email, onClose }) {
    const { data, setData, delete: destroy, processing, errors } = useForm({ email: '' });
    const matches = data.email.trim().toLowerCase() === email.toLowerCase();
    const submit = (e) => {
        e.preventDefault();
        if (matches) destroy(route('profile.destroy'), { preserveScroll: true });
    };
    return (
        <Dialog
            onClose={onClose} onSubmit={submit} width={480} title="Delete your account?"
            footer={<><Button kind="stroke" onClick={onClose}>Keep my account</Button><Button kind="delete" type="submit" disabled={!matches || processing}>Delete account</Button></>}
        >
            <p className="text-sm leading-[22px] text-sub">
                Your MeenitsTrac account will be deleted for good, along with the workspaces you own and every project in them, for everyone who uses them. This cannot be undone. Your Meenits account is not affected.
            </p>
            <Field label={`Type ${email} to confirm`} placeholder={email} autoComplete="off" autoCapitalize="none" value={data.email} onChange={(e) => setData('email', e.target.value)} error={errors.email} />
        </Dialog>
    );
}

export default function Edit() {
    const { auth, currentTeam } = usePage().props;
    const user = auth.user;
    const { data, setData, patch, processing, errors, isDirty, setDefaults, recentlySuccessful } = useForm({ name: user.name, email: user.email });
    const [deleting, setDeleting] = useState(false);

    const save = (e) => {
        e.preventDefault();
        patch(route('profile.update'), { preserveScroll: true, onSuccess: () => setDefaults() });
    };

    return (
        <SidebarLayout title="Profile">
            <div className="max-w-[960px]">
                <div className="flex items-center gap-4 pb-7">
                    <Avatar name={user.name} size={64} />
                    <div className="min-w-0">
                        <div className="truncate text-lg font-semibold">{user.name}</div>
                        {currentTeam && <div className="text-sm leading-5 text-sub">{currentTeam.name}</div>}
                    </div>
                </div>
                <Section title="Your details" text="Your name is shown to people in your workspace.">
                    <form onSubmit={save} className="flex flex-col gap-4">
                        <Field label="Name" required autoComplete="name" value={data.name} onChange={(e) => setData('name', e.target.value)} error={errors.name} />
                        <Field label="Email" type="email" icon={Mail} required autoComplete="email" value={data.email} onChange={(e) => setData('email', e.target.value)} error={errors.email} />
                        <div className="flex items-center gap-3">
                            <Button type="submit" disabled={processing || !isDirty}>Save changes</Button>
                            <span role="status" className="text-sm text-sub">{recentlySuccessful && 'Saved'}</span>
                        </div>
                    </form>
                </Section>
                <Section title="Password" text="You sign in with your Meenits account, so your password is changed there.">
                    <div><Button kind="stroke" href="https://meenits.app" external target="_blank" rel="noopener">Open Meenits<ArrowUpRight size={16} strokeWidth={1.8} aria-hidden /></Button></div>
                </Section>
                <Section title="Delete account" text="This removes your MeenitsTrac account and its data for good.">
                    <div><Button kind="danger" icon={Trash2} onClick={() => setDeleting(true)}>Delete account</Button></div>
                </Section>
            </div>
            {deleting && <DeleteDialog email={user.email} onClose={() => setDeleting(false)} />}
        </SidebarLayout>
    );
}
