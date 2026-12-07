import { useState, useCallback, useRef, useEffect } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Upload, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { getSafeReturnPath } from '../lib/oauthReturn';
import SEO from '../components/shared/SEO';
import { SmoothInput } from '../components/ui/skiper-ui/SmoothCarpetInput';

const DEFAULT_AVATARS = [
  'https://api.dicebear.com/8.x/thumbs/svg?seed=nbf1&backgroundColor=0ea5e9',
  'https://api.dicebear.com/8.x/thumbs/svg?seed=nbf2&backgroundColor=8b5cf6',
  'https://api.dicebear.com/8.x/thumbs/svg?seed=nbf3&backgroundColor=f59e0b',
  'https://api.dicebear.com/8.x/thumbs/svg?seed=nbf4&backgroundColor=10b981',
  'https://api.dicebear.com/8.x/thumbs/svg?seed=nbf5&backgroundColor=ef4444',
  'https://api.dicebear.com/8.x/thumbs/svg?seed=nbf6&backgroundColor=ec4899',
  'https://api.dicebear.com/8.x/thumbs/svg?seed=nbf7&backgroundColor=f97316',
  'https://api.dicebear.com/8.x/thumbs/svg?seed=nbf8&backgroundColor=06b6d4',
];

function slugifyUsername(val: string) {
  return val.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 30);
}

