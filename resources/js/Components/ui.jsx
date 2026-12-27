import { Link } from '@inertiajs/react';
import { Dialog as HDialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { Calendar, ChevronDown, Flag, Search, SlidersHorizontal, X, Zap } from 'lucide-react';
import { useId, useState } from 'react';
import { avatarColors, dueInfo, labelColors, priorityOf, projectColor, statusOf, STATUSES } from '@/lib/tasks';

export const cx = (...parts) => parts.filter(Boolean).join(' ');

// Written out in full so Tailwind keeps them in the build.
const KINDS = { primary: 'btn-primary', stroke: 'btn-stroke', lime: 'btn-lime', glass: 'btn-glass', danger: 'btn-danger', delete: 'btn-delete' };

/* ---------- actions ---------- */
export function Button({ kind = 'primary', size, icon: Icon, href, external, className, children, ...props }) {
    const cls = cx('btn', KINDS[kind], size === 'lg' && 'btn-lg', size === 'touch' && 'btn-touch', className);
    const inner = <>{Icon && <Icon size={17} strokeWidth={1.8} aria-hidden />}{children}</>;
    if (href && external) return <a href={href} className={cls} {...props}>{inner}</a>;
    if (href) return <Link href={href} className={cls} {...props}>{inner}</Link>;
    return <button type="button" className={cls} {...props}>{inner}</button>;
}

export function IconButton({ icon: Icon, label, size = 18, className, ...props }) {
    return (
        <button type="button" aria-label={label} title={label} className={cx('icon-btn', className)} {...props}>
            <Icon size={size} strokeWidth={1.8} aria-hidden />
        </button>
    );
}

/* ---------- form fields ---------- */
/** Label, control and hint or error, tied together for screen readers. */
export function Field({ label, as = 'input', icon: Icon, hint, error, children, className, inputClassName, ...props }) {
    const auto = useId();
    const id = props.id ?? auto;
    const note = error || hint;
    const Tag = as;
    const shared = {
        ...props,
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': note ? `${id}-note` : undefined,
        className: cx('field max-sm:min-h-11', Icon && 'pl-9', inputClassName),
    };
    return (
        <div className={cx('flex min-w-0 flex-col gap-1.5', className)}>
            <label htmlFor={id} className="text-sm font-medium">{label}</label>
            <span className="relative block">
                {Icon && <Icon size={16} strokeWidth={1.8} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sub" />}
                {children ? <Tag {...shared}>{children}</Tag> : <Tag {...shared} />}
            </span>
            {note && <span id={`${id}-note`} className={cx('text-[13px] leading-[18px]', error ? 'text-late' : 'text-sub')}>{note}</span>}
        </div>
    );
}

export const Two = ({ children, min = 180 }) => (
    <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}px, 100%), 1fr))` }}>{children}</div>
);

export function SearchBox({ value, onChange, placeholder, className, ...props }) {
    return (
        <label className={cx('flex h-9 items-center gap-2 rounded-[10px] border border-line bg-white px-2.5 text-sub shadow-xs focus-within:border-trac focus-within:ring-[3px] focus-within:ring-trac-100 max-sm:h-11', className)}>
            <Search size={17} strokeWidth={1.8} aria-hidden className="flex-none" />
            <input
                type="search"
                aria-label={placeholder}
                placeholder={placeholder}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="field-search min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-ink placeholder:text-[#717784] focus:ring-0"
                {...props}
            />
        </label>
    );
}

/** Looks like a button, behaves like a normal select (so phones get their own picker). */
export function FilterSelect({ icon: Icon, label, value, onChange, options, className }) {
    const chosen = options.find((o) => String(o.value) === String(value));
    const on = value !== '' && value != null;
    return (
        <span className={cx('btn relative h-9 font-medium focus-within:ring-[3px] focus-within:ring-trac-100 max-sm:h-11', on ? 'border-trac-200 bg-trac-50 text-trac-800' : 'btn-stroke', className)}>
            {Icon && <Icon size={17} strokeWidth={1.8} aria-hidden />}
            <span className="max-w-[140px] truncate">{on && chosen ? chosen.label : label}</span>
            <ChevronDown size={15} strokeWidth={1.8} aria-hidden />
            <select
                aria-label={label}
                value={value ?? ''}
                onChange={(e) => onChange(e.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer appearance-none border-0 bg-none p-0 text-base text-ink opacity-0"
            >
                <option value="">{`Any ${label.toLowerCase()}`}</option>
                {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
        </span>
    );
}

/**
 * Search and filters above a list. On phones the filters fold behind one button;
 * with `lead` (a view switcher) the search folds away as well.
 */
export function Tools({ search, onSearch, placeholder = 'Search tasks', filters = [], lead, children }) {
    const active = filters.filter((f) => f.value !== '' && f.value != null).length;
    const [showFilters, setShowFilters] = useState(false);
    const [showSearch, setShowSearch] = useState(Boolean(search));
    const clear = active > 0 && (
        <button type="button" onClick={() => filters.forEach((f) => f.onChange(''))} className="h-9 rounded-lg px-2 text-sm font-medium text-trac-800 hover:text-trac-950 max-sm:h-11">Clear filters</button>
    );
    const list = filters.map((f) => <FilterSelect key={f.label} {...f} />);
    return (
        <>
            <div className="flex flex-wrap items-center gap-2.5 max-sm:hidden">
                {onSearch && <SearchBox value={search} onChange={onSearch} placeholder={placeholder} className="w-[280px]" />}
                {list}{clear}{children}
            </div>
            <div className="flex flex-col gap-2.5 sm:hidden">
                <div className="flex items-center gap-2">
                    {lead ? <>{lead}<span className="flex-1" /></> : onSearch && <SearchBox value={search} onChange={onSearch} placeholder={placeholder} className="flex-1" />}
                    {lead && onSearch && <IconButton icon={Search} label={placeholder} aria-expanded={showSearch} onClick={() => { if (showSearch) onSearch(''); setShowSearch(!showSearch); }} className="h-11 w-11" />}
                    {filters.length > 0 && (
                        <span className="relative">
                            <IconButton icon={SlidersHorizontal} label="Filter tasks" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)} className={cx('h-11 w-11', !lead && 'border border-line')} />
                            {active > 0 && <span className="pointer-events-none absolute right-1 top-1 h-2 w-2 rounded-full bg-trac" />}
                        </span>
                    )}
                </div>
                {lead && showSearch && <SearchBox value={search} onChange={onSearch} placeholder={placeholder} autoFocus />}
                {showFilters && <div className="flex flex-wrap items-center gap-2">{list}{clear}</div>}
                {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
            </div>
        </>
    );
}

/* ---------- small pieces ---------- */
export function Avatar({ name, size = 24, ring = '#fff' }) {
    const [background, color] = avatarColors(name);
    return (
        <span
            title={name}
            className="inline-flex flex-none items-center justify-center rounded-full font-semibold"
            style={{ width: size, height: size, background, color, fontSize: Math.round(size * 0.44), boxShadow: ring ? `0 0 0 2px ${ring}` : undefined }}
        >
            {name?.charAt(0)?.toUpperCase() ?? '?'}
        </span>
    );
}

export function Avatars({ people = [], size = 24, max = 4 }) {
    if (!people.length) return null;
    const more = people.length - max;
    return (
        <span className="flex gap-1" role="img" aria-label={`Members: ${people.map((p) => p.name).join(', ')}`}>
            {people.slice(0, max).map((p) => <Avatar key={p.id ?? p.name} name={p.name} size={size} />)}
            {more > 0 && <span className="inline-flex items-center justify-center rounded-full bg-hair px-1.5 text-xs font-semibold text-sub" style={{ minWidth: size, height: size }}>+{more}</span>}
        </span>
    );
}

export const Person = ({ user, size = 24 }) => user
    ? <span className="inline-flex min-w-0 items-center gap-2"><Avatar name={user.name} size={size} /><span className="truncate">{user.name}</span></span>
    : <span className="text-sub">Unassigned</span>;

export function Tile({ name, color, size = 40 }) {
    return (
        <span
            aria-hidden="true"
            className="inline-flex flex-none items-center justify-center font-bold text-trac-950"
            style={{ width: size, height: size, borderRadius: Math.round(size / 4), background: color, fontSize: Math.round(size * 0.4) }}
        >
            {name?.charAt(0)?.toUpperCase()}
        </span>
    );
}

export const Dot = ({ color, ring, size = 8 }) => (
    <span aria-hidden="true" className="flex-none rounded-full" style={{ width: size, height: size, background: color, boxShadow: ring ? '0 0 0 1px oklch(60% 0.13 120)' : undefined }} />
);
export const StatusDot = ({ status, size }) => { const s = statusOf(status); return <Dot color={s.color} ring={s.ring} size={size} />; };

export const StatusBadge = ({ status }) => (
    <span className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-[7px] border border-line bg-white px-2 text-xs font-medium">
        <StatusDot status={status} size={7} />{statusOf(status).label}
    </span>
);

export function Priority({ value, className }) {
    const p = priorityOf(value);
    return (
        <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap align-middle text-[13px]', className)}>
            <Flag size={14} strokeWidth={2.4} color={p.color} aria-hidden />{p.label}
        </span>
    );
}

export function Badge({ children, bg = '#EDF0F4', color = '#2B303B' }) {
    return <span className="inline-flex h-5 max-w-full items-center rounded-md px-2 text-xs font-medium" style={{ background: bg, color }}><span className="truncate">{children}</span></span>;
}
export function LabelBadge({ label }) {
    if (!label) return null;
    const [bg, color] = labelColors(label);
    return <Badge bg={bg} color={color}>{label}</Badge>;
}

const meetingHint = (title) => (title ? `From the meeting: ${title}` : 'From a Meenits meeting');
const BADGE = 'inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-md bg-trac-lime pl-1.5 pr-2 text-xs font-medium text-trac-950';
/** With `onPlay` the tag is a button that plays the meeting. Its touch area is larger than the tag. */
export const MeetingBadge = ({ title, onPlay }) => onPlay ? (
    <button
        type="button" title="Play the meeting" aria-label={`From meeting${title ? `, ${title}` : ''}. Play the recording`}
        onClick={(e) => { e.stopPropagation(); onPlay(); }} onKeyDown={(e) => e.stopPropagation()}
        className={cx(BADGE, "relative after:absolute after:-inset-x-1 after:-inset-y-1.5 after:content-[''] hover:brightness-95 max-sm:after:-inset-y-3")}
    >
        <Zap size={12} strokeWidth={2.2} aria-hidden />From meeting
    </button>
) : (
    <span title={meetingHint(title)} className={BADGE}>
        <Zap size={12} strokeWidth={2.2} aria-hidden />From meeting
    </span>
);
export const MeetingMark = ({ title }) => (
    <span role="img" aria-label={meetingHint(title)} title={meetingHint(title)} className="inline-flex h-5 w-5 flex-none items-center justify-center rounded-md bg-trac-lime text-trac-950">
        <Zap size={12} strokeWidth={2.2} aria-hidden />
    </span>
);

const TONE = { late: 'font-medium text-late', soon: 'font-medium text-soon', plain: '' };
export function Due({ value, done, relative, icon, empty = 'No date', className }) {
    const due = dueInfo(value, { done, relative });
    if (!due) return empty ? <span className="text-sub">{empty}</span> : null;
    return (
        <span className={cx('inline-flex items-center gap-1 whitespace-nowrap', TONE[due.tone], due.tone === 'plain' && (done || icon) && 'text-sub', className)}>
            {icon && <Calendar size={13} strokeWidth={1.8} aria-hidden />}
            <span>{due.text}{due.tone === 'late' && !relative && <span className={icon ? 'sr-only' : undefined}>, late</span>}</span>
        </span>
    );
}

export const ProjectName = ({ project, className }) => project
    ? <span className={cx('inline-flex min-w-0 items-center gap-1.5', className)}><Dot color={projectColor(project.id)} size={7} /><span className="truncate">{project.name}</span></span>
    : null;

/** One bar split by status, done first. `counts` is keyed by status id. */
export function Progress({ counts, height = 8 }) {
    const parts = [...STATUSES].reverse().filter((s) => counts[s.id] > 0);
    return (
        <div aria-hidden="true" className="flex gap-0.5 overflow-hidden rounded-full bg-hair" style={{ height }}>
            {parts.map((s) => <span key={s.id} style={{ flex: counts[s.id], background: s.color }} />)}
        </div>
    );
}

/* ---------- page pieces ---------- */
export function Panel({ title, side, flush, className, children }) {
    return (
        <section className={cx('panel min-w-0 overflow-hidden', className)}>
            <div className="flex items-center gap-2 px-5 pt-4">
                <h2 className="flex-1 text-base font-semibold">{title}</h2>
                {side && <span className="text-[13px] text-sub">{side}</span>}
            </div>
            <div className={flush ? 'pt-2' : 'px-5 pb-5 pt-3.5'}>{children}</div>
        </section>
    );
}

export function EmptyState({ icon: Icon, title, text, children, className }) {
    return (
        <div className={cx('panel flex flex-col items-center px-6 py-16 text-center', className)}>
            {Icon && <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full border border-line text-trac-800 shadow-xs"><Icon size={22} strokeWidth={1.8} aria-hidden /></span>}
            <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
            {text && <p className="mt-1.5 max-w-[420px] text-pretty text-[15px] leading-[22px] text-sub">{text}</p>}
            {children && <div className="mt-5 flex flex-wrap justify-center gap-2.5">{children}</div>}
        </div>
    );
}

/** A dialog on computers, a full screen on phones. Pass `onSubmit` to make it a form. */
/** `side` is a second card beside the dialog. It is part of it: pressing it does not close the dialog. */
export function Dialog({ open = true, onClose, title, sub, width = 520, footer, onSubmit, header, small, side, children }) {
    const Body = onSubmit ? 'form' : 'div';
    return (
        <HDialog open={open} onClose={onClose} className="relative z-50">
            <DialogBackdrop transition className="fixed inset-0 bg-[rgba(10,13,20,.5)] transition-opacity duration-150 data-[closed]:opacity-0" />
            <div className={cx('fixed inset-0 overflow-y-auto', small && 'max-sm:p-4')}>
                <div className={cx('flex min-h-full items-start justify-center sm:px-4 sm:pb-6 sm:pt-[72px]', small && 'max-sm:items-center')}>
                    <DialogPanel
                        transition
                        className={cx('flex w-full items-start gap-4 text-ink transition duration-150 data-[closed]:translate-y-2 data-[closed]:opacity-0', !small && 'max-sm:!max-w-none')}
                        style={{ maxWidth: side ? width + 400 : width }}
                    >
                        <Body onSubmit={onSubmit} className={cx('flex min-w-0 flex-1 flex-col bg-white shadow-lift sm:rounded-[20px]', small ? 'max-sm:rounded-[20px]' : 'max-sm:min-h-dvh')}>
                            {header ?? (
                                <div className="flex items-start gap-3 pl-6 pr-4 pt-5 max-sm:items-center max-sm:border-b max-sm:border-line max-sm:py-1.5 max-sm:pl-5 max-sm:pr-2">
                                    <div className="flex-1">
                                        <DialogTitle className="text-lg font-semibold tracking-tight max-sm:text-[17px]">{title}</DialogTitle>
                                        {sub && <p className="mt-0.5 text-sm text-sub max-sm:hidden">{sub}</p>}
                                    </div>
                                    <IconButton icon={X} label="Close" onClick={onClose} className="h-8 w-8 max-sm:h-11 max-sm:w-11" />
                                </div>
                            )}
                            {header ? children : <div className="flex flex-1 flex-col gap-4 px-6 pb-6 pt-4 max-sm:px-5 max-sm:py-5">{children}</div>}
                            {footer && <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-line px-6 py-4 max-sm:sticky max-sm:bottom-0 max-sm:bg-white max-sm:px-4 max-sm:py-3 max-sm:last:rounded-b-[20px]">{footer}</div>}
                        </Body>
                        {side}
                    </DialogPanel>
                </div>
            </div>
        </HDialog>
    );
}

/** Ask before something that cannot be undone. */
export function ConfirmDialog({ open, onClose, title, text, action, onConfirm, busy }) {
    return (
        <Dialog
            open={open} onClose={onClose} title={title} width={440} small
            footer={<><Button kind="stroke" onClick={onClose}>Cancel</Button><Button kind="delete" disabled={busy} onClick={onConfirm}>{action}</Button></>}
        >
            <p className="text-pretty text-[15px] leading-[22px] text-sub">{text}</p>
        </Dialog>
    );
}
