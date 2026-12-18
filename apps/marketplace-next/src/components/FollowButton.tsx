'use client';

import { useEffect, useState } from 'react';
import { Heart, Loader2 } from 'lucide-react';
import { apiPath, APP_SCOPE, getCsrfToken, getStoredAuthToken, isSessionActive } from '@/lib/api';

export function FollowButton({ shopId, shopSlug }: { shopId: string; shopSlug: string }) {
  const [following, setFollowing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        if (!isSessionActive()) {
          setChecking(false);
          return;
        }
        const token = getStoredAuthToken();
        const res = await fetch(apiPath(`/shops/${shopId}/follow-status`), {
          headers: {
            'X-App-Scope': APP_SCOPE,
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        if (res.ok) {
          const data = await res.json();
          setFollowing(Boolean(data?.following));
        }
      } catch {}
      setChecking(false);
    })();
  }, [shopId]);

  const toggleFollow = async () => {
    if (!isSessionActive()) {
      window.location.href = '/login?returnTo=/shop/' + shopSlug;
      return;
    }
    setError('');
    const token = getStoredAuthToken();
    setLoading(true);
    try {
      const res = await fetch(apiPath(`/shops/${shopId}/follow`), {
        method: following ? 'DELETE' : 'POST',
        headers: {
          'X-App-Scope': APP_SCOPE,
          ...(getCsrfToken() ? { 'X-CSRF-Token': getCsrfToken()! } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (res.ok) {
        setFollowing(!following);
      } else if (res.status === 401) {
        // انتهت الجلسة — رجوع للوجين بدل فشل صامت الزر يبان فيه ميّت
        window.location.href = '/login?returnTo=/shop/' + shopSlug;
        return;
      } else {
        setError('تعذر تسجيل المتابعة — جرّب تاني بعد لحظات');
      }
    } catch {
      setError('الشبكة ضعيفة — جرّب تاني');
    }
    setLoading(false);
  };

  if (checking) {
    return (
      <button
        disabled
        className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 text-xs font-bold flex items-center gap-2"
      >
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      </button>
    );
  }

  return (
    <>
      <button
        onClick={toggleFollow}
        disabled={loading}
        className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all disabled:opacity-60 ${
          following
            ? 'bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20'
            : 'bg-brand-gradient text-white hover:shadow-glow-cyan'
        }`}
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Heart className={`w-3.5 h-3.5 ${following ? 'fill-current' : ''}`} />
        )}
        {following ? 'إلغاء المتابعة' : 'متابعة'}
      </button>
      {error && (
        <p className="text-[11px] font-bold text-red-500 mt-1 w-max max-w-[240px]">{error}</p>
      )}
    </>
  );
}
