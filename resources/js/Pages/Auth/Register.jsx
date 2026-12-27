import MeenitsSsoButton from '@/Components/MeenitsSsoButton';
import GuestLayout from '@/Layouts/GuestLayout';
import { Head, Link } from '@inertiajs/react';

/**
 * Accounts live in Meenits, so there is no separate Trac password. A personal workspace
 * is made on first sign-in (see Auth\MeenitsSsoController and SSO_PLAN.md).
 */
export default function Register() {
    return (
        <GuestLayout title="Create your account" text="One account works across all of Meenits. Your MeenitsTrac workspace is ready as soon as you sign up.">
            <Head title="Sign up" />
            <MeenitsSsoButton label="Sign up with Meenits" kind="primary" />
            <p className="mt-[18px] text-center text-sm text-sub">Already have an account? <Link href={route('login')} className="font-semibold text-trac-800 hover:text-trac-950">Log in</Link></p>
        </GuestLayout>
    );
}