export default function Onboarding() {
  const { user, profile, loading: authLoading, needsOnboarding, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const returnTo = getSafeReturnPath(searchParams.get('returnTo')) || '/';

  const [step, setStep] = useState<1 | 2>(1);

  // Step 1 fields
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  >('idle');
  const [step1Loading, setStep1Loading] = useState(false);
  const [step1Error, setStep1Error] = useState<string | null>(null);
  const usernameTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Step 2 fields
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [selectedDefault, setSelectedDefault] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [step2Loading, setStep2Loading] = useState(false);
  const [step2Error, setStep2Error] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Pre-fill display name if available from OAuth metadata
  useEffect(() => {
    if (!name && profile?.full_name && profile.full_name !== profile.email) {
      setName(profile.full_name);
    }
  }, [name, profile?.full_name, profile?.email]);

  useEffect(() => {
    return () => {
      if (usernameTimer.current) clearTimeout(usernameTimer.current);
    };
  }, []);

  // Username availability check (debounced)
  const checkUsername = useCallback(
    async (value: string) => {
      const clean = slugifyUsername(value);
      if (clean !== value) setUsername(clean);
      if (clean.length < 3) {
        setUsernameStatus('invalid');
        return;
      }
      setUsernameStatus('checking');
      const { data } = await supabase
        .from('profiles')
        .select('id')
        .eq('username', clean)
        .maybeSingle();

      if (data && data.id !== user?.id) {
        setUsernameStatus('taken');
      } else {
        setUsernameStatus('available');
      }
    },
    [user?.id]
  );

  const handleUsernameChange = useCallback(
    (val: string) => {
      const clean = slugifyUsername(val);
      setUsername(clean);
      setUsernameStatus('idle');
      if (usernameTimer.current) clearTimeout(usernameTimer.current);
      if (clean.length >= 3) {
        usernameTimer.current = setTimeout(() => checkUsername(clean), 450);
      } else if (clean.length > 0) {
        setUsernameStatus('invalid');
      }
    },
    [checkUsername]
  );

  const handleStep1 = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!user) return;
      if (!name.trim() || !username.trim()) {
        setStep1Error('Display name and username are required.');
        return;
      }
      if (usernameStatus === 'taken') {
        setStep1Error('That username is already taken.');
        return;
      }
      if (usernameStatus === 'invalid' || username.length < 3) {
        setStep1Error(
          'Username must be at least 3 characters (letters, numbers, underscores only).'
        );
        return;
      }

      setStep1Loading(true);
      setStep1Error(null);
      try {
        const { error } = await supabase
          .from('profiles')
          .update({ full_name: name.trim(), username: username.trim() })
          .eq('id', user.id);
        if (error) throw error;
        setStep(2);
      } catch (err) {
        setStep1Error(
          err instanceof Error ? err.message : 'Failed to save profile details.'
        );
      } finally {
        setStep1Loading(false);
      }
    },
    [user, name, username, usernameStatus]
  );

  const handleFileUpload = useCallback(
    async (file: File) => {
      if (!user) return;
      setUploading(true);
      setStep2Error(null);
      try {
        const ext = file.name.split('.').pop();
        const path = `${user.id}/avatar-${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(path, file, { upsert: true });
        if (uploadError) throw uploadError;
        const {
          data: { publicUrl },
        } = supabase.storage.from('avatars').getPublicUrl(path);
        setAvatarUrl(publicUrl);
        setSelectedDefault(null);
      } catch (err) {
        setStep2Error(err instanceof Error ? err.message : 'Avatar upload failed.');
      } finally {
        setUploading(false);
      }
    },
    [user]
  );

  const handleStep2 = useCallback(async () => {
    if (!user) return;
    setStep2Loading(true);
    setStep2Error(null);
    try {
      const finalAvatar = avatarUrl || selectedDefault;
      const { error } = await supabase
        .from('profiles')
        .update({
          avatar_url: finalAvatar,
          onboarding_completed: true,
        })
        .eq('id', user.id);
      if (error) throw error;
      await refreshProfile();
      navigate(returnTo, { replace: true });
    } catch (err) {
      setStep2Error(err instanceof Error ? err.message : 'Failed to complete setup.');
    } finally {
      setStep2Loading(false);
    }
  }, [user, avatarUrl, selectedDefault, refreshProfile, navigate, returnTo]);

  const handleSkipAvatar = useCallback(async () => {
    if (!user) return;
    setStep2Loading(true);
    setStep2Error(null);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ onboarding_completed: true })
        .eq('id', user.id);
      if (error) throw error;
      await refreshProfile();
      navigate(returnTo, { replace: true });
    } catch (err) {
      setStep2Error(err instanceof Error ? err.message : 'Failed to finish setup.');
    } finally {
      setStep2Loading(false);
    }
  }, [user, refreshProfile, navigate, returnTo]);

  if (!authLoading && !user) {
    return <Navigate to="/auth" replace />;
  }

  if (!authLoading && user && !needsOnboarding) {
    return <Navigate to={returnTo} replace />;
  }

  if (!authLoading && user && needsOnboarding) {
    const fromPasswordSetup = Boolean(
      (location.state as { passwordJustConfigured?: boolean } | null)?.passwordJustConfigured
    );
    const hasEmailIdentity =
      user.identities?.some((id) => id.provider === 'email') ?? false;
    const hasConfiguredPassword =
      fromPasswordSetup ||
      Boolean(user.user_metadata?.password_configured) ||
      hasEmailIdentity;

    if (!hasConfiguredPassword) {
      const authPath =
        returnTo && returnTo !== '/'
          ? `/auth?returnTo=${encodeURIComponent(returnTo)}`
          : '/auth';
      return <Navigate to={authPath} replace />;
    }
  }

  const currentAvatar = avatarUrl || selectedDefault;

  return (
    <div className="fixed inset-0 min-h-screen w-screen flex items-center justify-center bg-background text-foreground px-6 z-100 font-inter overflow-y-auto">
      <SEO title="Setup Profile | NoBadFonts" description="Set up your profile to get started." noindex />

      <div className="w-full max-w-xs sm:max-w-sm py-10">
        {step === 1 && (
          <div>
            <p className="text-[11px] uppercase tracking-widest text-muted mb-2">
              Step 1 of 2
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
              Profile
            </h1>
            <p className="text-xs sm:text-sm text-foreground/80 mt-1 mb-6">
              Set your display name and username.
            </p>

            {step1Error && (
              <div className="mb-4 rounded-2xl bg-warning/10 border border-warning/25 px-4 py-3 text-xs sm:text-sm text-warning">
                {step1Error}
              </div>
            )}

            <form onSubmit={handleStep1} className="space-y-3.5">
              <SmoothInput
                type="text"
                required
                autoFocus
                placeholder="Display name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-full bg-foreground/15 px-5 py-3.5 text-sm text-foreground placeholder:text-muted/60 outline-none focus:ring-1 focus:ring-foreground/30 transition-all"
              />

              <div>
                <div className="relative">
                  <span className="pointer-events-none absolute left-5 top-1/2 z-10 -translate-y-1/2 text-xs text-muted/75 select-none">
                    @
                  </span>
                  <SmoothInput
                    type="text"
                    required
                    placeholder="username"
                    value={username}
                    onChange={(e) => handleUsernameChange(e.target.value)}
                    className={`w-full rounded-full bg-foreground/15 pl-9 pr-11 py-3.5 text-sm text-foreground placeholder:text-muted/60 outline-none focus:ring-1 transition-all ${
                      usernameStatus === 'taken'
                        ? 'focus:ring-warning ring-1 ring-warning/60'
                        : usernameStatus === 'available'
                          ? 'focus:ring-foreground/40'
                          : 'focus:ring-foreground/30'
                    }`}
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2">
                    {usernameStatus === 'checking' && (
                      <div className="w-4 h-4 rounded-full border-2 border-foreground/20 border-t-foreground animate-spin" />
                    )}
                    {usernameStatus === 'available' && (
                      <Check size={16} className="text-foreground" />
                    )}
                    {usernameStatus === 'taken' && (
                      <X size={16} className="text-warning" />
                    )}
                  </div>
                </div>

                {usernameStatus === 'taken' && (
                  <p className="text-xs text-warning mt-1.5 px-2">
                    This username is already taken.
                  </p>
                )}
                {usernameStatus === 'available' && (
                  <p className="text-xs text-foreground/75 mt-1.5 px-2">
                    nobadfonts.in/@{username} is available
                  </p>
                )}
                {usernameStatus === 'invalid' && (
                  <p className="text-xs text-muted mt-1.5 px-2">
                    At least 3 characters (letters, numbers, underscores).
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={
                  step1Loading ||
                  usernameStatus === 'taken' ||
                  usernameStatus === 'checking' ||
                  !name.trim() ||
                  username.trim().length < 3
                }
                className="w-full rounded-full bg-foreground text-background py-3.5 text-sm font-semibold hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
              >
                {step1Loading ? 'Saving...' : 'Next step'}
              </button>
            </form>
          </div>
        )}

        {step === 2 && (
          <div>
            <p className="text-[11px] uppercase tracking-widest text-muted mb-2">
              Step 2 of 2
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
              Avatar
            </h1>
            <p className="text-xs sm:text-sm text-foreground/80 mt-1 mb-6">
              Choose an avatar or upload your own photo.
            </p>

            {step2Error && (
              <div className="mb-4 rounded-2xl bg-warning/10 border border-warning/25 px-4 py-3 text-xs sm:text-sm text-warning">
                {step2Error}
              </div>
            )}

            {currentAvatar && (
              <div className="flex justify-center mb-5">
                <img
                  src={currentAvatar}
                  alt="Selected avatar"
                  className="w-20 h-20 rounded-full ring-2 ring-foreground/40 object-cover"
                />
              </div>
            )}

            <div className="grid grid-cols-4 gap-3 mb-4">
              {DEFAULT_AVATARS.map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => {
                    setSelectedDefault(url);
                    setAvatarUrl(null);
                  }}
                  className={`aspect-square rounded-full overflow-hidden border-2 transition-all cursor-pointer hover:scale-105 ${
                    selectedDefault === url && !avatarUrl
                      ? 'border-foreground scale-105'
                      : 'border-transparent opacity-80 hover:opacity-100'
                  }`}
                >
                  <img
                    src={url}
                    alt="Avatar option"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>

            <div className="mb-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileUpload(f);
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="w-full rounded-full bg-foreground/15 hover:bg-foreground/20 py-3 text-xs sm:text-sm font-medium text-foreground transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {uploading ? (
                  <>
                    <div className="w-4 h-4 rounded-full border-2 border-foreground/20 border-t-foreground animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload size={15} />
                    Upload photo
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={handleStep2}
              disabled={step2Loading || uploading}
              className="w-full rounded-full bg-foreground text-background py-3.5 text-sm font-semibold hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
            >
              {step2Loading ? 'Finishing...' : 'Finish'}
            </button>

            <div className="mt-4 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setStep(1)}
                disabled={step2Loading}
                className="text-muted hover:text-foreground cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleSkipAvatar}
                disabled={step2Loading}
                className="text-foreground/85 hover:text-foreground hover:underline cursor-pointer"
              >
                Skip for now
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
