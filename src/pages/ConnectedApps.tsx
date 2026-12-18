import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, TriangleAlert } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import ConnectedAppCard, { type ConnectedApp } from '../components/connected-apps/ConnectedAppCard';
import SEO from '../components/shared/SEO';
import { Skeleton, SkeletonReveal } from '../components/ui/Skeleton';
import { getSafeReturnPath } from '../lib/oauthReturn';

const returnTo = '/settings/connected-apps';

export default function ConnectedApps() {
    const { user, loading } = useAuth();
    const [apps, setApps] = useState<Array<ConnectedApp> | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setError(null);

        const { data, error: listError } = await supabase.auth.oauth.listGrants();

        if (listError) {
            setError('Connected apps could not be loaded. Try again in a moment.');
            setApps([]);
            return;
        }

        setApps((data ?? []) as Array<ConnectedApp>);
    }, []);

    useEffect(() => {
        if (user) {
            load();
        }
    }, [load, user]);

    const revoke = useCallback(async (clientId: string) => {
        const { error: revokeError } = await supabase.auth.oauth.revokeGrant({ clientId });

        if (revokeError) {
            setError('That connection could not be disconnected. Try again.');
            return;
        }

        setApps(previous => (previous ?? []).filter(app => app.client.id !== clientId));
    }, []);

    if (!loading && !user) {
        const safeReturn = getSafeReturnPath(returnTo) ?? returnTo;
        return <Navigate to={`/auth?returnTo=${encodeURIComponent(safeReturn)}`} replace />;
    }

    const appsLoading = loading || apps === null;

    return (
        <div className="pt-24 min-h-screen mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
            <SEO title="Connected Apps | NoBadFonts" noindex url={returnTo} />

            <Link
                to="/@me"
                className="mb-8 inline-flex items-center gap-2 font-space-mono text-xs uppercase tracking-[0.2em] text-muted hover:text-foreground"
            >
                <ArrowLeft size={14} />
                Back to profile
            </Link>

            <h1 className="font-inter text-4xl font-semibold tracking-tight">Connected apps</h1>
            <p className="mt-2 max-w-xl font-space-mono text-sm leading-relaxed text-muted">
                Apps you have authorized with your NoBadFonts account. Disconnecting one stops it
                from renewing access. A token it already has can keep working until it expires, up
                to one hour.
            </p>

            {error && (
                <div className="mt-6 flex items-start gap-3 rounded-2xl border border-warning/20 bg-warning/10 p-4 text-sm text-warning">
                    <TriangleAlert className="mt-0.5 shrink-0" size={18} />
                    <span>{error}</span>
                </div>
            )}

            <SkeletonReveal
                loading={appsLoading}
                skeleton={
                    <div className="mt-10 flex flex-col gap-4">
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="flex items-center justify-between gap-4 rounded-3xl border border-border bg-card-background p-5">
                                <div className="flex items-center gap-4 flex-1">
                                    <Skeleton rounded="2xl" className="h-12 w-12 shrink-0" />
                                    <div className="space-y-2 flex-1">
                                        <Skeleton rounded="full" className="h-5 w-48" />
                                        <Skeleton rounded="full" className="h-3.5 w-32" />
                                    </div>
                                </div>
                                <Skeleton rounded="full" className="h-9 w-24 shrink-0" />
                            </div>
                        ))}
                    </div>
                }
            >
                {apps && apps.length === 0 ? (
                    <div className="mt-10 rounded-4xl border border-dashed border-border p-10 text-center">
                        <p className="text-lg font-medium">No connected applications</p>
                        <p className="mt-2 font-space-mono text-sm text-muted">
                            When you sign in to the NoBadFonts extension, it will appear here.
                        </p>
                    </div>
                ) : (
                    <ul className="mt-10 flex flex-col gap-4">
                        {(apps ?? []).map(app => (
                            <ConnectedAppCard key={app.client.id} app={app} onRevoke={revoke} />
                        ))}
                    </ul>
                )}
            </SkeletonReveal>
        </div>
    );
}
