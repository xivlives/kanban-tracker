import { cx } from '@/Components/ui';

/**
 * "Continue with Meenits": starts the sign-in handshake against MeenitsApp, the
 * identity provider. It leaves the app, so it is a plain link. See SSO_PLAN.md (Stage C).
 */
export default function MeenitsSsoButton({ label = 'Continue with Meenits', kind = 'stroke' }) {
    return (
        <a href={route('auth.meenits.redirect')} className={cx('btn btn-touch w-full !gap-2.5', kind === 'primary' ? 'btn-primary' : 'btn-stroke')}>
            {kind === 'stroke' && <span aria-hidden="true" className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-[7px] bg-trac text-xs font-bold text-trac-950">M</span>}
            {label}
        </a>
    );
}
