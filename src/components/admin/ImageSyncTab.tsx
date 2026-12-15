import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface SyncRun {
    id: string;
    trigger: string;
    dry_run: boolean;
    status: 'running' | 'completed' | 'completed_with_errors' | 'failed';
    fonts_processed: number;
    uploaded_count: number;
    reused_count: number;
    failed_count: number;
    skipped_count: number;
    planned_count: number;
    unresolved_count: number;
    error_message: string | null;
    github_run_url: string | null;
    started_at: string;
}

interface SyncItem {
    id: string;
    font_name: string | null;
    font_slug: string | null;
    source_url: string;
    new_url: string | null;
    status: 'uploaded' | 'reused' | 'failed' | 'skipped' | 'planned';
    reason: string | null;
    resolution: 'unresolved' | 'fixed_by_sync' | 'link_changed_or_removed' | 'font_deleted' | null;
}

type Filter = 'problems' | 'unresolved' | 'all';

const RESOLUTION_LABELS = {
    unresolved: 'Not fixed',
    fixed_by_sync: 'Fixed by a later sync',
    link_changed_or_removed: 'Fixed: link changed or removed',
    font_deleted: 'Font deleted',
} as const;

const STATUS_STYLES: Record<string, string> = {
    failed: 'text-warning',
    completed_with_errors: 'text-warning',
    skipped: 'text-muted',
    uploaded: 'text-success',
    completed: 'text-success',
};

const PAGE = 100;

// The generated database types do not include the image sync views yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export default function ImageSyncTab() {
    const [runs, setRuns] = useState<SyncRun[]>([]);
    const [openRunId, setOpenRunId] = useState<string | null>(null);
    const [items, setItems] = useState<SyncItem[]>([]);
    const [filter, setFilter] = useState<Filter>('problems');
    const [limit, setLimit] = useState(PAGE);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchRuns = useCallback(async () => {
        setLoading(true);
        const { data, error } = await db
            .from('image_sync_runs_view')
            .select('*')
            .order('started_at', { ascending: false })
            .limit(50);
        setError(error ? error.message : null);
        setRuns(data || []);
        setLoading(false);
    }, []);

    useEffect(() => {
        fetchRuns();
    }, [fetchRuns]);

    useEffect(() => {
        setItems([]);
        if (!openRunId) return;
        let cancelled = false;
        let query = db
            .from('image_sync_items_view')
            .select('*')
            .eq('run_id', openRunId)
            .order('font_name')
            .order('id')
            .limit(limit);
        if (filter === 'problems') query = query.in('status', ['failed', 'skipped']);
        if (filter === 'unresolved') query = query.eq('resolution', 'unresolved');
        query.then(({ data, error }: { data: SyncItem[] | null; error: { message: string } | null }) => {
            if (cancelled) return;
            setError(error ? error.message : null);
            setItems(data || []);
        });
        return () => {
            cancelled = true;
        };
    }, [openRunId, filter, limit, runs]);

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-foreground">Image Sync runs</h2>
                <button onClick={fetchRuns} className="flex items-center gap-2 text-sm font-bold text-muted hover:text-foreground">
                    <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
                </button>
            </div>

            {error && <p className="text-warning text-sm">Could not load: {error}</p>}
            {!loading && !error && runs.length === 0 && <p className="text-muted text-sm">No runs yet.</p>}

            {runs.map(run => (
                <div key={run.id} className="bg-card-background border border-foreground/10 rounded-2xl p-4">
                    <button
                        className="w-full text-left flex flex-wrap items-center gap-x-4 gap-y-1"
                        onClick={() => {
                            setOpenRunId(openRunId === run.id ? null : run.id);
                            setLimit(PAGE);
                        }}
                        aria-expanded={openRunId === run.id}
                    >
                        <span className="font-bold text-foreground">{new Date(run.started_at).toLocaleString()}</span>
                        <span className={`text-sm font-bold ${STATUS_STYLES[run.status] || 'text-muted'}`}>
                            {run.status.replace(/_/g, ' ')}
                        </span>
                        <span className="text-xs text-muted">{run.trigger}{run.dry_run ? ' · dry run' : ''}</span>
                        <span className="text-xs text-muted">
                            {run.fonts_processed} fonts · {run.dry_run
                                ? `${run.planned_count} planned`
                                : `${run.uploaded_count} uploaded · ${run.reused_count} reused`} · {run.failed_count} failed · {run.skipped_count} skipped
                        </span>
                        <span className={`text-xs font-bold ${run.unresolved_count ? 'text-warning' : 'text-success'}`}>
                            {run.unresolved_count} not fixed
                        </span>
                    </button>

                    {openRunId === run.id && (
                        <div className="mt-4 border-t border-foreground/10 pt-4 space-y-3">
                            {run.error_message && <p className="text-sm text-warning">{run.error_message}</p>}
                            <div className="flex flex-wrap items-center gap-2">
                                {(['problems', 'unresolved', 'all'] as const).map(value => (
                                    <button
                                        key={value}
                                        onClick={() => { setFilter(value); setLimit(PAGE); }}
                                        className={`px-3 py-1 rounded-full text-xs font-bold border border-foreground/15 ${filter === value ? 'bg-accent text-background' : 'text-foreground'}`}
                                    >
                                        {value === 'problems' ? 'Failed & skipped' : value === 'unresolved' ? 'Not fixed' : 'All images'}
                                    </button>
                                ))}
                                {run.github_run_url && (
                                    <a href={run.github_run_url} target="_blank" rel="noreferrer" className="ml-auto flex items-center gap-1 text-xs text-muted hover:text-foreground">
                                        GitHub log <ExternalLink size={12} />
                                    </a>
                                )}
                            </div>

                            {items.length === 0 && <p className="text-sm text-muted">Nothing to show for this filter.</p>}

                            <ul className="divide-y divide-foreground/10">
                                {items.map(item => (
                                    <li key={item.id} className="py-2 text-sm">
                                        <div className="flex flex-wrap items-center gap-x-3">
                                            {item.resolution === 'font_deleted' || !item.font_slug ? (
                                                <span className="font-bold text-foreground">{item.font_name}</span>
                                            ) : (
                                                <Link to={`/fonts/${item.font_slug}`} className="font-bold text-foreground underline">
                                                    {item.font_name}
                                                </Link>
                                            )}
                                            <span className={`text-xs font-bold ${STATUS_STYLES[item.status] || 'text-muted'}`}>{item.status}</span>
                                            {item.resolution && (
                                                <span className={`text-xs ${item.resolution === 'unresolved' ? 'text-warning' : 'text-success'}`}>
                                                    {RESOLUTION_LABELS[item.resolution]}
                                                </span>
                                            )}
                                        </div>
                                        {item.reason && <p className="text-xs text-muted">{item.reason}</p>}
                                        {/^https?:\/\//i.test(item.source_url) ? (
                                            <a href={item.source_url} target="_blank" rel="noreferrer" className="block text-xs text-muted break-all hover:text-foreground">
                                                {item.source_url}
                                            </a>
                                        ) : (
                                            <span className="block text-xs text-muted break-all">{item.source_url}</span>
                                        )}
                                    </li>
                                ))}
                            </ul>

                            {items.length === limit && limit < 1000 && (
                                <button onClick={() => setLimit(limit + PAGE)} className="text-xs font-bold text-accent">
                                    Show more
                                </button>
                            )}
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
