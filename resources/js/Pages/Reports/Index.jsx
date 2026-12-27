import { useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import { ChartColumn, RefreshCw } from 'lucide-react';
import { Button, EmptyState, Progress, StatusDot, Tile } from '@/Components/ui';
import SidebarLayout from '@/Layouts/SidebarLayout';
import { projectColor, STATUSES } from '@/lib/tasks';

function updatedAt(reports) {
    const latest = reports.map((r) => r.last_generated_at).filter(Boolean).sort().pop();
    if (!latest) return 'How far along each project is';
    const date = new Date(latest);
    const day = date.toDateString() === new Date().toDateString()
        ? 'today'
        : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    return `Updated ${day} at ${date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

function countsOf(report) {
    const counts = { pending: report.pending_tasks, 'in-progress': report.in_progress_tasks, done: report.completed_tasks };
    const known = counts.pending + counts['in-progress'] + counts.done;
    return { ...counts, 'in-review': Math.max(0, report.total_tasks - known) };
}

function ReportCard({ report }) {
    const { project, total_tasks: total, completed_tasks: done } = report;
    const counts = countsOf(report);
    return (
        <section className="panel max-w-[560px] p-5">
            <div className="flex items-center gap-3">
                <Tile name={project.name} color={projectColor(project.id)} size={36} />
                <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{project.name}</h2>
            </div>
            <div className="mb-3 mt-5 flex items-baseline gap-2.5">
                <span className="text-[32px] font-semibold leading-9 tracking-tight">{total ? Math.round((done / total) * 100) : 0}%</span>
                <span className="text-sm text-sub">{done} of {total} done</span>
            </div>
            <Progress counts={counts} />
            <ul className="mt-4">
                {STATUSES.map((s) => (
                    <li key={s.id} className="flex h-9 items-center gap-2.5 border-t border-hair text-sm">
                        <StatusDot status={s.id} /><span className="flex-1">{s.label}</span><span className="font-medium tabular-nums">{counts[s.id]}</span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

export default function Index({ reports = [] }) {
    const [busy, setBusy] = useState(false);
    const timer = useRef();
    useEffect(() => () => clearTimeout(timer.current), []);

    // The figures are worked out in the background, so read them again shortly after asking.
    const update = () => router.post(route('reports.generate'), {}, {
        preserveScroll: true,
        onStart: () => setBusy(true),
        onError: () => setBusy(false),
        onSuccess: () => { timer.current = setTimeout(() => router.reload({ only: ['reports'], onFinish: () => setBusy(false) }), 4000); },
    });
    const button = (kind) => <Button kind={kind} icon={RefreshCw} disabled={busy} onClick={update}>{busy ? 'Updating…' : 'Update reports'}</Button>;

    return (
        <SidebarLayout title="Reports" sub={updatedAt(reports)} actions={reports.length > 0 && button('stroke')}>
            {reports.length > 0 ? (
                <>
                    <div className="flex flex-wrap items-center justify-between gap-2 lg:hidden"><span className="text-[13px] text-sub">{updatedAt(reports)}</span>{button('stroke')}</div>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-4">
                        {reports.map((r) => <ReportCard key={r.id} report={r} />)}
                    </div>
                </>
            ) : (
                <EmptyState icon={ChartColumn} title="No reports yet" text="Reports appear here once a project has tasks.">{button('primary')}</EmptyState>
            )}
        </SidebarLayout>
    );
}
