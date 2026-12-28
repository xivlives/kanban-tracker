import { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { Dialog, DialogBackdrop, DialogPanel, Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import {
    ChartColumn, Check, ChevronDown, ChevronsUpDown, CircleDot, Ellipsis, FolderKanban, Inbox,
    LayoutDashboard, LogOut, Menu as MenuIcon, PanelLeft, Plug, Plus, User, Users, X,
} from 'lucide-react';
import TracLogo from '@/Components/TracLogo';
import CreateProjectModal from '@/Components/CreateProjectModal';
import ToastManager from '@/Components/ToastManager';
import { Avatar, cx, Dot } from '@/Components/ui';
import { projectColor } from '@/lib/tasks';

const STORE = 'meenitstrac.sidebar';
const readCollapsed = () => {
    try { return window.localStorage.getItem(STORE) === 'collapsed'; } catch { return false; }
};

const itemClass = (active, wide) => cx(
    'flex w-full items-center gap-2.5 rounded-[10px] text-left text-sm font-medium transition-colors h-[38px] max-lg:h-11',
    wide ? 'px-2.5' : 'justify-center',
    active ? 'bg-white/[.14] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,.1)]' : 'text-white/[.78] hover:bg-white/10 hover:text-white',
);

function NavItem({ icon: Icon, name, href, active, wide }) {
    return (
        <Link href={href} title={wide ? undefined : name} aria-label={wide ? undefined : name} aria-current={active ? 'page' : undefined} className={itemClass(active, wide)}>
            <Icon size={18} strokeWidth={active ? 2 : 1.8} aria-hidden className={cx('flex-none', active && 'text-trac-lime')} />
            {wide && <span className="truncate">{name}</span>}
        </Link>
    );
}

const Group = ({ children, wide }) => wide
    ? <span className="mb-1.5 px-2.5 text-xs font-medium text-white/[.66]">{children}</span>
    : <span className="sr-only">{children}</span>;

const menuPanel = 'z-[70] min-w-[200px] rounded-2xl bg-white p-1.5 text-sm text-ink shadow-lift focus:outline-none';
const menuItem = 'flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2.5 text-left font-medium data-[focus]:bg-weak';

/** Sidebar contents, shared by the desktop column and the phone drawer. */
function SidebarBody({ wide, onToggle, onClose, onNewProject }) {
    const { auth, sidebarProjects = [], currentTeam, teams = [] } = usePage().props;
    const boards = route().current('projects.*');
    const currentId = route().params?.project;
    const [open, setOpen] = useState(true);
    const is = (name) => route().current(name);
    const teamName = currentTeam?.name ?? 'My workspace';

    return (
        <>
            <div className={cx('flex h-16 flex-none items-center gap-2', wide ? 'pl-4 pr-2' : 'justify-center')}>
                {wide && (
                    <Link href={route('dashboard')} className="flex flex-1 items-center gap-2 text-[17px] font-bold tracking-tight text-white">
                        <TracLogo size={26} />MeenitsTrac
                    </Link>
                )}
                <button
                    type="button"
                    onClick={onClose ?? onToggle}
                    aria-label={onClose ? 'Close menu' : wide ? 'Collapse sidebar' : 'Expand sidebar'}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white max-lg:h-11 max-lg:w-11"
                >
                    {onClose ? <X size={20} aria-hidden /> : <PanelLeft size={18} strokeWidth={1.8} aria-hidden />}
                </button>
            </div>

            <div className="px-2 pb-4 pt-1">
                <Menu>
                    <MenuButton
                        aria-label={`Workspace: ${teamName}`}
                        title={wide ? undefined : teamName}
                        className={cx('flex h-12 w-full items-center gap-2.5 rounded-xl border border-white/[.14] bg-white/[.08] text-left text-sm font-semibold text-white hover:bg-white/[.13]', wide ? 'px-2.5' : 'justify-center')}
                    >
                        <span className="inline-flex h-7 w-7 flex-none items-center justify-center rounded-lg bg-trac-lime text-[13px] text-ink">{teamName.charAt(0).toUpperCase()}</span>
                        {wide && <><span className="min-w-0 flex-1 truncate">{teamName}</span><ChevronsUpDown size={16} aria-hidden className="flex-none text-white/70" /></>}
                    </MenuButton>
                    <MenuItems anchor={{ to: 'bottom start', gap: 6 }} className={menuPanel}>
                        <p className="px-2.5 pb-1 pt-1.5 text-xs font-medium text-sub">Workspaces</p>
                        {teams.map((team) => (
                            <MenuItem key={team.id}>
                                <button type="button" className={menuItem} onClick={() => team.id !== currentTeam?.id && router.post(route('teams.switch', team.id))}>
                                    <span className="inline-flex h-6 w-6 flex-none items-center justify-center rounded-md bg-hair text-xs font-semibold">{team.name.charAt(0).toUpperCase()}</span>
                                    <span className="max-w-[200px] flex-1 truncate">{team.name}</span>
                                    {team.id === currentTeam?.id && <Check size={16} aria-label="Current workspace" className="text-trac-800" />}
                                </button>
                            </MenuItem>
                        ))}
                    </MenuItems>
                </Menu>
            </div>

            <nav aria-label="Main" className="scrollbar-none flex flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-4 pt-0.5">
                <Group wide={wide}>Planning</Group>
                <NavItem wide={wide} icon={LayoutDashboard} name="Dashboard" href={route('dashboard')} active={is('dashboard')} />
                <button
                    type="button"
                    onClick={() => (wide ? setOpen(!open) : onToggle())}
                    aria-expanded={wide ? open : undefined}
                    aria-label={wide ? undefined : 'Boards'}
                    title={wide ? undefined : 'Boards'}
                    className={cx(itemClass(boards, wide), 'flex-none')}
                >
                    <FolderKanban size={18} strokeWidth={boards ? 2 : 1.8} aria-hidden className={cx('flex-none', boards && 'text-trac-lime')} />
                    {wide && <><span className="flex-1">Boards</span><ChevronDown size={16} aria-hidden className={cx('text-white/70 transition-transform', !open && '-rotate-90')} /></>}
                </button>
                {wide && open && (
                    <div className="flex flex-col gap-0.5 pl-5">
                        {sidebarProjects.map((p) => {
                            const on = boards && String(currentId) === String(p.id);
                            return (
                                <Link
                                    key={p.id}
                                    href={route('projects.show', p.id)}
                                    aria-current={on ? 'page' : undefined}
                                    className={cx('flex h-[34px] flex-none items-center gap-2.5 rounded-lg px-3 text-sm max-lg:h-11', on ? 'bg-white/10 font-medium text-white' : 'text-white/[.78] hover:bg-white/10 hover:text-white')}
                                >
                                    <Dot color={projectColor(p.id)} /><span className="truncate">{p.name}</span>
                                </Link>
                            );
                        })}
                        <button type="button" onClick={onNewProject} className="flex h-[34px] flex-none items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-white/[.78] hover:bg-white/10 hover:text-white max-lg:h-11">
                            <Plus size={14} strokeWidth={1.8} aria-hidden />New project
                        </button>
                    </div>
                )}
                <NavItem wide={wide} icon={Inbox} name="Backlog" href={route('backlog.index')} active={is('backlog.*')} />
                <NavItem wide={wide} icon={CircleDot} name="Issues" href={route('issues.index')} active={is('issues.*')} />
                <NavItem wide={wide} icon={ChartColumn} name="Reports" href={route('reports.index')} active={is('reports.*')} />
                <span className="h-5 flex-none" />
                <Group wide={wide}>Settings</Group>
                <NavItem wide={wide} icon={Users} name="Members" href={route('team.members.index')} active={is('team.members.*')} />
                <NavItem wide={wide} icon={Plug} name="Integration" href={route('integration.index')} active={is('integration.*')} />
                <NavItem wide={wide} icon={User} name="Profile" href={route('profile.edit')} active={is('profile.*')} />
            </nav>

            <div className="border-t border-white/[.12] p-2">
                <Menu>
                    <MenuButton aria-label={`Account: ${auth.user.name}`} className={cx('flex h-12 w-full items-center gap-2.5 rounded-[10px] text-left text-sm font-medium text-white hover:bg-white/10', wide ? 'px-2' : 'justify-center')}>
                        <Avatar name={auth.user.name} size={32} ring="rgba(255,255,255,.3)" />
                        {wide && <><span className="min-w-0 flex-1 truncate">{auth.user.name}</span><Ellipsis size={18} aria-hidden className="flex-none text-white/70" /></>}
                    </MenuButton>
                    <MenuItems anchor={{ to: 'top start', gap: 6 }} className={menuPanel}>
                        <p className="max-w-[240px] truncate px-2.5 pb-1 pt-1.5 text-xs text-sub">{auth.user.email}</p>
                        <MenuItem><Link href={route('profile.edit')} className={menuItem}><User size={17} strokeWidth={1.8} aria-hidden className="text-sub" />Profile</Link></MenuItem>
                        <MenuItem><button type="button" onClick={() => router.post(route('logout'))} className={cx(menuItem, 'text-late')}><LogOut size={17} strokeWidth={1.8} aria-hidden />Log out</button></MenuItem>
                    </MenuItems>
                </Menu>
            </div>
        </>
    );
}

/**
 * The signed-in shell: sidebar on computers, a bar and a drawer on phones.
 * `header` replaces the standard desktop header; `phoneAction` sits at the right of the phone bar;
 * `fab` is { label, onClick } for the round button on phones.
 * `fill` pins the shell to the viewport instead of letting the page grow, so a view
 * (the board) can hand its own panes the leftover height and scroll inside them.
 */
export default function SidebarLayout({ title, sub, actions, header, phoneAction, fab, children, bodyClass = 'gap-4', fill = false }) {
    const { url } = usePage();
    const [collapsed, setCollapsed] = useState(readCollapsed);
    const [peek, setPeek] = useState(false);
    const [drawer, setDrawer] = useState(false);
    const [newProject, setNewProject] = useState(false);
    const wide = !collapsed || peek;

    useEffect(() => { setDrawer(false); }, [url]);

    const toggle = () => {
        const next = !collapsed;
        setCollapsed(next);
        setPeek(false);
        try { window.localStorage.setItem(STORE, next ? 'collapsed' : 'expanded'); } catch { /* not remembered in private mode */ }
    };
    const openNewProject = () => { setDrawer(false); setNewProject(true); };

    return (
        <div className={cx('flex bg-white text-ink', fill ? 'h-dvh overflow-hidden' : 'min-h-dvh')}>
            {!header && title && <Head title={title} />}
            <aside className={cx('sticky top-0 z-30 h-dvh flex-none transition-[width] duration-200 max-lg:hidden', collapsed ? 'w-16' : 'w-[216px]')}>
                <div
                    onMouseEnter={() => collapsed && setPeek(true)}
                    onMouseLeave={() => setPeek(false)}
                    className={cx('trac-sidebar relative flex h-full flex-col text-white transition-[width] duration-200', wide ? 'w-[216px]' : 'w-16', peek && 'shadow-lift')}
                >
                    <SidebarBody wide={wide} onToggle={toggle} onNewProject={openNewProject} />
                </div>
            </aside>

            <Dialog open={drawer} onClose={setDrawer} className="relative z-50 lg:hidden">
                <DialogBackdrop transition className="fixed inset-0 bg-[rgba(10,13,20,.5)] transition-opacity duration-150 data-[closed]:opacity-0" />
                <DialogPanel transition aria-label="Menu" className="trac-sidebar fixed inset-y-0 left-0 flex w-[288px] max-w-[84%] flex-col text-white transition duration-200 data-[closed]:-translate-x-full">
                    <SidebarBody wide onClose={() => setDrawer(false)} onNewProject={openNewProject} />
                </DialogPanel>
            </Dialog>

            <div className={cx('flex min-w-0 flex-1 flex-col', fill && 'min-h-0')}>
                <div className="sticky top-0 z-20 flex h-14 flex-none items-center gap-1 border-b border-line bg-white px-2 lg:hidden">
                    <button type="button" aria-label="Open menu" onClick={() => setDrawer(true)} className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-[10px]"><MenuIcon size={18} strokeWidth={1.8} aria-hidden /></button>
                    <span className="min-w-0 flex-1 truncate text-[17px] font-semibold" aria-hidden="true">{title}</span>
                    {phoneAction}
                </div>
                {header ?? (
                    <header className="flex min-h-[72px] flex-none flex-wrap items-center gap-3 border-b border-line px-8 py-3 max-lg:sr-only">
                        <div className="min-w-0 flex-1 basis-60">
                            <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
                            {sub && <p className="text-sm text-sub">{sub}</p>}
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5 max-lg:hidden">{actions}</div>
                    </header>
                )}
                <main className={cx('flex flex-1 flex-col px-8 pb-8 pt-6 max-lg:px-4 max-lg:pt-4', fab && 'max-lg:pb-24', fill && 'min-h-0 overflow-hidden', bodyClass)}>{children}</main>
            </div>

            {fab && (
                <button type="button" aria-label={fab.label} onClick={fab.onClick} className="btn-primary fixed bottom-5 right-4 z-30 inline-flex h-14 w-14 items-center justify-center rounded-[18px] border !shadow-lift lg:hidden">
                    <Plus size={24} strokeWidth={2.2} aria-hidden />
                </button>
            )}
            <CreateProjectModal show={newProject} onClose={() => setNewProject(false)} />
            <ToastManager />
        </div>
    );
}
