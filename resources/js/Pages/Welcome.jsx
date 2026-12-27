import { Head, Link } from '@inertiajs/react';
import { motion, MotionConfig } from 'motion/react';
import { BookOpen, Briefcase, Check, Users } from 'lucide-react';
import TracLogo from '@/Components/TracLogo';
import { BacklogDemo, BoardDemo, MeetingDemo, ReportDemo, TeamDemo, TimelineDemo } from '@/Components/landing/FeatureDemos';
import HeroBoard from '@/Components/landing/HeroBoard';
import { EASE, Reveal } from '@/Components/landing/Reveal';
import { Button, cx } from '@/Components/ui';

const WRAP = 'mx-auto w-full max-w-[1280px] px-8 max-sm:px-5';

/* ---------- features ---------- */
function Feature({ title, body, wide, half, dark, children }) {
    return (
        <Reveal as="article" whileHover={{ y: -4 }} className={cx('flex min-w-0 flex-col gap-6 overflow-hidden rounded-[20px] border p-6 max-sm:basis-full max-sm:p-5', dark ? 'trac-brand-gradient border-trac-950 text-white' : 'border-line bg-white shadow-xs', wide ? 'flex-[2_1_600px]' : half ? 'flex-[1_1_460px]' : 'flex-[1_1_300px]')}>
            <div className="flex min-h-[216px] flex-1 flex-col justify-center">{children}</div>
            <div className="min-h-[74px]">
                <h3 className="text-lg font-semibold leading-6 tracking-tight">{title}</h3>
                <p className={cx('mt-1.5 text-pretty text-[15px] leading-[22px]', dark ? 'text-white/80' : 'text-sub')}>{body}</p>
            </div>
        </Reveal>
    );
}

const Heading = ({ title, sub }) => (
    <Reveal className="flex max-w-[640px] flex-col gap-3">
        <h2 className="text-balance text-[40px] font-semibold leading-[48px] tracking-tight max-sm:text-[32px] max-sm:leading-10">{title}</h2>
        {sub && <p className="text-pretty text-lg leading-7 text-sub">{sub}</p>}
    </Reveal>
);

const STEPS = [
    ['Create a project', 'Name it, describe it and invite your team. It takes seconds.'],
    ['Add and assign tasks', 'Give each task an owner and a due date, then drag it across the board as work moves.'],
    ['Connect Meenits, if you like', 'Link your account once and action items from your meetings go straight to the right board.'],
];
const USES = [
    [BookOpen, 'Students', 'Turn lecture action items into study tasks', 'Meenits picks out the to-dos from class. Trac turns them into a revision board, so nothing slips before the exam.'],
    [Briefcase, 'Freelancers', 'From client call to task list', 'Record the briefing in Meenits and the deliverables appear in Trac as an assigned list.'],
    [Users, 'Teams', 'Keep every meeting decision', 'Stand-ups, retros and planning sessions become tracked tasks with an owner and a due date.'],
];
const FOOTER = [
    ['Product', [['Features', '#features'], ['How it works', '#how'], ['Pricing', 'https://meenits.app/#pricing']]],
    ['Meenits suite', [['Meenits (Personal)', 'https://app.meenits.app'], ['Meenits for Teams', 'https://org.meenits.app'], ['meenits.app', 'https://meenits.app']]],
    ['Company', [['Privacy Policy', 'https://meenits.app/privacy'], ['Terms of Service', 'https://meenits.app/terms']]],
];

