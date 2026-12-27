import { useEffect, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';

let toastId = 0;

export default function ToastManager() {
    const { flash, errors } = usePage().props;
    const [toasts, setToasts] = useState([]);
    const timers = useRef([]);

    const remove = (id) => setToasts((all) => all.filter((t) => t.id !== id));

    useEffect(() => {
        const firstError = errors && Object.values(errors)[0];
        const next = [
            flash?.success && { type: 'success', message: flash.success },
            (flash?.error || firstError) && { type: 'error', message: flash?.error || firstError },
        ].filter(Boolean).map((t) => ({ ...t, id: ++toastId }));
        if (!next.length) return;
        setToasts((all) => [...all, ...next]);
        next.forEach((t) => timers.current.push(setTimeout(() => remove(t.id), t.type === 'error' ? 7000 : 4000)));
    }, [flash, errors]);

    // For requests that do not go through Inertia: dispatch `trac:toast` with { type, message }.
    useEffect(() => {
        const show = ({ detail }) => {
            const id = ++toastId;
            setToasts((all) => [...all, { ...detail, id }]);
            timers.current.push(setTimeout(() => remove(id), 7000));
        };
        window.addEventListener('trac:toast', show);
        return () => window.removeEventListener('trac:toast', show);
    }, []);

    useEffect(() => () => timers.current.forEach(clearTimeout), []);

    return (
        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-0 z-[80] flex flex-col items-center gap-2 p-4 max-lg:bottom-20 sm:items-end sm:p-6">
            {toasts.map((t) => {
                const Icon = t.type === 'success' ? CircleCheck : CircleAlert;
                return (
                    <div key={t.id} role={t.type === 'error' ? 'alert' : undefined} className="pointer-events-auto flex w-full max-w-[360px] items-start gap-2.5 rounded-2xl bg-white p-3 pl-4 text-sm text-ink shadow-lift">
                        <Icon size={18} strokeWidth={2} aria-hidden className={`mt-[7px] flex-none ${t.type === 'success' ? 'text-trac-success' : 'text-trac-danger'}`} />
                        <p className="min-w-0 flex-1 py-1.5 font-medium">{t.message}</p>
                        <button type="button" aria-label="Dismiss message" onClick={() => remove(t.id)} className="icon-btn h-8 w-8"><X size={16} aria-hidden /></button>
                    </div>
                );
            })}
        </div>
    );
}
