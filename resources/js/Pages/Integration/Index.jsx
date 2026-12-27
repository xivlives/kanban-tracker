import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { ArrowRight, Check, CircleCheck, Copy, KeyRound } from 'lucide-react';
import TracLogo from '@/Components/TracLogo';
import { Button, ConfirmDialog, Field, Panel, Tile } from '@/Components/ui';
import SidebarLayout from '@/Layouts/SidebarLayout';
import { ago, isoDay, shortDay } from '@/lib/tasks';

const isToday = (value) => new Date(value).toDateString() === new Date().toDateString();

const Step = ({ n, children }) => (
    <li className="flex gap-3 text-sm leading-[22px]">
        <span aria-hidden="true" className="inline-flex h-[22px] w-[22px] flex-none items-center justify-center rounded-[7px] bg-trac-100 text-xs font-bold text-trac-800">{n}</span>
        <span>{children}</span>
    </li>
);

function NewToken({ token }) {
    const [copied, setCopied] = useState(false);
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(token);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            window.dispatchEvent(new CustomEvent('trac:toast', { detail: { type: 'error', message: 'Could not copy. Select the token and copy it yourself.' } }));
        }
    };
    return (
        <div role="status" className="flex flex-col gap-3 rounded-2xl border border-[oklch(86%_0.08_150)] bg-[oklch(97%_0.025_150)] px-5 py-4">
            <div className="flex gap-2.5">
                <CircleCheck size={20} aria-hidden className="flex-none text-[oklch(48%_0.13_150)]" />
                <p className="text-sm leading-5"><strong className="font-semibold">Token created.</strong> Copy it now, because you will not be able to see it again.</p>
            </div>
            <div className="flex flex-wrap gap-2.5">
                <code className="h-10 min-w-0 flex-[1_1_220px] select-all overflow-x-auto whitespace-nowrap rounded-[10px] border border-line bg-white px-3 font-mono text-[13px] leading-[38px]">{token}</code>
                <Button kind="stroke" icon={copied ? Check : Copy} onClick={copy}>{copied ? 'Copied' : 'Copy'}</Button>
            </div>
        </div>
    );
}

export default function Index({ tokens = [], newToken = null }) {
    const { data, setData, post, processing, errors, reset } = useForm({ name: '' });
    const [revoking, setRevoking] = useState(null);
    const [busy, setBusy] = useState(false);

    const submit = (e) => {
        e.preventDefault();
        post(route('integration.tokens.store'), { preserveScroll: true, onSuccess: () => reset('name') });
    };
    const revoke = () => router.delete(route('integration.tokens.destroy', revoking.id), {
        preserveScroll: true,
        onStart: () => setBusy(true),
        onFinish: () => { setBusy(false); setRevoking(null); },
    });

    return (
        <SidebarLayout title="Integration" sub="Connect MeenitsTrac to Meenits">
            <div className="flex flex-wrap items-start gap-5">
                <section className="panel flex min-w-0 flex-[1_1_440px] flex-col gap-[18px] p-6 max-sm:basis-full max-sm:p-5">
                    <div aria-hidden="true" className="flex items-center gap-3.5">
                        <Tile name="M" color="var(--trac-accent)" size={44} /><ArrowRight size={20} className="text-[#99A0AE]" /><span className="inline-flex text-trac-800"><TracLogo size={44} /></span>
                    </div>
                    <div>
                        <h2 className="text-lg font-semibold tracking-tight">Send action items from Meenits</h2>
                        <p className="mt-1 text-sm leading-5 text-sub">Connect once, and what you agree in meetings becomes tracked work.</p>
                    </div>
                    <ol className="flex flex-col gap-2.5">
                        <Step n={1}>Create a token below and copy it.</Step>
                        <Step n={2}>In Meenits, open <strong className="font-semibold">Settings, Integrations, MeenitsTrac</strong> and paste it.</Step>
                        <Step n={3}>Action items from your meetings now appear as tasks on your board.</Step>
                    </ol>
                    <form onSubmit={submit} className="flex flex-wrap items-end gap-2.5">
                        <Field label="Token name (optional)" placeholder="Meenits Integration" maxLength={255} value={data.name} onChange={(e) => setData('name', e.target.value)} error={errors.name} className="flex-[1_1_240px]" />
                        <Button type="submit" disabled={processing} className="max-sm:h-11 max-sm:w-full">{processing ? 'Creating…' : 'Create token'}</Button>
                    </form>
                </section>

                <div className="flex min-w-0 flex-[1_1_400px] flex-col gap-4 max-sm:basis-full">
                    {newToken && <NewToken key={newToken} token={newToken} />}
                    <Panel title="Your tokens" flush>
                        {tokens.length > 0 ? (
                            <ul className="mt-2">
                                {tokens.map((t) => (
                                    <li key={t.id} className="flex flex-wrap items-center gap-3 border-t border-hair px-5 py-3.5">
                                        <KeyRound size={18} strokeWidth={1.8} aria-hidden className="flex-none text-sub" />
                                        <div className="min-w-0 flex-[1_1_180px]">
                                            <div className="break-words text-sm font-medium leading-5">{t.name}</div>
                                            <div className="text-[13px] leading-[18px] text-sub">Created {isToday(t.created_at) ? 'today' : shortDay(isoDay(new Date(t.created_at)))}, {t.last_used_at ? `last used ${ago(t.last_used_at)}` : 'never used'}</div>
                                        </div>
                                        <Button kind="danger" aria-label={`Revoke ${t.name}`} onClick={() => setRevoking(t)} className="h-9 max-sm:h-11">Revoke</Button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <div className="flex flex-col items-center px-5 pb-8 pt-4 text-center">
                                <KeyRound size={22} strokeWidth={1.8} aria-hidden className="mb-3 text-trac-800" />
                                <p className="text-[15px] font-semibold">No tokens yet</p>
                                <p className="mt-1 text-sm text-sub">Create one to connect Meenits.</p>
                            </div>
                        )}
                    </Panel>
                </div>
            </div>
            <ConfirmDialog
                open={Boolean(revoking)} onClose={() => setRevoking(null)} onConfirm={revoke} busy={busy}
                title="Revoke this token?"
                text={`Meenits will no longer be able to send tasks with "${revoking?.name ?? ''}". Tasks already here stay.`}
                action="Revoke"
            />
        </SidebarLayout>
    );
}