export default function Welcome({ auth }) {
    const signedIn = Boolean(auth?.user);
    const navLink = 'inline-flex h-11 items-center text-[15px] font-medium text-white hover:text-trac-lime';
    const start = signedIn
        ? <Button kind="lime" size="lg" href={route('dashboard')}>Open your dashboard</Button>
        : <Button kind="lime" size="lg" href={route('register')}>Get started free</Button>;

    return (
        <MotionConfig reducedMotion="user">
        <div className="bg-white text-ink">
            <Head title="Track every task, close every loop">
                <meta name="description" content="A clean kanban tracker for your projects. Use it on its own, or connect Meenits and the action items from your meetings become tracked tasks." />
            </Head>

            <header className="trac-brand-gradient flex min-h-screen flex-col text-white [min-height:100dvh]">
                <nav aria-label="Main" className={cx(WRAP, 'flex flex-wrap items-center gap-x-7 gap-y-3 py-5')}>
                    <Link href="/" className="inline-flex items-center gap-2 text-xl font-bold tracking-tight"><TracLogo size={32} />MeenitsTrac</Link>
                    <span className="flex-1" />
                    <a href="#features" className={cx(navLink, 'max-sm:hidden')}>Features</a>
                    <a href="#how" className={cx(navLink, 'max-sm:hidden')}>How it works</a>
                    {signedIn ? <Link href={route('dashboard')} className={navLink}>Dashboard</Link> : (
                        <>
                            <Link href={route('login')} className={navLink}>Log in</Link>
                            <Button kind="glass" href={route('register')} className="!h-11 max-sm:!hidden">Sign up free</Button>
                        </>
                    )}
                </nav>
                <div className={cx(WRAP, 'flex flex-1 flex-wrap items-center gap-14 pb-[72px] pt-8 max-sm:gap-10 max-sm:pb-10 max-sm:pt-4')}>
                    <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-6 max-sm:basis-full">
                        <h1 className="text-[clamp(42px,4.6vw,66px)] font-bold leading-[1.04] tracking-[-.035em]">Track every task. <span className="block text-trac-lime">Close every loop.</span></h1>
                        <p className="max-w-[480px] text-pretty text-lg leading-7 text-white/85">A clean kanban tracker for your projects. Use it on its own, or connect Meenits and the action items from your meetings become tracked tasks.</p>
                        <div className="flex flex-wrap gap-3">{start}{!signedIn && <Button kind="glass" size="lg" href={route('login')}>Sign in</Button>}</div>
                        <ul className="flex flex-col gap-2 text-sm text-white/85">
                            {['No credit card required', 'Free tier available', 'Works with Google Meet, Zoom & Teams'].map((t) => (
                                <li key={t} className="inline-flex items-center gap-1.5"><Check size={16} strokeWidth={2.4} aria-hidden className="text-trac-lime" />{t}</li>
                            ))}
                        </ul>
                    </div>
                    <HeroBoard />
                </div>
            </header>

            <main>
                <section id="features" className="bg-weak">
                    <div className={cx(WRAP, 'flex flex-col gap-10 py-24 max-sm:py-16')}>
                        <Heading title="Everything you need to ship" sub="Boards, reports, timelines and a backlog, with a direct line from your meetings to your tasks." />
                        <div className="flex flex-wrap gap-4">
                            <Feature wide title="Drag and drop boards" body="Move tasks from To do to Done and see the whole workload at a glance."><BoardDemo /></Feature>
                            <Feature dark title="Action items from meetings" body="Connect Meenits and meeting to-dos land on the board, assigned and labelled."><MeetingDemo /></Feature>
                            <Feature title="Daily reports" body="Completion and momentum, generated overnight and ready each morning."><ReportDemo /></Feature>
                            <Feature wide title="Project timelines" body="Every task mapped across time. Drag a bar to see how a plan shifts."><TimelineDemo /></Feature>
                            <Feature half title="Team workspaces" body="Invite colleagues, assign tasks and see who is doing what."><TeamDemo /></Feature>
                            <Feature half title="A backlog for later" body="Park ideas, put them in order, then pull them onto the board when the time is right."><BacklogDemo /></Feature>
                        </div>
                    </div>
                </section>

                <section id="how">
                    <div className={cx(WRAP, 'flex flex-col gap-12 py-24 max-sm:gap-8 max-sm:py-16')}>
                        <Heading title="Three steps to a working board" />
                        <ol className="flex flex-wrap gap-8">
                            {STEPS.map(([title, body], i) => (
                                <Reveal as="li" key={title} delay={i * 0.15} className="relative flex flex-[1_1_280px] flex-col gap-3 pt-6">
                                    <motion.span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 origin-left bg-trac" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 0.9, ease: EASE, delay: 0.2 + i * 0.3 }} />
                                    <span className="text-[15px] font-semibold text-trac-800">Step {i + 1}</span>
                                    <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
                                    <p className="text-pretty text-base text-sub">{body}</p>
                                </Reveal>
                            ))}
                        </ol>
                    </div>
                </section>

                <section>
                    <div className={cx(WRAP, 'flex flex-col gap-10 pb-24 max-sm:pb-16')}>
                        <Heading title="Built for how you actually work" />
                        <div>
                            {USES.map(([Icon, who, title, body]) => (
                                <Reveal key={who} className="flex flex-wrap gap-x-8 gap-y-2 border-t border-line py-7">
                                    <span className="inline-flex flex-[1_1_180px] items-center gap-2.5 self-start text-base font-semibold leading-7 text-trac-800"><Icon size={20} strokeWidth={1.8} aria-hidden />{who}</span>
                                    <h3 className="flex-[2_1_320px] text-balance text-xl font-semibold tracking-tight max-sm:basis-full">{title}</h3>
                                    <p className="flex-[3_1_380px] text-pretty text-base text-sub max-sm:basis-full">{body}</p>
                                </Reveal>
                            ))}
                        </div>
                    </div>
                </section>

                <section>
                    <div className={cx(WRAP, 'pb-24 max-sm:pb-16')}>
                        <Reveal className="trac-brand-gradient flex flex-wrap items-center gap-8 rounded-[20px] p-12 text-white max-sm:p-6">
                            <div className="flex-[1_1_420px] max-sm:basis-full">
                                <h2 className="text-[32px] font-semibold leading-10 tracking-tight max-sm:text-[26px] max-sm:leading-8">Works on its own, or with Meenits</h2>
                                <p className="mt-3 max-w-[560px] text-pretty text-base text-white/85">Start tracking today. If you already use Meenits, connect once and every action item goes to the right board and the right person.</p>
                            </div>
                            <div className="flex flex-wrap gap-3">{start}<Button kind="glass" size="lg" href="https://meenits.app" external>Learn about Meenits</Button></div>
                        </Reveal>
                    </div>
                </section>
            </main>

            <footer className="border-t border-line">
                <div className={cx(WRAP, 'pb-8 pt-14')}>
                    <div className="flex flex-wrap gap-10">
                        <div className="flex-[2_1_280px]">
                            <span className="inline-flex items-center gap-2 text-lg font-bold tracking-tight"><TracLogo size={28} />MeenitsTrac</span>
                            <p className="mt-3 max-w-[280px] text-sm text-sub">A clean kanban tracker for projects and teams. Part of the Meenits suite.</p>
                        </div>
                        {FOOTER.map(([title, links]) => (
                            <div key={title} className="flex-[1_1_150px]">
                                <h3 className="mb-2 text-sm font-semibold">{title}</h3>
                                {links.map(([label, href]) => <a key={label} href={href} className="block py-[7px] text-sm text-sub hover:text-ink max-sm:py-3">{label}</a>)}
                            </div>
                        ))}
                    </div>
                    <p className="mt-10 border-t border-line pt-6 text-sm text-sub">© {new Date().getFullYear()} Meenits. All rights reserved.</p>
                </div>
            </footer>
        </div>
        </MotionConfig>
    );
}
