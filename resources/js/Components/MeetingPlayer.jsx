import { useEffect, useImperativeHandle, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Dialog as HDialog, DialogBackdrop, DialogPanel } from '@headlessui/react';
import { ArrowUpRight, VideoOff, X, Zap } from 'lucide-react';
import { Button, cx, IconButton } from '@/Components/ui';
import { longDay } from '@/lib/tasks';

const WAIT = 12000;
const length = (minutes) => (minutes ? `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}` : null);

/**
 * A task's meeting, played from the moment the task was agreed. What is inside
 * the frame is a Meenits page (/open/meeting/{id}/player), so Meenits decides who
 * may watch and Trac never handles the recording. The two talk by postMessage;
 * the messages are listed in MeenitsApp's resources/js/player.ts.
 */
function MeetingPlayer({ ref, task, onClose, onPlayback, className, style }) {
    const frame = useRef(null);
    const [height, setHeight] = useState(420);
    const [details, setDetails] = useState(null);
    const [late, setLate] = useState(false);
    const origin = new URL(task.meeting_player).origin;
    const calls = useRef({});
    useEffect(() => { calls.current = { onClose, onPlayback }; });

    useEffect(() => {
        const timer = setTimeout(() => setLate(true), WAIT);
        const hear = ({ origin: from, source, data }) => {
            if (from !== origin || source !== frame.current?.contentWindow || data?.from !== 'meenits-player') return;
            if (data.type === 'ready') { clearTimeout(timer); setLate(false); setDetails(data); calls.current.onPlayback?.(null); }
            if (data.type === 'size') setHeight(data.height);
            if (data.type === 'play') calls.current.onPlayback?.(data);
            if (data.type === 'close') calls.current.onClose();
        };
        window.addEventListener('message', hear);
        return () => { clearTimeout(timer); window.removeEventListener('message', hear); };
    }, [origin]);

    useImperativeHandle(ref, () => ({
        toggle: () => frame.current?.contentWindow.postMessage({ type: 'toggle' }, origin),
    }), [origin]);

    const about = [details?.when && longDay(details.when), length(details?.minutes)].filter(Boolean).join(', ');
    return (
        <section aria-label="Meeting recording" className={cx('flex flex-col overflow-hidden bg-white text-ink', className)} style={style}>
            <div className="flex flex-none items-center gap-3 p-2.5">
                <span className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-[10px] bg-trac-lime text-trac-950"><Zap size={17} strokeWidth={2.2} aria-hidden /></span>
                <div className="min-w-0 flex-1">
                    <h2 className="truncate text-[15px] font-semibold leading-5">{details?.title || task.source_ref?.meeting_title || 'A Meenits meeting'}</h2>
                    {about && <div className="truncate text-[13px] leading-[18px] text-sub">{about}</div>}
                </div>
                <IconButton icon={X} label="Close the recording" onClick={onClose} className="max-sm:h-11 max-sm:w-11" />
            </div>
            {late && !details ? (
                <div className="flex min-h-[300px] flex-col items-center justify-center gap-2 border-t border-line px-7 py-8 text-center">
                    <span className="mb-1 inline-flex h-12 w-12 items-center justify-center rounded-[14px] bg-weak text-sub"><VideoOff size={22} strokeWidth={1.8} aria-hidden /></span>
                    <h3 className="text-base font-semibold">The recording didn’t load</h3>
                    <p className="max-w-[290px] text-sm leading-[21px] text-sub">Check your connection and try again. The full meeting is still in Meenits.</p>
                    {task.meeting_link && <Button kind="stroke" href={task.meeting_link} external className="mt-3">Open full meeting<ArrowUpRight size={16} aria-hidden /></Button>}
                </div>
            ) : (
                <iframe
                    ref={frame} src={task.meeting_player} title="Meeting recording" allow="autoplay; fullscreen"
                    className="block min-h-0 w-full flex-[0_1_auto] border-0" style={{ height }}
                />
            )}
        </section>
    );
}

/** True while the window is at least this wide. */
const useWide = (px) => {
    const query = `(min-width: ${px}px)`;
    return useSyncExternalStore(
        (changed) => { const m = window.matchMedia(query); m.addEventListener('change', changed); return () => m.removeEventListener('change', changed); },
        () => window.matchMedia(query).matches,
    );
};

const CARD = 'w-96 flex-none rounded-[20px] shadow-lift';
const SHEET = 'fixed inset-x-0 bottom-0 mx-auto max-h-[94dvh] w-full max-w-[480px] rounded-t-[20px]';

/** Next to the task window. Where there is no room for both, a sheet over it. */
export function MeetingPlayerBeside({ ref, ...props }) {
    return (
        <>
            <div aria-hidden className="fixed inset-0 z-10 bg-[rgba(10,13,20,.5)] lg:hidden" onClick={props.onClose} />
            <MeetingPlayer
                ref={ref} {...props}
                className="z-20 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:mx-auto max-lg:max-h-[94dvh] max-lg:w-full max-lg:max-w-[480px] max-lg:rounded-t-[20px] lg:sticky lg:top-6 lg:max-h-[calc(100dvh-96px)] lg:w-96 lg:flex-none lg:rounded-[20px] lg:shadow-lift"
            />
        </>
    );
}

/** Over the corner of the board, which stays usable. On a phone, a sheet. */
export function MeetingPlayerFloating(props) {
    const wide = useWide(640);
    const { onClose } = props;
    useEffect(() => {
        if (!wide) return undefined;
        const close = (e) => { if (e.key === 'Escape' && !e.defaultPrevented) onClose(); };
        window.addEventListener('keydown', close);
        return () => window.removeEventListener('keydown', close);
    }, [wide, onClose]);

    if (wide) return createPortal(<MeetingPlayer {...props} className={cx('fixed bottom-6 right-6 z-40 max-h-[calc(100dvh-48px)] border border-line', CARD)} />, document.body);
    return (
        <HDialog open onClose={onClose} aria-label="Meeting recording" className="relative z-50">
            <DialogBackdrop className="fixed inset-0 bg-[rgba(10,13,20,.5)]" />
            <DialogPanel><MeetingPlayer {...props} className={SHEET} /></DialogPanel>
        </HDialog>
    );
}
