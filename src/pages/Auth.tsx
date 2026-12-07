import { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { getSafeReturnPath } from '../lib/oauthReturn';
import { Toast } from '@capacitor/toast';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import TurnstileWidget from '../components/shared/TurnstileWidget';
import SEO from '../components/shared/SEO';
import { SmoothInput } from '../components/ui/skiper-ui/SmoothCarpetInput';

type AuthStep =
    | 'login-email'
    | 'login-password'
    | 'forgot-otp'
    | 'forgot-new-password'
    | 'signup-email'
    | 'signup-otp'
    | 'create-password';

interface OtpCircleInputProps {
    value: string;
    onChange: (next: string) => void;
    disabled?: boolean;
}

function OtpCircleInput({ value, onChange, disabled }: OtpCircleInputProps) {
    const [boxCount, setBoxCount] = useState<6 | 8>(6);
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

    useEffect(() => {
        if (value.length > 6) {
            setBoxCount(8);
        }
    }, [value]);

    useEffect(() => {
        inputRefs.current[0]?.focus();
    }, []);

    const digits = Array.from({ length: boxCount }, (_, i) => value[i] || '');

    const setDigitAt = (idx: number, char: string) => {
        const clean = char.replace(/\D/g, '');
        if (!clean) {
            const arr = value.split('');
            arr[idx] = '';
            onChange(arr.join('').slice(0, boxCount));
            return;
        }

        // If user pastes or types multiple digits
        if (clean.length > 1) {
            const targetLen: 6 | 8 = clean.length > 6 ? 8 : boxCount;
            if (targetLen !== boxCount) setBoxCount(targetLen);
            const sliced = clean.slice(0, 8);
            onChange(sliced);
            const focusIdx = Math.min(sliced.length, targetLen) - 1;
            setTimeout(() => inputRefs.current[Math.max(0, focusIdx)]?.focus(), 0);
            return;
        }

        // Expanding 6 -> 8 if user keeps typing past the 6th slot
        if (idx === 5 && boxCount === 6 && value.length >= 6) {
            setBoxCount(8);
            const nextVal = (value.slice(0, 6) + clean).slice(0, 8);
            onChange(nextVal);
            setTimeout(() => inputRefs.current[6]?.focus(), 0);
            return;
        }

        const arr = Array.from({ length: boxCount }, (_, i) => value[i] || '');
        arr[idx] = clean;
        const next = arr.join('');
        onChange(next);

        if (idx < boxCount - 1) {
            inputRefs.current[idx + 1]?.focus();
        }
    };

    const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace') {
            if (digits[idx]) {
                e.preventDefault();
                const arr = value.split('');
                arr.splice(idx, 1);
                onChange(arr.join(''));
                return;
            }
            if (idx > 0) {
                e.preventDefault();
                const arr = value.split('');
                arr.splice(idx - 1, 1);
                onChange(arr.join(''));
                inputRefs.current[idx - 1]?.focus();
            }
        } else if (e.key === 'ArrowLeft' && idx > 0) {
            e.preventDefault();
            inputRefs.current[idx - 1]?.focus();
        } else if (e.key === 'ArrowRight' && idx < boxCount - 1) {
            e.preventDefault();
            inputRefs.current[idx + 1]?.focus();
        }
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        const pasted = e.clipboardData.getData('text').replace(/\D/g, '');
        if (!pasted) return;
        e.preventDefault();
        const nextLen: 6 | 8 = pasted.length > 6 ? 8 : boxCount;
        if (nextLen !== boxCount) setBoxCount(nextLen);
        const sliced = pasted.slice(0, 8);
        onChange(sliced);
        const focusIdx = Math.min(sliced.length - 1, nextLen - 1);
        setTimeout(() => inputRefs.current[Math.max(0, focusIdx)]?.focus(), 0);
    };

    return (
        <div
            className={`grid gap-2 sm:gap-2.5 w-full ${
                boxCount === 8 ? 'grid-cols-8' : 'grid-cols-6'
            }`}
        >
            {digits.map((digit, idx) => (
                <input
                    key={idx}
                    ref={(el) => {
                        inputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                    maxLength={8}
                    disabled={disabled}
                    value={digit}
                    placeholder="0"
                    aria-label={`OTP digit ${idx + 1}`}
                    onChange={(e) => setDigitAt(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    onPaste={handlePaste}
                    className={`aspect-square w-full rounded-full bg-foreground/15 text-center font-medium text-foreground placeholder:text-muted/50 outline-none focus:ring-1 focus:ring-foreground/40 transition-all ${
                        boxCount === 8 ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
                    }`}
                />
            ))}
        </div>
    );
}

export default function Auth() {
    const { user, loading: authLoading, needsOnboarding } = useAuth();
    const [step, setStep] = useState<AuthStep>('login-email');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [otp, setOtp] = useState('');
    const [loading, setLoading] = useState(false);
    const [resendCooldown, setResendCooldown] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [honeypot, setHoneypot] = useState('');
    const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

    // Prevents the post-login redirect effect from interrupting mid-flow steps
    // (such as setting a password right after email OTP signup, forgot-password OTP,
    // or brand-new Google/GitHub OAuth account creation).
    const holdOnAuthRef = useRef(false);

    const navigate = useNavigate();
    const location = useLocation();
    const returnPath = getSafeReturnPath(new URLSearchParams(location.search).get('returnTo'));

    // Handle Supabase PASSWORD_RECOVERY auth event if triggered via email link
    useEffect(() => {
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((event) => {
            if (event === 'PASSWORD_RECOVERY') {
                holdOnAuthRef.current = true;
                setError(null);
                setPassword('');
                setStep('forgot-new-password');
            }
        });
        return () => subscription.unsubscribe();
    }, []);

    // Post-auth routing & new OAuth account password-setup gate
    useEffect(() => {
        if (authLoading || !user || holdOnAuthRef.current) return;

        if (!needsOnboarding) {
            navigate(returnPath ?? '/@me', { replace: true });
            return;
        }

        const hasEmailIdentity =
            user.identities?.some((id) => id.provider === 'email') ?? false;
        const hasConfiguredPassword =
            Boolean(user.user_metadata?.password_configured) || hasEmailIdentity;

        if (!hasConfiguredPassword) {
            holdOnAuthRef.current = true;
            setError(null);
            setPassword('');
            setStep('create-password');
            return;
        }

        const onboardingDest = returnPath
            ? `/onboarding?returnTo=${encodeURIComponent(returnPath)}`
            : '/onboarding';
        navigate(onboardingDest, { replace: true });
    }, [user, authLoading, needsOnboarding, navigate, returnPath]);

    const validateSecurityChecks = useCallback(() => {
        if (honeypot) {
            console.warn('Bot submission trapped via honeypot.');
            return false;
        }
        if (import.meta.env.VITE_TURNSTILE_SITE_KEY && !turnstileToken) {
            setError('Please complete the bot verification.');
            return false;
        }
        return true;
    }, [honeypot, turnstileToken]);

    useEffect(() => {
        if (resendCooldown <= 0) return;
        const timer = setTimeout(() => {
            setResendCooldown((prev) => Math.max(0, prev - 1));
        }, 1000);
        return () => clearTimeout(timer);
    }, [resendCooldown]);

    const formatAuthError = (err: unknown, fallback: string): string => {
        const msg = err instanceof Error ? err.message : fallback;
        const lower = msg.toLowerCase();
        if (
            lower.includes('rate limit') ||
            lower.includes('too many requests') ||
            lower.includes('over_email_send_rate_limit')
        ) {
            return 'Email rate limit reached. Supabase limits its default mailer to 2 emails/hour (60s cooldown between sends). Please wait before requesting another code, or configure Custom SMTP in Supabase Authentication settings.';
        }
        return msg;
    };

    const resetError = () => setError(null);

    // Login Step 1 -> Email -> Password
    const handleLoginEmailSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        resetError();
        const cleanEmail = email.trim();
        if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            setError('Please enter a valid email address.');
            return;
        }
        setPassword('');
        setStep('login-password');
    };

    // Login Step 2 -> Password sign in
    const handleLoginPasswordSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validateSecurityChecks()) return;

        setLoading(true);
        resetError();
        try {
            const { error: signInError } = await supabase.auth.signInWithPassword({
                email: email.trim(),
                password,
            });
            if (signInError) throw signInError;

            holdOnAuthRef.current = false;
            navigate(returnPath ?? '/@me', { replace: true });
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Invalid email or password.');
        } finally {
            setLoading(false);
        }
    };

    // Login Step 3 -> Forgot password -> Send recovery OTP
    const handleStartForgotPassword = async () => {
        if (!email.trim()) {
            setError('Please enter your email address first.');
            setStep('login-email');
            return;
        }

        setLoading(true);
        resetError();
        holdOnAuthRef.current = true;
        try {
            const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
                email.trim()
            );
            if (resetErr) throw resetErr;
            setOtp('');
            setResendCooldown(60);
            setStep('forgot-otp');
            await Toast.show({
                text: 'Recovery code sent! Check your email.',
                duration: 'short',
            });
        } catch (err) {
            holdOnAuthRef.current = false;
            setError(formatAuthError(err, 'Failed to send recovery code.'));
        } finally {
            setLoading(false);
        }
    };

    // Login Step 4 -> Verify recovery OTP -> New password screen
    const handleVerifyForgotOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        if (otp.trim().length < 6) {
            setError('Please enter the verification code sent to your email.');
            return;
        }

        setLoading(true);
        resetError();
        holdOnAuthRef.current = true;
        try {
            const { error: verifyErr } = await supabase.auth.verifyOtp({
                email: email.trim(),
                token: otp.trim(),
                type: 'recovery',
            });
            if (verifyErr) throw verifyErr;

            setPassword('');
            setStep('forgot-new-password');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Invalid or expired OTP.');
        } finally {
            setLoading(false);
        }
    };

    // Login Step 5 -> Save new password -> Success login
    const handleSaveNewPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (password.length < 6) {
            setError('Password must be at least 6 characters.');
            return;
        }

        setLoading(true);
        resetError();
        try {
            const { error: updateErr } = await supabase.auth.updateUser({
                password,
                data: { password_configured: true },
            });
            if (updateErr) throw updateErr;

            holdOnAuthRef.current = false;
            if (needsOnboarding) {
                const onboardingDest = returnPath
                    ? `/onboarding?returnTo=${encodeURIComponent(returnPath)}`
                    : '/onboarding';
                navigate(onboardingDest, {
                    replace: true,
                    state: { passwordJustConfigured: true },
                });
            } else {
                navigate(returnPath ?? '/@me', { replace: true });
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to update password.');
        } finally {
            setLoading(false);
        }
    };

    // Signup Step 1 -> Email -> Send OTP
    const handleSignupEmailSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validateSecurityChecks()) return;

        const cleanEmail = email.trim();
        if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            setError('Please enter a valid email address.');
            return;
        }

        setLoading(true);
        resetError();
        holdOnAuthRef.current = true;
        try {
            const { error: otpErr } = await supabase.auth.signInWithOtp({
                email: cleanEmail,
                options: { shouldCreateUser: true },
            });
            if (otpErr) throw otpErr;

            setOtp('');
            setResendCooldown(60);
            setStep('signup-otp');
        } catch (err) {
            holdOnAuthRef.current = false;
            setError(formatAuthError(err, 'Failed to send verification code.'));
        } finally {
            setLoading(false);
        }
    };

    // Signup Step 2 -> Verify Email OTP -> Create password screen
    const handleVerifySignupOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        if (otp.trim().length < 6) {
            setError('Please enter the verification code sent to your email.');
            return;
        }

        setLoading(true);
        resetError();
        holdOnAuthRef.current = true;
        try {
            const { error: verifyErr } = await supabase.auth.verifyOtp({
                email: email.trim(),
                token: otp.trim(),
                type: 'email',
            });
            if (verifyErr) throw verifyErr;

            setPassword('');
            setStep('create-password');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Invalid or expired OTP.');
        } finally {
            setLoading(false);
        }
    };

    // Signup / New OAuth Step 3 -> Create Password -> Open Onboarding
    const handleCreatePasswordSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (password.length < 6) {
            setError('Password must be at least 6 characters.');
            return;
        }

        setLoading(true);
        resetError();
        try {
            const { error: updateErr } = await supabase.auth.updateUser({
                password,
                data: { password_configured: true },
            });
            if (updateErr) throw updateErr;

            holdOnAuthRef.current = false;
            const onboardingDest = returnPath
                ? `/onboarding?returnTo=${encodeURIComponent(returnPath)}`
                : '/onboarding';
            navigate(onboardingDest, {
                replace: true,
                state: { passwordJustConfigured: true },
            });
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to save password.');
        } finally {
            setLoading(false);
        }
    };

    const handleResendCode = async (mode: 'signup' | 'recovery') => {
        if (!email.trim() || resendCooldown > 0) return;
        setLoading(true);
        resetError();
        try {
            if (mode === 'recovery') {
                const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
                    email.trim()
                );
                if (resetErr) throw resetErr;
            } else {
                const { error: otpErr } = await supabase.auth.signInWithOtp({
                    email: email.trim(),
                    options: { shouldCreateUser: true },
                });
                if (otpErr) throw otpErr;
            }
            setResendCooldown(60);
            await Toast.show({
                text: 'Code resent! Check your email.',
                duration: 'short',
            });
        } catch (err) {
            setError(formatAuthError(err, 'Failed to resend code.'));
        } finally {
            setLoading(false);
        }
    };

    const handleSocialLogin = useCallback(
        async (provider: 'google' | 'github') => {
            resetError();
            try {
                const isNative = Capacitor.isNativePlatform();
                const authCallbackUrl = returnPath
                    ? `${window.location.origin}/auth?returnTo=${encodeURIComponent(returnPath)}`
                    : `${window.location.origin}/auth`;
                const redirectTo = isNative ? 'nobadfonts://auth' : authCallbackUrl;

                const { data, error: oauthErr } = await supabase.auth.signInWithOAuth({
                    provider,
                    options: {
                        redirectTo,
                        skipBrowserRedirect: isNative,
                    },
                });
                if (oauthErr) throw oauthErr;
                if (isNative && data?.url) {
                    await Browser.open({ url: data.url, windowName: '_self' });
                }
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Social login failed.');
            }
        },
        [returnPath]
    );

    const switchAuthMode = (target: 'login-email' | 'signup-email') => {
        holdOnAuthRef.current = false;
        resetError();
        setPassword('');
        setOtp('');
        setStep(target);
    };

    const renderOAuthBlock = () => (
        <>
            <div className="flex items-center gap-3 my-5">
                <div className="flex-1 h-px bg-foreground/20" />
                <span className="text-xs text-foreground/75 whitespace-nowrap">
                    More way to login
                </span>
                <div className="flex-1 h-px bg-foreground/20" />
            </div>

            <div className="grid grid-cols-2 gap-3">
                <button
                    type="button"
                    onClick={() => handleSocialLogin('google')}
                    disabled={loading}
                    className="w-full rounded-full bg-foreground text-background py-3 text-sm font-semibold hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
                >
                    Google
                </button>
                <button
                    type="button"
                    onClick={() => handleSocialLogin('github')}
                    disabled={loading}
                    className="w-full rounded-full bg-foreground text-background py-3 text-sm font-semibold hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
                >
                    Github
                </button>
            </div>
        </>
    );

    return (
        <div className="fixed inset-0 min-h-screen w-screen flex items-center justify-center bg-background text-foreground px-6 z-100 font-inter overflow-y-auto">
            <SEO title="Sign In / Register | NoBadFonts" noindex url="/auth" />

            <div className="w-full max-w-xs sm:max-w-sm py-10">
                {error && (
                    <div className="mb-5 rounded-2xl bg-warning/10 border border-warning/25 px-4 py-3 text-xs sm:text-sm text-warning">
                        {error}
                    </div>
                )}

                {/* 1. LOGIN — EMAIL */}
                {step === 'login-email' && (
                    <div>
                        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
                            Login
                        </h1>
                        <p className="text-xs sm:text-sm text-foreground/80 mt-1 mb-6">
                            Enter the email you want to login.
                        </p>

                        <form onSubmit={handleLoginEmailSubmit} className="space-y-3.5">
                            <SmoothInput
                                type="email"
                                required
                                autoFocus
                                autoComplete="email"
                                placeholder="you@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full rounded-full bg-foreground/15 px-5 py-3.5 text-sm text-foreground placeholder:text-muted/60 outline-none focus:ring-1 focus:ring-foreground/30 transition-all"
                            />
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full rounded-full bg-foreground text-background py-3.5 text-sm font-semibold hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
                            >
                                Login
                            </button>
                        </form>

                        {renderOAuthBlock()}

                        <p className="mt-5 text-center text-xs text-muted">
                            Don&apos;t have an account?{' '}
                            <button
                                type="button"
                                onClick={() => switchAuthMode('signup-email')}
                                className="text-foreground font-medium hover:underline cursor-pointer"
                            >
                                Sign up
                            </button>
                        </p>
                    </div>
                )}

                {/* 2. LOGIN — PASSWORD */}
                {step === 'login-password' && (
                    <div>
                        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
                            Password
                        </h1>
                        <p className="text-xs sm:text-sm text-foreground/80 mt-1 mb-6">
                            Enter the password of your account.
                        </p>

                        <form onSubmit={handleLoginPasswordSubmit} className="space-y-3.5">
                            <SmoothInput
                                type="password"
                                required
                                autoFocus
                                autoComplete="current-password"
                                placeholder="password123"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full rounded-full bg-foreground/15 px-5 py-3.5 text-sm text-foreground placeholder:text-muted/60 outline-none focus:ring-1 focus:ring-foreground/30 transition-all"
                            />
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full rounded-full bg-foreground text-background py-3.5 text-sm font-semibold hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
                            >
                                {loading ? 'Logging in...' : 'Login'}
                            </button>
                        </form>

                        <div className="mt-4 flex items-center justify-between text-xs">
                            <button
                                type="button"
                                onClick={handleStartForgotPassword}
                                disabled={loading}
                                className="text-foreground/85 hover:text-foreground hover:underline cursor-pointer disabled:opacity-50"
                            >
                                Forgot password?
                            </button>
                            <button
                                type="button"
                                onClick={() => switchAuthMode('login-email')}
                                className="text-muted hover:text-foreground cursor-pointer"
                            >
                                Change email
                            </button>
                        </div>
                    </div>
                )}

                {/* 3. FORGOT PASSWORD — OTP */}
                {step === 'forgot-otp' && (
                    <div>
                        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
                            OTP
                        </h1>
                        <p className="text-xs sm:text-sm text-foreground/80 mt-1 mb-6">
                            Enter the 6 digit otp sent to your email address.
                        </p>

                        <form onSubmit={handleVerifyForgotOtp} className="space-y-4">
                            <OtpCircleInput
                                value={otp}
                                onChange={setOtp}
                                disabled={loading}
                            />
                            <button
                                type="submit"
                                disabled={loading || otp.length < 6}
                                className="w-full rounded-full bg-foreground text-background py-3.5 text-sm font-semibold hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
                            >
                                {loading ? 'Verifying...' : 'Login'}
                            </button>
                        </form>

                        <div className="mt-4 flex items-center justify-between text-xs">
                            <button
                                type="button"
                                onClick={() => handleResendCode('recovery')}
                                disabled={loading || resendCooldown > 0}
                                className="text-foreground/85 hover:text-foreground hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    holdOnAuthRef.current = false;
                                    resetError();
                                    setStep('login-password');
                                }}
                                className="text-muted hover:text-foreground cursor-pointer"
                            >
                                Back
                            </button>
                        </div>
                    </div>
                )}

                {/* 4. FORGOT PASSWORD — NEW PASSWORD */}
                {step === 'forgot-new-password' && (
                    <div>
                        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
                            Password
                        </h1>
                        <p className="text-xs sm:text-sm text-foreground/80 mt-1 mb-6">
                            Create a new password for your account.
                        </p>

                        <form onSubmit={handleSaveNewPassword} className="space-y-3.5">
                            <SmoothInput
                                type="password"
                                required
                                minLength={6}
                                autoFocus
                                autoComplete="new-password"
                                placeholder="password123"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full rounded-full bg-foreground/15 px-5 py-3.5 text-sm text-foreground placeholder:text-muted/60 outline-none focus:ring-1 focus:ring-foreground/30 transition-all"
                            />
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full rounded-full bg-foreground text-background py-3.5 text-sm font-semibold hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
                            >
                                {loading ? 'Saving...' : 'Save new password'}
                            </button>
                        </form>
                    </div>
                )}

                {/* 5. SIGN UP — EMAIL */}
                {step === 'signup-email' && (
                    <div>
                        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
                            Sign up
                        </h1>
                        <p className="text-xs sm:text-sm text-foreground/80 mt-1 mb-6">
                            Enter the email you want to create account with.
                        </p>

                        <form onSubmit={handleSignupEmailSubmit} className="space-y-3.5">
                            <SmoothInput
                                type="email"
                                required
                                autoFocus
                                autoComplete="email"
                                placeholder="you@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full rounded-full bg-foreground/15 px-5 py-3.5 text-sm text-foreground placeholder:text-muted/60 outline-none focus:ring-1 focus:ring-foreground/30 transition-all"
                            />
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full rounded-full bg-foreground text-background py-3.5 text-sm font-semibold hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
                            >
                                {loading ? 'Sending OTP...' : 'Sign up'}
                            </button>
                        </form>

                        {renderOAuthBlock()}

                        <p className="mt-5 text-center text-xs text-muted">
                            Already have an account?{' '}
                            <button
                                type="button"
                                onClick={() => switchAuthMode('login-email')}
                                className="text-foreground font-medium hover:underline cursor-pointer"
                            >
                                Login
                            </button>
                        </p>
                    </div>
                )}

                {/* 6. SIGN UP — OTP */}
                {step === 'signup-otp' && (
                    <div>
                        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
                            OTP
                        </h1>
                        <p className="text-xs sm:text-sm text-foreground/80 mt-1 mb-6">
                            Enter the 6 digit otp sent to your email address.
                        </p>

                        <form onSubmit={handleVerifySignupOtp} className="space-y-4">
                            <OtpCircleInput
                                value={otp}
                                onChange={setOtp}
                                disabled={loading}
                            />
                            <button
                                type="submit"
                                disabled={loading || otp.length < 6}
                                className="w-full rounded-full bg-foreground text-background py-3.5 text-sm font-semibold hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
                            >
                                {loading ? 'Verifying...' : 'Next step'}
                            </button>
                        </form>

                        <div className="mt-4 flex items-center justify-between text-xs">
                            <button
                                type="button"
                                onClick={() => handleResendCode('signup')}
                                disabled={loading || resendCooldown > 0}
                                className="text-foreground/85 hover:text-foreground hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
                            </button>
                            <button
                                type="button"
                                onClick={() => switchAuthMode('signup-email')}
                                className="text-muted hover:text-foreground cursor-pointer"
                            >
                                Change email
                            </button>
                        </div>
                    </div>
                )}

                {/* 7. CREATE PASSWORD (SIGN UP STEP 3 & NEW GOOGLE/GITHUB ACCOUNT) */}
                {step === 'create-password' && (
                    <div>
                        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
                            Password
                        </h1>
                        <p className="text-xs sm:text-sm text-foreground/80 mt-1 mb-6">
                            Setup a password of this account.
                        </p>

                        <form onSubmit={handleCreatePasswordSubmit} className="space-y-3.5">
                            <SmoothInput
                                type="password"
                                required
                                minLength={6}
                                autoFocus
                                autoComplete="new-password"
                                placeholder="password123"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full rounded-full bg-foreground/15 px-5 py-3.5 text-sm text-foreground placeholder:text-muted/60 outline-none focus:ring-1 focus:ring-foreground/30 transition-all"
                            />
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full rounded-full bg-foreground text-background py-3.5 text-sm font-semibold hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
                            >
                                {loading ? 'Saving...' : 'Save Password'}
                            </button>
                        </form>
                    </div>
                )}

                {/* Anti-spam Honeypot field */}
                <div
                    className="opacity-0 absolute -left-2499.75 -top-2499.75 pointer-events-none"
                    aria-hidden="true"
                    tabIndex={-1}
                >
                    <input
                        type="text"
                        name="website_url"
                        autoComplete="off"
                        tabIndex={-1}
                        value={honeypot}
                        onChange={(e) => setHoneypot(e.target.value)}
                    />
                </div>

                {/* Cloudflare Turnstile Bot Protection */}
                {import.meta.env.VITE_TURNSTILE_SITE_KEY && (
                    <div className="mt-5 flex justify-center">
                        <TurnstileWidget onVerify={setTurnstileToken} />
                    </div>
                )}
            </div>
        </div>
    );
}
