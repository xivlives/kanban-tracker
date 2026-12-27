import MeenitsSsoButton from '@/Components/MeenitsSsoButton';
import { Button, Field } from '@/Components/ui';
import GuestLayout from '@/Layouts/GuestLayout';
import { Head, Link, useForm } from '@inertiajs/react';

/** Sign in with a Meenits email and password, or through Meenits itself. */
export default function Login({ status, forgotUrl }) {
    const { data, setData, post, processing, errors, reset } = useForm({ email: '', password: '', remember: false });
    const submit = (e) => {
        e.preventDefault();
        post(route('auth.meenits.password'), { onFinish: () => reset('password') });
    };

    return (
        <GuestLayout title="Welcome back" text="Sign in with your Meenits account.">
            <Head title="Log in" />
            {status && <p role="status" className="mb-4 text-sm font-medium text-[oklch(41%_0.1_150)]">{status}</p>}
            <form onSubmit={submit} className="flex flex-col gap-[18px]">
                <Field label="Email" type="email" name="email" placeholder="you@example.com" autoComplete="username" autoFocus required value={data.email} onChange={(e) => setData('email', e.target.value)} error={errors.email} inputClassName="field-touch" />
                <Field label="Password" type="password" name="password" placeholder="Your Meenits password" autoComplete="current-password" required value={data.password} onChange={(e) => setData('password', e.target.value)} error={errors.password} inputClassName="field-touch" />
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <label className="inline-flex min-h-8 items-center gap-2 max-sm:min-h-11">
                        <input type="checkbox" name="remember" checked={data.remember} onChange={(e) => setData('remember', e.target.checked)} className="h-[18px] w-[18px] rounded border-line text-trac-800 focus:ring-trac" />Remember me
                    </label>
                    <a href={forgotUrl} className="py-1.5 font-medium text-trac-800 hover:text-trac-950">Forgot your password?</a>
                </div>
                <Button type="submit" size="touch" disabled={processing} className="w-full">{processing ? 'Logging in…' : 'Log in'}</Button>
            </form>
            <div className="my-[18px] flex items-center gap-3 text-[13px] text-sub"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
            <MeenitsSsoButton />
            <p className="mt-[22px] text-center text-sm text-sub">New here? <Link href={route('register')} className="font-semibold text-trac-800 hover:text-trac-950">Create an account</Link></p>
        </GuestLayout>
    );
}
