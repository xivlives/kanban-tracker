/** Shared names, colours and dates for tasks. One place, so every view agrees. */

export const STATUSES = [
    { id: 'pending', label: 'To do', color: 'var(--trac-orange)', bar: 'oklch(93% 0.055 65)' },
    { id: 'in-progress', label: 'In progress', color: 'var(--trac-primary)', bar: 'var(--trac-primary-200)' },
    { id: 'in-review', label: 'In review', color: 'var(--trac-accent)', bar: 'oklch(94% 0.12 118)', ring: true },
    { id: 'done', label: 'Done', color: 'var(--trac-success)', bar: 'oklch(92% 0.06 150)' },
];
export const statusOf = (id) => STATUSES.find((s) => s.id === id) ?? STATUSES[0];

export const PRIORITIES = [
    { id: 'urgent', label: 'Urgent', color: 'var(--trac-danger)' },
    { id: 'high', label: 'High', color: 'var(--trac-orange)' },
    { id: 'medium', label: 'Medium', color: '#9ca3af' },
    { id: 'low', label: 'Low', color: '#cbd5e1' },
];
export const priorityOf = (id) => PRIORITIES.find((p) => p.id === id) ?? PRIORITIES[2];
export const priorityRank = (id) => PRIORITIES.indexOf(priorityOf(id));

const hash = (value) => {
    let h = 0;
    for (const c of String(value ?? '')) h = (h * 31 + c.charCodeAt(0)) | 0;
    return Math.abs(h);
};

const LABEL_COLORS = {
    design: ['oklch(94% 0.04 220)', 'var(--trac-primary-800)'],
    content: ['oklch(95% 0.045 65)', 'oklch(45% 0.12 55)'],
    development: ['#EDF0F4', '#2B303B'],
    bug: ['oklch(95% 0.03 25)', 'oklch(46% 0.17 27)'],
    launch: ['oklch(95% 0.05 150)', 'oklch(41% 0.1 150)'],
};
const LABEL_PALETTE = Object.values(LABEL_COLORS);
export const labelColors = (label) =>
    LABEL_COLORS[String(label).trim().toLowerCase()] ?? LABEL_PALETTE[hash(label) % LABEL_PALETTE.length];

const AVATAR_COLORS = [
    ['var(--trac-primary-800)', '#fff'],
    ['var(--trac-orange)', 'var(--trac-ink)'],
    ['var(--trac-accent)', 'var(--trac-ink)'],
    ['var(--trac-primary)', 'var(--trac-primary-950)'],
];
// The top bits of a multiplied hash spread short names out; the low bits barely differ.
export const avatarColors = (name) => AVATAR_COLORS[Math.imul(hash(name), 2654435761) >>> 30];

const PROJECT_COLORS = ['var(--trac-primary)', 'var(--trac-orange)', 'var(--trac-accent)', 'var(--trac-primary-200)'];
/** Projects have whole-number ids, so neighbours always get different colours. */
export const projectColor = (id) => {
    const n = Number(id);
    return PROJECT_COLORS[(Number.isFinite(n) ? Math.max(n - 1, 0) : hash(id)) % PROJECT_COLORS.length];
};

/* ---------- dates: tasks store a day, not a moment, so compare plain YYYY-MM-DD ---------- */
export const isoDay = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const today = () => isoDay(new Date());
/** The day part of a stored due date ("2026-12-27T00:00:00Z" becomes "2026-12-27"). */
export const dayOf = (value) => (value ? String(value).slice(0, 10) : null);
export const toDate = (day) => {
    const [y, m, d] = day.split('-').map(Number);
    return new Date(y, m - 1, d);
};
export const addDays = (day, n) => {
    const d = toDate(day);
    d.setDate(d.getDate() + n);
    return isoDay(d);
};
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 86400000);
export const shortDay = (day) => {
    const d = toDate(day);
    // The year only helps when the date is far off: in December, "4 Jan" is clear enough.
    const year = Math.abs(daysBetween(today(), day)) < 180 ? undefined : 'numeric';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year });
};
export const longDay = (value) =>
    new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** What to say about a due date: { text, tone } where tone is late, soon or plain. */
export function dueInfo(value, { done = false, relative = false } = {}) {
    const day = dayOf(value);
    if (!day) return null;
    if (done) return { text: shortDay(day), tone: 'plain' };
    const diff = daysBetween(today(), day);
    if (diff < 0) {
        const late = -diff === 1 ? '1 day late' : `${-diff} days late`;
        return { text: relative ? late : shortDay(day), tone: 'late' };
    }
    if (diff === 0) return { text: 'Today', tone: 'soon' };
    if (diff === 1) return { text: 'Tomorrow', tone: 'plain' };
    if (relative && diff < 7) return { text: toDate(day).toLocaleDateString('en-GB', { weekday: 'short' }), tone: 'plain' };
    return { text: shortDay(day), tone: 'plain' };
}

export function ago(value) {
    if (!value) return null;
    const minutes = Math.round((Date.now() - new Date(value)) / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
    const days = Math.round(hours / 24);
    if (days === 1) return 'yesterday';
    if (days < 7) return `${days} days ago`;
    return longDay(value);
}

/** Seconds into a recording as 12:40, or 1:02:40 past the hour. */
export function clock(seconds) {
    const s = Math.max(0, Math.floor(seconds || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Tasks sent over from a Meenits meeting carry this source (see TaskIntegrationController). */
export const fromMeeting = (task) => task.source_app === 'meenits';

export function matchesTask(task, { search = '', assignee = '', label = '', priority = '', status = '', project = '' }) {
    const q = search.trim().toLowerCase();
    if (q && !`${task.title} ${task.task_key ?? ''} ${task.description ?? ''}`.toLowerCase().includes(q)) return false;
    if (assignee === 'none' ? task.assigned_to : assignee && String(task.assigned_to) !== String(assignee)) return false;
    if (label && task.label !== label) return false;
    if (priority && (task.priority ?? 'medium') !== priority) return false;
    if (status && task.status !== status) return false;
    if (project && String(task.project_id) !== String(project)) return false;
    return true;
}
