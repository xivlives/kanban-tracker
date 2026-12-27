import { Link } from '@inertiajs/react';
import TracLogo from '@/Components/TracLogo';
import ToastManager from '@/Components/ToastManager';
import { Avatar } from '@/Components/ui';

/** One centred card for every state of a team invitation. */
export default function InviteCard({ person, icon: Icon, tone = ['var(--trac-primary-50)', 'var(--trac-primary-800)'], title, text, foot, children }) {
    return (
        <div className="flex min-h-dvh flex-col bg-weak text-ink">
            <header className="px-10 py-7 max-sm:px-5"><Link href="/" className="inline-flex items-center gap-2 text-lg font-bold tracking-tight"><TracLogo size={28} />MeenitsTrac</Link></header>
            <main className="flex flex-1 items-center justify-center px-6 pb-20 max-sm:px-4">
                <section className="flex w-full max-w-[440px] flex-col items-center gap-2 rounded-[20px] border border-line bg-white px-8 py-9 text-center shadow-xs max-sm:px-5">
                    {person
                        ? <Avatar name={person} size={56} />
                        : <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl" style={{ background: tone[0], color: tone[1] }}><Icon size={26} strokeWidth={1.8} aria-hidden /></span>}
                    <h1 className="mt-3 text-balance text-[22px] font-semibold leading-[30px] tracking-tight">{title}</h1>
                    <p className="max-w-full text-pretty break-words text-[15px] leading-[22px] text-sub">{text}</p>
                    <div className="mt-4 w-full">{children}</div>
                    {foot && <p className="mt-1.5 text-[13px] text-sub">{foot}</p>}
                </section>
            </main>
            <ToastManager />
        </div>
    );
}
