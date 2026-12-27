import { Link } from '@inertiajs/react';
import { ArrowDown } from 'lucide-react';
import TracLogo from '@/Components/TracLogo';
import { TaskCard } from '@/Components/TaskCard';
import ToastManager from '@/Components/ToastManager';

/** Sign-in and sign-up: what Trac does on one side, the form on the other. */
export default function GuestLayout({ title, text, children }) {
    return (
        <div className="flex min-h-dvh flex-col bg-white text-ink lg:flex-row">
            <aside className="trac-sidebar flex min-w-0 flex-col justify-between gap-12 px-12 py-10 text-white max-lg:h-[60px] max-lg:flex-none max-lg:justify-center max-lg:px-5 max-lg:py-0 lg:flex-1">
                <Link href="/" className="inline-flex items-center gap-2 self-start text-lg font-bold tracking-tight"><TracLogo size={28} />MeenitsTrac</Link>
                <div inert aria-hidden="true" className="flex max-w-[400px] flex-col gap-3 max-lg:hidden">
                    <p className="rounded-[14px] rounded-bl bg-white/10 px-4 py-3.5 text-[15px] leading-[22px]">“Kemi, please send the revised quote by Friday.”</p>
                    <ArrowDown size={20} strokeWidth={2.2} className="self-center text-trac-lime" />
                    <div className="text-ink"><TaskCard task={{ title: 'Send the revised quote', task_key: 'WEB-13', status: 'pending', source_app: 'MeenitsApp', assigned_user: { name: 'Kemi' } }} /></div>
                </div>
                <div className="max-lg:hidden">
                    <p className="text-4xl font-semibold leading-[42px] tracking-tight">Track every task.<br />Close every loop.</p>
                    <p className="mt-3 max-w-[400px] text-pretty text-base text-white/[.82]">Action items from your meetings become work your team can see and finish.</p>
                </div>
            </aside>
            <main className="flex min-w-0 flex-1 justify-center px-6 py-10 max-lg:px-5 max-lg:pt-9 lg:flex-[1.3] lg:items-center">
                <div className="w-full max-w-[400px]">
                    <div className="mb-7">
                        <h1 className="text-[28px] font-semibold leading-9 tracking-tight">{title}</h1>
                        <p className="mt-1.5 text-pretty text-base text-sub">{text}</p>
                    </div>
                    {children}
                </div>
            </main>
            <ToastManager />
        </div>
    );
}
