
import {
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import type { SyntheticEvent } from 'react';
import { supabase } from './supabase';
import AdminEpisodes from './AdminEpisodes';
import {
  Home,
  Compass,
  Bookmark,
  User,
  Search,
  Play,
  Crown,
  Clock3,
  X,
  Globe2,
  ShieldCheck,
  Shield,
  Film,
  Users,
  Settings,
  ArrowLeft,
  RefreshCw,
  Plus,
  Trash2,
  Edit3,
  Save
} from 'lucide-react';

declare global {
  interface Window {
    Telegram?: {
      WebApp?: any;
    };
  }
}

const API_URL = 'https://minidrama2-1yfr.vercel.app';

type TelegramUser = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
};

type AdminInfo = {
  id: string;
  name: string;
  role: 'owner' | 'admin';
  permissions: string[];
};

type Administrator = {
  id: number;
  telegram_id: string;
  display_name: string;
  role: string;
  created_at: string;
  created_by: string;
};

type Series = {
  id: string;
  title: string;
  genre: string;
  эпизодов: number;
  minutes: string;
  rating: string;
  description: string;
  poster: string;
  premium: boolean;
  audioLanguage: string;
  subtitleLanguage: string;
  releaseYear: number | null;
  status: string;
  country: string;
  ageRating: string;
};

type SeriesForm = {
  title: string;
  description: string;
  poster_url: string;
  эпизодов_count: string;
  language: string;
  genre: string;
  audio_language: string;
  subtitle_language: string;
  release_year: string;
  rating: string;
  status: string;
  country: string;
  age_rating: string;
  is_premium: boolean;
};

type SystemOverview = {
  totals: {
    series: number;
    эпизодов: number;
    administrators: number;
  };
  system_status: {
    api: 'online' | 'offline';
    supabase: 'connected' | 'error';
    storage: 'connected' | 'error';
  };
  recent_activity: Array<{
    id: number;
    actor_telegram_id: string;
    action: string;
    target_telegram_id?: string | null;
    details?: Record<string, unknown> | null;
    created_at: string;
  }>;
};

type PlatformStatistics = {
  known_viewers: number;
  active_viewers_7d: number;
  active_viewers_30d: number;
  saved_watch_positions: number;
  favorites: number;
  total_play_events: number;
  unique_play_viewers: number;
  top_series: Array<{ series_id: string; title: string; viewer_count: number; saved_positions: number; play_count: number }>;
  top_эпизодов: Array<{ series_id: string; title: string; episode_number: number; play_count: number }>;
};

type AuthStatus = 'checking' | 'verified' | 'guest' | 'error';

const emptySeriesForm: SeriesForm = {
  title: '',
  description: '',
  poster_url: '',
  эпизодов_count: '1',
  language: 'Драма',
  genre: 'Драма',
  audio_language: 'Russian',
  subtitle_language: 'English',
  release_year: '',
  rating: '',
  status: 'published',
  country: '',
  age_rating: '',
  is_premium: false
};

function mapSeries(item: any): Series {
  return {
    id: item.id,
    title: item.title || 'Untitled',
    genre: item.genre || 'Драма',
    эпизодов: item.эпизодов_count || 1,
    minutes: '1–3 min',
    rating: item.rating != null ? String(item.rating) : 'New',
    description: item.description || '',
    poster: item.poster_url || '',
    premium: item.is_premium ?? false,
    audioLanguage: item.audio_language || 'Russian',
    subtitleLanguage: item.subtitle_language || 'English',
    releaseYear: item.release_year ?? null,
    status: item.status || 'Неизвестно',
    country: item.country || '',
    ageRating: item.age_rating || ''
  };
}

export default function App() {
  const [genres, setGenres] = useState<string[]>(['All']);
  const [tab, setTab] = useState('Home');
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('All');

  const [selected, setSelected] = useState<Series | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoriteBusy, setFavoriteBusy] = useState<string[]>([]);
  const [favoriteОшибка, setFavoriteОшибка] = useState('');

  const [episode, setEpisode] = useState(1);
  const [series, setSeries] = useState<Series[]>([]);
  const [loadОшибка, setLoadОшибка] = useState('');
  const [loading, setLoading] = useState(true);

  const [videoUrl, setVideoUrl] = useState('');
  const [subtitleUrl, setSubtitleUrl] = useState('');
  const [episodeLoading, setEpisodeLoading] = useState(false);

  // VIDEO RESUME

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [resumePosition, setResumePosition] = useState(0);
  const [resumeReady, setResumeReady] = useState(false);
  const lastSavedProgress = useRef(0);
  const savingProgress = useRef(false);
  const countedPlaySession = useRef('');

  // TELEGRAM AUTH

  const [telegramUser, setTelegramUser] =
    useState<TelegramUser | null>(null);

  const [authStatus, setAuthStatus] =
    useState<AuthStatus>('checking');

  // ADMIN ACCESS

  const [adminInfo, setAdminInfo] =
    useState<AdminInfo | null>(null);

  const [adminChecking, setAdminChecking] = useState(false);
  const [adminОшибка, setAdminОшибка] = useState('');

  // ADMINISTRATOR MANAGEMENT

  const [adminSection, setAdminSection] = useState<
    'main' | 'administrators' | 'series' | 'эпизодов'
  >('main');

  const [administrators, setAdministrators] =
    useState<Administrator[]>([]);

  const [administratorsLoading, setAdministratorsLoading] =
    useState(false);

  const [administratorОшибка, setAdministratorОшибка] =
    useState('');

  const [newAdminId, setNewAdminId] = useState('');
  const [newAdminName, setNewAdminName] = useState('');

  const [addingAdmin, setAddingAdmin] = useState(false);
  const [removingAdminId, setRemovingAdminId] = useState('');

  const [adminFormMessage, setAdminFormMessage] = useState('');

  // SYSTEM SETTINGS OVERVIEW (OWNER ONLY)

  const [systemOverview, setSystemOverview] =
    useState<SystemOverview | null>(null);
  const [systemOverviewLoading, setSystemOverviewLoading] = useState(false);
  const [systemOverviewОшибка, setSystemOverviewОшибка] = useState('');

  const [platformStatistics, setPlatformStatistics] =
    useState<PlatformStatistics | null>(null);
  const [statisticsLoading, setStatisticsLoading] = useState(false);
  const [statisticsОшибка, setStatisticsОшибка] = useState('');

  // SERIES MANAGEMENT

  const [managedSeries, setManagedSeries] = useState<any[]>([]);
  const [managedSeriesLoading, setManagedSeriesLoading] = useState(false);
  const [seriesОшибка, setSeriesОшибка] = useState('');
  const [seriesMessage, setSeriesMessage] = useState('');
  const [seriesSaving, setSeriesSaving] = useState(false);
  const [deletingSeriesId, setDeletingSeriesId] = useState('');
  const [editingSeriesId, setEditingSeriesId] = useState('');
  const [seriesForm, setSeriesForm] =
    useState<SeriesForm>({ ...emptySeriesForm });

  // API HELPER

  const getTelegramHeaders = () => {
    const initData = window.Telegram?.WebApp?.initData;

    if (!initData) {
      throw new Ошибка('Telegram session missing. Reopen MiniДрама.');
    }

    return {
      Authorization: `tma ${initData}`,
      'Content-Type': 'application/json'
    };
  };

  const apiRequest = async (path: string, options: RequestInit = {}) => {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        ...getTelegramHeaders(),
        ...(options.headers || {})
      }
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Ошибка(result.detail || 'Request failed');
    }

    return result;
  };

  // TELEGRAM AUTHENTICATION

  useEffect(() => {
    let active = true;

    const initializeTelegram = async () => {
      const tg = window.Telegram?.WebApp;

      try {
        tg?.ready();
        tg?.expand();

        const initData = tg?.initData;

        if (!initData) {
          if (active) setAuthStatus('guest');
          return;
        }

        const response = await fetch(`${API_URL}/me`, {
          headers: { Authorization: `tma ${initData}` }
        });

        if (!response.ok) {
          throw new Ошибка(`Telegram verification failed: ${response.status}`);
        }

        const result = await response.json();

        if (!result.ok || !result.user?.id) {
          throw new Ошибка('Invalid server response');
        }

        if (!active) return;

        setTelegramUser(result.user);
        setAuthStatus('verified');
      } catch (error) {
        console.error('Telegram authentication error:', error);

        if (!active) return;

        setTelegramUser(null);
        setAuthStatus('error');
      }
    };

    initializeTelegram();

    return () => {
      active = false;
    };
  }, []);

  // CHECK ADMIN ROLE

  useEffect(() => {
    if (authStatus !== 'verified') {
      setAdminInfo(null);
      setAdminОшибка('');
      return;
    }

    let active = true;

    const checkAdmin = async () => {
      setAdminChecking(true);
      setAdminОшибка('');

      try {
        const result = await apiRequest('/admin/me');

        if (
          !result.ok ||
          !result.admin ||
          !['owner', 'admin'].includes(result.admin.role)
        ) {
          throw new Ошибка('Invalid administrator response');
        }

        if (!active) return;

        setAdminInfo(result.admin);
      } catch (error) {
        if (!active) return;

        if (
          error instanceof Ошибка &&
          error.message.toLowerCase().includes('denied')
        ) {
          setAdminInfo(null);
        } else {
          setAdminInfo(null);
          setAdminОшибка(
            error instanceof Ошибка ? error.message : 'Admin verification failed'
          );
        }
      } finally {
        if (active) setAdminChecking(false);
      }
    };

    checkAdmin();

    return () => {
      active = false;
    };
  }, [authStatus]);

  // LOAD FAVORITES

  useEffect(() => {
    if (authStatus !== 'verified') return;

    let active = true;

    const loadFavorites = async () => {
      try {
        const result = await apiRequest('/favorites');

        if (!active) return;

        setFavorites(result.favorites || []);
        setFavoriteОшибка('');
      } catch (error) {
        console.error('Favorites loading error:', error);

        if (active) {
          setFavoriteОшибка('Unable to load favorites. Please try again.');
        }
      }
    };

    loadFavorites();

    return () => {
      active = false;
    };
  }, [authStatus]);

  // LOAD SERIES

  const loadSeries = async () => {
    setLoading(true);
    setLoadОшибка('');

    const { data, error } = await supabase
      .from('series')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Supabase series error:', error);
      setLoadОшибка(error.message);
      setLoading(false);
      return;
    }

    setSeries((data || []).map(mapSeries));
    setLoading(false);
  };

  useEffect(() => {
    void loadSeries();
  }, []);

  // LOAD GENRES

  useEffect(() => {
    let active = true;

    const loadGenres = async () => {
      const { data, error } = await supabase
        .from('series')
        .select('genre');

      if (error) {
        console.error('Genres loading error:', error);
        return;
      }

      if (!active) return;

      const uniqueGenres = [
        ...new Set(
          (data || [])
            .map((item: any) => item.genre?.trim())
            .filter(Boolean)
        )
      ].sort((a, b) => a.localeCompare(b));

      setGenres(['All', ...uniqueGenres]);
    };

    loadGenres();

    return () => {
      active = false;
    };
  }, []);

  // REFRESH ADMIN STATUS

  const refreshAdminStatus = async () => {
    setAdminChecking(true);
    setAdminОшибка('');

    try {
      const result = await apiRequest('/admin/me');
      setAdminInfo(result.admin);
    } catch (error) {
      setAdminInfo(null);
      setAdminОшибка(
        error instanceof Ошибка ? error.message : 'Unable to verify access'
      );
    } finally {
      setAdminChecking(false);
    }
  };

  // LOAD SYSTEM OVERVIEW

  const loadSystemOverview = async () => {
    if (adminInfo?.role !== 'owner') return;

    setSystemOverviewLoading(true);
    setSystemOverviewОшибка('');

    try {
      const result = await apiRequest('/admin/system/overview');
      setSystemOverview(result);
    } catch (error) {
      setSystemOverviewОшибка(
        error instanceof Ошибка
          ? error.message
          : 'Unable to load system overview'
      );
    } finally {
      setSystemOverviewLoading(false);
    }
  };

  const openSystemSettings = () => {
    if (adminInfo?.role !== 'owner') return;
    setAdminSection('system');
    void loadSystemOverview();
  };

  const loadPlatformStatistics = async () => {
    if (adminInfo?.role !== 'owner') return;
    setStatisticsLoading(true);
    setStatisticsОшибка('');
    try {
      const result = await apiRequest('/admin/statistics');
      setPlatformStatistics(result.statistics);
    } catch (error) {
      setStatisticsОшибка(
        error instanceof Ошибка ? error.message : 'Unable to load statistics'
      );
    } finally {
      setStatisticsLoading(false);
    }
  };

  const openStatistics = () => {
    if (adminInfo?.role !== 'owner') return;
    setAdminSection('statistics');
    void loadPlatformStatistics();
  };

  // LOAD ADMINISTRATORS

  const loadAdministrators = async () => {
    if (adminInfo?.role !== 'owner') return;

    setAdministratorsLoading(true);
    setAdministratorОшибка('');

    try {
      const result = await apiRequest('/admin/administrators');
      setAdministrators(result.administrators || []);
    } catch (error) {
      setAdministratorОшибка(
        error instanceof Ошибка ? error.message : 'Unable to load administrators'
      );
    } finally {
      setAdministratorsLoading(false);
    }
  };

  const openAdministrators = () => {
    if (adminInfo?.role !== 'owner') return;

    setAdminSection('administrators');
    setAdminFormMessage('');
    setAdministratorОшибка('');
    setNewAdminId('');
    setNewAdminName('');

    void loadAdministrators();
  };

  // ADD ADMINISTRATOR

  const createAdministrator = async (
    event: SyntheticEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (adminInfo?.role !== 'owner') return;

    const telegramId = newAdminId.trim();
    const displayName = newAdminName.trim();

    if (!/^\d+$/.test(telegramId)) {
      setAdministratorОшибка('Telegram ID must contain digits only.');
      return;
    }

    if (!displayName) {
      setAdministratorОшибка('Enter the administrator name.');
      return;
    }

    setAddingAdmin(true);
    setAdministratorОшибка('');
    setAdminFormMessage('');

    try {
      await apiRequest('/admin/administrators', {
        method: 'POST',
        body: JSON.stringify({
          telegram_id: telegramId,
          display_name: displayName
        })
      });

      setNewAdminId('');
      setNewAdminName('');
      setAdminFormMessage('Administrator successfully added.');
      await loadAdministrators();
    } catch (error) {
      setAdministratorОшибка(
        error instanceof Ошибка ? error.message : 'Unable to add administrator'
      );
    } finally {
      setAddingAdmin(false);
    }
  };

  // REMOVE ADMINISTRATOR

  const removeAdministrator = async (administrator: Administrator) => {
    if (adminInfo?.role !== 'owner') return;

    const confirmed = window.confirm(
      `Revoke administrator access for ${administrator.display_name} (${administrator.telegram_id})?`
    );

    if (!confirmed) return;

    setRemovingAdminId(administrator.telegram_id);
    setAdministratorОшибка('');

    try {
      await apiRequest(
        `/admin/administrators/${encodeURIComponent(administrator.telegram_id)}`,
        { method: 'DELETE' }
      );

      setAdminFormMessage('Administrator access revoked.');
      await loadAdministrators();
    } catch (error) {
      setAdministratorОшибка(
        error instanceof Ошибка ? error.message : 'Unable to remove administrator'
      );
    } finally {
      setRemovingAdminId('');
    }
  };

  // LOAD SERIES MANAGEMENT

  const loadManagedSeries = async () => {
    if (!adminInfo) return;

    setManagedSeriesLoading(true);
    setSeriesОшибка('');

    try {
      const result = await apiRequest('/admin/series');
      setManagedSeries(result.series || []);
    } catch (error) {
      setSeriesОшибка(
        error instanceof Ошибка ? error.message : 'Unable to load series'
      );
    } finally {
      setManagedSeriesLoading(false);
    }
  };

  const openSeriesУправление = () => {
    if (!adminInfo) return;

    setAdminSection('series');
    setSeriesForm({ ...emptySeriesForm });
    setEditingSeriesId('');
    setSeriesMessage('');
    setSeriesОшибка('');

    void loadManagedSeries();
  };

  const updateSeriesField = <K extends keyof SeriesForm>(
    field: K,
    value: SeriesForm[K]
  ) => {
    setSeriesForm(current => ({
      ...current,
      [field]: value
    }));
  };

  const startEditSeries = (item: any) => {
    setEditingSeriesId(item.id);

    setSeriesForm({
      title: item.title || '',
      description: item.description || '',
      poster_url: item.poster_url || '',
      эпизодов_count: String(item.эпизодов_count || 1),
      language: item.language || 'Драма',
      genre: item.genre || 'Драма',
      audio_language: item.audio_language || 'Russian',
      subtitle_language: item.subtitle_language || 'English',
      release_year: item.release_year != null ? String(item.release_year) : '',
      rating: item.rating != null ? String(item.rating) : '',
      status: item.status || 'published',
      country: item.country || '',
      age_rating: item.age_rating || '',
      is_premium: item.is_premium ?? false
    });

    setSeriesMessage('');
    setSeriesОшибка('');
  };

  const resetSeriesForm = () => {
    setEditingSeriesId('');
    setSeriesForm({ ...emptySeriesForm });
    setSeriesMessage('');
    setSeriesОшибка('');
  };

  const saveManagedSeries = async (
    event: SyntheticEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!adminInfo) return;

    if (!seriesForm.title.trim()) {
      setSeriesОшибка('Series title is required.');
      return;
    }

    const payload = {
      ...seriesForm,
      title: seriesForm.title.trim(),
      эпизодов_count: Number(seriesForm.эпизодов_count),
      release_year: seriesForm.release_year
        ? Number(seriesForm.release_year)
        : null,
      rating: seriesForm.rating
        ? Number(seriesForm.rating)
        : null
    };

    if (
      !Number.isInteger(payload.эпизодов_count) ||
      payload.эпизодов_count < 1
    ) {
      setSeriesОшибка('Эпизод count must be at least 1.');
      return;
    }

    setSeriesSaving(true);
    setSeriesОшибка('');
    setSeriesMessage('');

    try {
      if (editingSeriesId) {
        await apiRequest(`/admin/series/${encodeURIComponent(editingSeriesId)}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });

        setSeriesMessage('Series successfully updated.');
      } else {
        await apiRequest('/admin/series', {
          method: 'POST',
          body: JSON.stringify(payload)
        });

        setSeriesMessage('Series successfully created.');
      }

      resetSeriesForm();
      await loadManagedSeries();
      await loadSeries();
    } catch (error) {
      setSeriesОшибка(
        error instanceof Ошибка ? error.message : 'Unable to save series'
      );
    } finally {
      setSeriesSaving(false);
    }
  };

  const deleteManagedSeries = async (item: any) => {
    if (adminInfo?.role !== 'owner') return;

    const confirmed = window.confirm(
      `Delete "${item.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingSeriesId(item.id);
    setSeriesОшибка('');
    setSeriesMessage('');

    try {
      await apiRequest(`/admin/series/${encodeURIComponent(item.id)}`, {
        method: 'DELETE'
      });

      setSeriesMessage('Series deleted.');
      await loadManagedSeries();
      await loadSeries();
    } catch (error) {
      setSeriesОшибка(
        error instanceof Ошибка ? error.message : 'Unable to delete series'
      );
    } finally {
      setDeletingSeriesId('');
    }
  };

  // SAVE OR REMOVE FAVORITE

  const toggleFav = async (id: string) => {
    if (authStatus !== 'verified') {
      setFavoriteОшибка(
        'Please open MiniДрама through Telegram to save favorites.'
      );
      return;
    }

    if (favoriteBusy.includes(id)) return;

    const wasFavorite = favorites.includes(id);

    setFavorites(current =>
      wasFavorite
        ? current.filter(item => item !== id)
        : current.includes(id) ? current : [...current, id]
    );

    setFavoriteBusy(current => [...current, id]);
    setFavoriteОшибка('');

    try {
      await apiRequest(
        wasFavorite
          ? `/favorites/${encodeURIComponent(id)}`
          : '/favorites',
        {
          method: wasFavorite ? 'DELETE' : 'POST',
          ...(wasFavorite
            ? {}
            : { body: JSON.stringify({ series_id: id }) })
        }
      );
    } catch (error) {
      setFavorites(current =>
        wasFavorite
          ? current.includes(id) ? current : [...current, id]
          : current.filter(item => item !== id)
      );

      setFavoriteОшибка(
        error instanceof Ошибка ? error.message : 'Unable to save favorite.'
      );
    } finally {
      setFavoriteBusy(current => current.filter(item => item !== id));
    }
  };

  // LOAD WATCH HISTORY

  const loadWatchHistory = async (
    seriesId: string,
    episodeNumber: number
  ) => {
    if (authStatus !== 'verified') {
      setResumePosition(0);
      setResumeReady(true);
      return;
    }

    try {
      const result = await apiRequest(
        `/watch-history/${encodeURIComponent(seriesId)}/${episodeNumber}`
      );

      const savedSeconds = Math.max(
        0,
        Number(result.progress_seconds) || 0
      );

      setResumePosition(savedSeconds);
      lastSavedProgress.current = savedSeconds;
    } catch (error) {
      console.error('Watch history loading error:', error);
      setResumePosition(0);
      lastSavedProgress.current = 0;
    } finally {
      setResumeReady(true);
    }
  };

  // SAVE WATCH HISTORY

  const saveWatchHistory = async (
    seriesId: string,
    episodeNumber: number,
    progressSeconds: number
  ) => {
    if (authStatus !== 'verified' || savingProgress.current) return;

    const seconds = Math.max(0, Math.floor(progressSeconds));

    if (seconds <= 0 || seconds <= lastSavedProgress.current) return;

    savingProgress.current = true;

    try {
      await apiRequest('/watch-history', {
        method: 'POST',
        body: JSON.stringify({
          series_id: seriesId,
          episode_number: episodeNumber,
          progress_seconds: seconds
        })
      });

      lastSavedProgress.current = seconds;
    } catch (error) {
      console.error('Watch history saving error:', error);
    } finally {
      savingProgress.current = false;
    }
  };

  const recordVideoPlay = async () => {
    if (
      authStatus !== 'verified' ||
      !selected ||
      !videoUrl ||
      episodeLoading
    ) return;

    const sessionKey = `${selected.id}:${episode}`;
    if (countedPlaySession.current === sessionKey) return;
    countedPlaySession.current = sessionKey;

    try {
      await apiRequest('/video-play-events', {
        method: 'POST',
        body: JSON.stringify({
          series_id: selected.id,
          episode_number: episode
        })
      });
    } catch (error) {
      countedPlaySession.current = '';
      console.error('Video play event recording failed:', error);
    }
  };

  // VIDEO PROGRESS

  const handleVideoProgress = (
    event: SyntheticEvent<HTMLVideoElement>
  ) => {
    if (!selected || !resumeReady) return;

    const currentSeconds = Math.floor(event.currentTarget.currentTime);

    if (currentSeconds - lastSavedProgress.current >= 5) {
      void saveWatchHistory(selected.id, episode, currentSeconds);
    }
  };

  // RESTORE VIDEO POSITION

  useEffect(() => {
    if (!resumeReady || !videoUrl || resumePosition <= 0) return;

    const video = videoRef.current;
    if (!video) return;

    const restore = () => {
      if (Number.isFinite(video.duration) && video.duration > resumePosition) {
        video.currentTime = Math.min(
          resumePosition,
          Math.max(0, video.duration - 0.25)
        );
      }
    };

    if (video.readyState >= 1) {
      restore();
    } else {
      video.addEventListener('loadedmetadata', restore, { once: true });
    }

    return () => {
      video.removeEventListener('loadedmetadata', restore);
    };
  }, [resumeReady, resumePosition, videoUrl, episode]);

  // FILTER CATALOG

  const shown = useMemo(
    () => series.filter(s =>
      (tab !== 'Favorites' || favorites.includes(s.id)) &&
      (genre === 'All' || s.genre === genre) &&
      s.title.toLowerCase().includes(query.toLowerCase())
    ),
    [series, tab, genre, query, favorites]
  );

  // LOAD EPISODE

  const loadЭпизод = async (
    seriesId: string,
    episodeNumber: number
  ) => {
    setEpisodeLoading(true);
    setVideoUrl('');
    setSubtitleUrl('');
    setResumePosition(0);
    setResumeReady(false);
    lastSavedProgress.current = 0;

    const { data, error } = await supabase
      .from('эпизодов')
      .select('video_url, subtitle_url')
      .eq('series_id', seriesId)
      .eq('episode_number', episodeNumber)
      .single();

    if (error) {
      console.error('Эпизод loading error:', error);
      setEpisodeLoading(false);
      setResumeReady(true);
      return;
    }

    setEpisode(episodeNumber);
    setVideoUrl(data.video_url || '');
    setSubtitleUrl(data.subtitle_url || '');

    await loadWatchHistory(seriesId, episodeNumber);
    setEpisodeLoading(false);
  };

  // OPEN SERIES

  const open = async (s: Series) => {
    setSelected(s);
    setEpisode(1);
    setVideoUrl('');
    setSubtitleUrl('');
    setEpisodeLoading(true);
    setResumePosition(0);
    setResumeReady(false);
    lastSavedProgress.current = 0;

    const { data, error } = await supabase
      .from('эпизодов')
      .select('video_url, subtitle_url')
      .eq('series_id', s.id)
      .eq('episode_number', 1)
      .single();

    if (error) {
      console.error('Эпизод loading error:', error);
      setEpisodeLoading(false);
      setResumeReady(true);
      return;
    }

    setVideoUrl(data.video_url || '');
    setSubtitleUrl(data.subtitle_url || '');

    await loadWatchHistory(s.id, 1);
    setEpisodeLoading(false);
  };

  // CLOSE SERIES

  const closeSeries = () => {
    if (selected && videoRef.current) {
      void saveWatchHistory(
        selected.id,
        episode,
        videoRef.current.currentTime
      );
    }

    setSelected(null);
    setVideoUrl('');
    setSubtitleUrl('');
    setEpisodeLoading(false);
    setResumePosition(0);
    setResumeReady(false);
  };

  // ADMINISTRATORS SCREEN

  const renderAdministrators = () => (
    <section className="profile admin-panel">
      <button
        className="icon-btn"
        onClick={() => setAdminSection('main')}
      >
        <ArrowLeft size={18} />
        Назад в админ-панель
      </button>

      <div className="admin-heading">
        <div className="admin-avatar">
          <Users size={32} />
        </div>

        <span className="eyebrow">A.N. ENTERTAINMENT</span>
        <h2>Администраторы</h2>
        <p>Управление доступом к MiniДрама</p>
      </div>

      <div className="admin-card">
        <div className="admin-card-head">
          <Plus size={21} />
          <b>Добавить администратора</b>
        </div>

        <form className="admin-form" onSubmit={createAdministrator}>
          <label htmlFor="new-admin-id">Telegram ID</label>
          <input
            id="new-admin-id"
            type="text"
            inputMode="numeric"
            value={newAdminId}
            onChange={event => setNewAdminId(event.target.value)}
            placeholder="Введите Telegram ID"
            required
          />

          <label htmlFor="new-admin-name">Отображаемое имя</label>
          <input
            id="new-admin-name"
            type="text"
            value={newAdminName}
            onChange={event => setNewAdminName(event.target.value)}
            placeholder="Введите имя администратора"
            maxLength={80}
            required
          />

          <button
            className="primary wide"
            type="submit"
            disabled={addingAdmin}
          >
            <Plus size={17} />
            {addingAdmin ? 'Добавление...' : 'Добавить администратора'}
          </button>
        </form>
      </div>

      {adminFormMessage && (
        <div className="admin-message success">{adminFormMessage}</div>
      )}

      {administratorОшибка && (
        <div className="admin-message error">{administratorОшибка}</div>
      )}

      <div className="admin-list-heading">
        <h3>Текущие администраторы</h3>
        <button
          className="icon-btn"
          onClick={() => void loadAdministrators()}
          disabled={administratorsLoading}
          aria-label="Обновить список администраторов"
        >
          <RefreshCw size={17} />
        </button>
      </div>

      {administratorsLoading && (
        <div className="empty">Загрузка администраторов...</div>
      )}

      {!administratorsLoading &&
        administrators.length === 0 &&
        !administratorОшибка && (
          <div className="empty">Администраторы не найдены.</div>
        )}

      {!administratorsLoading &&
        administrators.map(administrator => (
          <div className="admin-person" key={administrator.telegram_id}>
            <div className="admin-person-info">
              <div className="admin-person-avatar">
                <User size={20} />
              </div>

              <div>
                <b>{administrator.display_name}</b>
                <span>ID: {administrator.telegram_id}</span>
                <small>
                  Добавлен:{' '}
                  {administrator.created_at
                    ? new Date(administrator.created_at).toLocaleDateString()
                    : 'Неизвестно'}
                </small>
              </div>
            </div>

            <button
              className="admin-delete"
              aria-label={`Remove ${administrator.display_name}`}
              disabled={
                removingAdminId === administrator.telegram_id
              }
              onClick={() => void removeAdministrator(administrator)}
            >
              {removingAdminId === administrator.telegram_id
                ? <RefreshCw size={17} />
                : <Trash2 size={17} />}
            </button>
          </div>
        ))}

      <div className="admin-note">
        <ShieldCheck size={18} />
        Только владелец может добавлять и удалять администраторов.
        Учётную запись владельца нельзя удалить здесь.
      </div>
    </section>
  );

  // SERIES MANAGEMENT SCREEN

  const renderSeriesУправление = () => (
    <section className="profile admin-panel">
      <button
        className="icon-btn"
        onClick={() => setAdminSection('main')}
      >
        <ArrowLeft size={18} />
        Назад в админ-панель
      </button>

      <div className="admin-heading">
        <div className="admin-avatar">
          <Film size={32} />
        </div>

        <span className="eyebrow">A.N. ENTERTAINMENT</span>
        <h2>Управление сериалами</h2>
        <p>Добавление и управление контентом MiniДрама</p>
      </div>

      <div className="admin-card">
        <div className="admin-card-head">
          {editingSeriesId ? <Edit3 size={21} /> : <Plus size={21} />}
          <b>{editingSeriesId ? 'Редактировать сериал' : 'Добавить сериал'}</b>
        </div>

        <form className="admin-form" onSubmit={saveManagedSeries}>
          <label>Название сериала *</label>
          <input
            value={seriesForm.title}
            onChange={event => updateSeriesField('title', event.target.value)}
            placeholder="Введите название сериала"
            maxLength={200}
            required
          />

          <label>Описание</label>
          <textarea
            value={seriesForm.description}
            onChange={event => updateSeriesField('description', event.target.value)}
            placeholder="Описание сериала"
            rows={4}
          />

          <label>Ссылка на постер</label>
          <input
            type="url"
            value={seriesForm.poster_url}
            onChange={event => updateSeriesField('poster_url', event.target.value)}
            placeholder="https://..."
          />

          <label>Количество эпизодов *</label>
          <input
            type="number"
            min="1"
            max="10000"
            value={seriesForm.эпизодов_count}
            onChange={event => updateSeriesField('эпизодов_count', event.target.value)}
            required
          />

          <label>Жанр</label>
          <input
            value={seriesForm.genre}
            onChange={event => updateSeriesField('genre', event.target.value)}
            placeholder="Драма"
          />

          <label>Язык</label>
          <input
            value={seriesForm.language}
            onChange={event => updateSeriesField('language', event.target.value)}
          />

          <label>Язык озвучки</label>
          <input
            value={seriesForm.audio_language}
            onChange={event => updateSeriesField('audio_language', event.target.value)}
          />

          <label>Язык субтитров</label>
          <input
            value={seriesForm.subtitle_language}
            onChange={event => updateSeriesField('subtitle_language', event.target.value)}
          />

          <label>Год выпуска</label>
          <input
            type="number"
            min="1888"
            max="2200"
            value={seriesForm.release_year}
            onChange={event => updateSeriesField('release_year', event.target.value)}
            placeholder="2026"
          />

          <label>Рейтинг (0–10)</label>
          <input
            type="number"
            min="0"
            max="10"
            step="0.1"
            value={seriesForm.rating}
            onChange={event => updateSeriesField('rating', event.target.value)}
            placeholder="8.5"
          />

          <label>Статус</label>
          <select
            value={seriesForm.status}
            onChange={event => updateSeriesField('status', event.target.value)}
          >
            <option value="published">Опубликован</option>
            <option value="draft">Черновик</option>
            <option value="coming_soon">Скоро</option>
            <option value="completed">Завершён</option>
          </select>

          <label>Страна</label>
          <input
            value={seriesForm.country}
            onChange={event => updateSeriesField('country', event.target.value)}
            placeholder="South Korea"
          />

          <label>Возрастной рейтинг</label>
          <input
            value={seriesForm.age_rating}
            onChange={event => updateSeriesField('age_rating', event.target.value)}
            placeholder="16+"
          />

          <label className="admin-checkbox-label">
            <input
              type="checkbox"
              checked={seriesForm.is_premium}
              onChange={event => updateSeriesField('is_premium', event.target.checked)}
            />
            Премиум-сериал
          </label>

          <button
            className="primary wide"
            type="submit"
            disabled={seriesSaving}
          >
            <Save size={17} />
            {seriesSaving
              ? 'Сохранение...'
              : editingSeriesId
                ? 'Сохранить изменения'
                : 'Создать сериал'}
          </button>

          {editingSeriesId && (
            <button
              className="icon-btn"
              type="button"
              onClick={resetSeriesForm}
            >
              Отменить редактирование
            </button>
          )}
        </form>
      </div>

      {seriesMessage && (
        <div className="admin-message success">{seriesMessage}</div>
      )}

      {seriesОшибка && (
        <div className="admin-message error">{seriesОшибка}</div>
      )}

      <div className="admin-list-heading">
        <h3>Существующие сериалы</h3>

        <button
          className="icon-btn"
          onClick={() => void loadManagedSeries()}
          disabled={managedSeriesLoading}
          aria-label="Обновить список сериалов"
        >
          <RefreshCw size={17} />
        </button>
      </div>

      {managedSeriesLoading && (
        <div className="empty">Загрузка сериалов...</div>
      )}

      {!managedSeriesLoading && managedSeries.length === 0 && (
        <div className="empty">Сериалы не найдены.</div>
      )}

      {!managedSeriesLoading &&
        managedSeries.map(item => (
          <div className="admin-person" key={item.id}>
            <div className="admin-person-info">
              <div className="admin-person-avatar">
                <Film size={20} />
              </div>

              <div>
                <b>{item.title}</b>
                <span>{item.genre || 'Драма'} · {item.эпизодов_count || 1} эпизодов</span>
                <small>{item.status || 'Неизвестно'}</small>
              </div>
            </div>

            <div className="admin-series-actions">
              <button
                className="icon-btn"
                aria-label={`Edit ${item.title}`}
                onClick={() => startEditSeries(item)}
              >
                <Edit3 size={17} />
              </button>

              {adminInfo?.role === 'owner' && (
                <button
                  className="admin-delete"
                  aria-label={`Delete ${item.title}`}
                  disabled={deletingSeriesId === item.id}
                  onClick={() => void deleteManagedSeries(item)}
                >
                  {deletingSeriesId === item.id
                    ? <RefreshCw size={17} />
                    : <Trash2 size={17} />}
                </button>
              )}
            </div>
          </div>
        ))}

      <div className="admin-note">
        <ShieldCheck size={18} />
        Администраторы могут создавать и редактировать сериалы.
        Только владелец может удалять сериалы.
      </div>
    </section>
  );

  // ADMIN PANEL

  const renderAdminPanel = () => {
    if (!adminInfo) {
      return (
        <section className="profile">
          <button
            className="icon-btn"
            onClick={() => setTab('Profile')}
          >
            <ArrowLeft size={18} />
            Назад
          </button>

          <div className="admin-card">
            <Shield size={36} />
            <h2>Требуется доступ администратора</h2>
            <p>У вашей учётной записи Telegram нет прав администратора.</p>
          </div>
        </section>
      );
    }

    if (
      adminSection === 'administrators' &&
      adminInfo.role === 'owner'
    ) {
      return renderAdministrators();
    }

    if (adminSection === 'series') {
      return renderSeriesУправление();
    }

    if (adminSection === 'system' && adminInfo.role === 'owner') {
      return (
        <section className="profile admin-panel">
          <button
            className="icon-btn"
            onClick={() => setAdminSection('main')}
          >
            <ArrowLeft size={18} />
            Назад в админ-панель
          </button>

          <div className="admin-heading">
            <div className="admin-avatar">
              <Settings size={32} />
            </div>
            <span className="eyebrow">УПРАВЛЕНИЕ ВЛАДЕЛЬЦА</span>
            <h2>Настройки системы</h2>
            <p>Обзор платформы MiniДрама и последние действия</p>
          </div>

          {systemOverviewLoading && (
            <div className="empty">Загрузка информации о системе...</div>
          )}

          {systemOverviewОшибка && (
            <div className="admin-message error">{systemOverviewОшибка}</div>
          )}

          {systemOverview && (
            <>
              <div className="admin-card">
                <div className="admin-card-head">
                  <ShieldCheck size={20} />
                  <b>Состояние системы</b>
                </div>
                <div className="admin-detail">
                  <span>API</span>
                  <b className={systemOverview.system_status.api === 'online' ? 'admin-status' : 'admin-error'}>
                    {systemOverview.system_status.api === 'online' ? 'Работает' : 'Не работает'}
                  </b>
                </div>
                <div className="admin-detail">
                  <span>Supabase</span>
                  <b className={systemOverview.system_status.supabase === 'connected' ? 'admin-status' : 'admin-error'}>
                    {systemOverview.system_status.supabase === 'connected' ? 'Подключено' : 'Ошибка'}
                  </b>
                </div>
                <div className="admin-detail">
                  <span>Видеохранилище</span>
                  <b className={systemOverview.system_status.storage === 'connected' ? 'admin-status' : 'admin-error'}>
                    {systemOverview.system_status.storage === 'connected' ? 'Подключено' : 'Ошибка'}
                  </b>
                </div>
              </div>

              <div className="admin-grid">
                <div className="admin-feature">
                  <Film size={24} />
                  <b>{systemOverview.totals.series}</b>
                  <span>Всего сериалов</span>
                </div>
                <div className="admin-feature">
                  <Play size={24} />
                  <b>{systemOverview.totals.эпизодов}</b>
                  <span>Всего эпизодов</span>
                </div>
                <div className="admin-feature">
                  <Users size={24} />
                  <b>{systemOverview.totals.administrators}</b>
                  <span>Администраторы</span>
                </div>
              </div>

              <div className="admin-list-heading">
                <h3>Последние действия</h3>
                <button
                  className="icon-btn"
                  onClick={() => void loadSystemOverview()}
                  disabled={systemOverviewLoading}
                  aria-label="Обновить состояние системы"
                >
                  <RefreshCw size={17} />
                </button>
              </div>

              {systemOverview.recent_activity.length === 0 ? (
                <div className="empty">Действий пока нет.</div>
              ) : (
                systemOverview.recent_activity.map(item => (
                  <div className="admin-person" key={item.id}>
                    <div className="admin-person-info">
                      <div className="admin-person-avatar">
                        <ShieldCheck size={19} />
                      </div>
                      <div>
                        <b>{item.action.replaceAll('_', ' ')}</b>
                        <span>ID администратора: {item.actor_telegram_id}</span>
                        <small>
                          {new Date(item.created_at).toLocaleString()}
                        </small>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          <div className="admin-note">
            <ShieldCheck size={18} />
            Этот раздел доступен только владельцу платформы. Информация доступна только для просмотра.
          </div>
        </section>
      );
    }

    if (adminSection === 'statistics' && adminInfo.role === 'owner') {
      return (
        <section className="profile admin-panel">
          <button className="icon-btn" onClick={() => setAdminSection('main')}>
            <ArrowLeft size={18} />
            Назад в админ-панель
          </button>
          <div className="admin-heading">
            <div className="admin-avatar"><Users size={32} /></div>
            <span className="eyebrow">АНАЛИТИКА ВЛАДЕЛЬЦА</span>
            <h2>Статистика</h2>
            <p>Активность платформы по данным просмотров</p>
          </div>
          {statisticsLoading && <div className="empty">Загрузка статистики...</div>}
          {statisticsОшибка && <div className="admin-message error">{statisticsОшибка}</div>}
          {platformStatistics && (
            <>
              <div className="admin-grid">
                <div className="admin-feature">
                  <Users size={24} />
                  <b>{platformStatistics.known_viewers}</b>
                  <span>Известные зрители</span>
                </div>
                <div className="admin-feature">
                  <Clock3 size={24} />
                  <b>{platformStatistics.active_viewers_7d}</b>
                  <span>Активные зрители · 7 дней</span>
                </div>
                <div className="admin-feature">
                  <Clock3 size={24} />
                  <b>{platformStatistics.active_viewers_30d}</b>
                  <span>Активные зрители · 30 дней</span>
                </div>
                <div className="admin-feature">
                  <Play size={24} />
                  <b>{platformStatistics.saved_watch_positions}</b>
                  <span>Сохранённые позиции просмотра</span>
                </div>
                <div className="admin-feature">
                  <Bookmark size={24} />
                  <b>{platformStatistics.favorites}</b>
                  <span>Избранное</span>
                </div>
                <div className="admin-feature">
                  <Play size={24} />
                  <b>{platformStatistics.total_play_events}</b>
                  <span>Всего запусков видео</span>
                </div>
                <div className="admin-feature">
                  <Users size={24} />
                  <b>{platformStatistics.unique_play_viewers}</b>
                  <span>Уникальные зрители</span>
                </div>
              </div>
              <div className="admin-list-heading">
                <h3>Самые просматриваемые эпизоды</h3>
              </div>
              {platformStatistics.top_эпизодов.length === 0 ? (
                <div className="empty">Запусков видео пока нет.</div>
              ) : platformStatistics.top_эпизодов.map((item, index) => (
                <div className="admin-person" key={`${item.series_id}-${item.episode_number}`}>
                  <div className="admin-person-info">
                    <div className="admin-person-avatar"><Play size={19} /></div>
                    <div>
                      <b>{index + 1}. {item.title}</b>
                      <span>Эпизод {item.episode_number}</span>
                      <small>{item.play_count} запусков</small>
                    </div>
                  </div>
                </div>
              ))}
              <div className="admin-list-heading">
                <h3>Популярные сериалы</h3>
                <button className="icon-btn" onClick={() => void loadPlatformStatistics()} disabled={statisticsLoading} aria-label="Refresh statistics">
                  <RefreshCw size={17} />
                </button>
              </div>
              {platformStatistics.top_series.length === 0 ? (
                <div className="empty">Данных о просмотрах пока нет.</div>
              ) : platformStatistics.top_series.map((item, index) => (
                <div className="admin-person" key={item.series_id}>
                  <div className="admin-person-info">
                    <div className="admin-person-avatar"><Film size={19} /></div>
                    <div>
                      <b>{index + 1}. {item.title}</b>
                      <span>{item.viewer_count} зрителей</span>
                      <small>{item.saved_positions} сохранённых позиций</small>
                    </div>
                  </div>
                </div>
              ))}
              <div className="admin-note">
                <ShieldCheck size={18} />
                Запуск учитывается, когда авторизованный зритель начинает смотреть эпизод. Повторное нажатие Play в рамках одной открытой сессии считается один раз.
              </div>
            </>
          )}
        </section>
      );
    }

    if (adminSection === 'эпизодов') {
      return (
        <AdminEpisodes
          role={adminInfo.role}
          apiRequest={apiRequest}
          onНазад={() => setAdminSection('main')}
        />
      );
    }

    const isOwner = adminInfo.role === 'owner';

    return (
      <section className="profile admin-panel">
        <button
          className="icon-btn"
          onClick={() => setTab('Profile')}
        >
          <ArrowLeft size={18} />
          Назад в профиль
        </button>

        <div className="admin-heading">
          <div className="admin-avatar">
            <ShieldCheck size={32} />
          </div>

          <span className="eyebrow">A.N. ENTERTAINMENT</span>
          <h2>MiniДрама Admin</h2>
          <p>{isOwner ? 'Панель управления владельца' : 'Рабочая панель администратора'}</p>
        </div>

        <div className="admin-card">
          <div className="admin-card-head">
            <ShieldCheck size={22} />
            <b>Доступ к аккаунту</b>
          </div>

          <div className="admin-detail">
            <span>Имя</span>
            <b>{adminInfo.name}</b>
          </div>

          <div className="admin-detail">
            <span>Telegram ID</span>
            <b>{adminInfo.id}</b>
          </div>

          <div className="admin-detail">
            <span>Роль</span>
            <b className="admin-role">{isOwner ? 'OWNER' : 'ADMIN'}</b>
          </div>

          <div className="admin-detail">
            <span>Статус</span>
            <b className="admin-status">Подтверждён</b>
          </div>
        </div>

        <h3 className="admin-section-title">Управление</h3>

        <div className="admin-grid">
          <button
            type="button"
            className="admin-feature admin-feature-button"
            onClick={openSeriesУправление}
          >
            <Film size={25} />
            <b>Сериалы</b>
            <span>Управление контентом</span>
            <small>Открыть раздел</small>
          </button>

          <button
            type="button"
            className="admin-feature admin-feature-button"
            onClick={() => setAdminSection('эпизодов')}
          >
            <Play size={25} />
            <b>Эпизоды</b>
            <span>Видео и субтитры</span>
            <small>Открыть раздел</small>
          </button>

          {isOwner && (
            <>
              <button
                type="button"
                className="admin-feature admin-feature-button"
                onClick={openStatistics}
              >
                <Users size={25} />
                <b>Статистика</b>
                <span>Зрители и активность контента</span>
                <small>Открыть статистику</small>
              </button>

              <button
                type="button"
                className="admin-feature admin-feature-button"
                onClick={openAdministrators}
              >
                <Users size={25} />
                <b>Администраторы</b>
                <span>Управление доступом</span>
                <small>Открыть раздел</small>
              </button>

              <button
                type="button"
                className="admin-feature admin-feature-button"
                onClick={openSystemSettings}
              >
                <Settings size={25} />
                <b>Настройки системы</b>
                <span>Обзор платформы и активность</span>
                <small>Открыть настройки</small>
              </button>
            </>
          )}
        </div>

        <div className="admin-card">
          <div className="admin-card-head">
            <ShieldCheck size={20} />
            <b>Ваши права</b>
          </div>

          {isOwner ? (
            <p className="muted">
              Полный доступ владельца. Вы можете управлять платформой,
              администраторами и настройками системы.
            </p>
          ) : (
            <div className="permission-list">
              {adminInfo.permissions.map(permission => (
                <div key={permission}>
                  <ShieldCheck size={15} />
                  {permission}
                </div>
              ))}
            </div>
          )}
        </div>

        {adminОшибка && <div className="empty">{adminОшибка}</div>}

        <button
          className="primary wide"
          onClick={refreshAdminStatus}
          disabled={adminChecking}
        >
          <RefreshCw size={16} />
          {adminChecking ? 'Проверка...' : 'Обновить доступ'}
        </button>
      </section>
    );
  };

  return (
    <div className="app">
      <header>
        <div className="brand">
          <div className="brand-mark">M</div>
          <div>
            <b>MINIDRAMA</b>
            <small>SHORT STORIES. BIG EMOTIONS.</small>
          </div>
        </div>

        <button className="icon-btn" aria-label="Language">
          <Globe2 size={19} />
        </button>
      </header>

      {tab === 'Admin' ? (
        renderAdminPanel()
      ) : tab === 'Profile' ? (
        <section className="profile">
          <div className="avatar">
            {(telegramUser?.first_name || 'G')[0]}
          </div>

          <h2>{telegramUser?.first_name || 'Guest viewer'}</h2>

          <p>
            {telegramUser?.username
              ? '@' + telegramUser.username
              : 'Your personal drama space'}
          </p>

          {authStatus === 'verified' && (
            <p className="muted">Telegram account verified</p>
          )}

          {authStatus === 'checking' && (
            <p className="muted">Verifying Telegram account...</p>
          )}

          {authStatus === 'error' && (
            <p className="muted">
              Telegram verification failed. Reopen MiniДрама through Telegram.
            </p>
          )}

          <div className="premium-card">
            <Crown />
            <div>
              <b>MiniДрама Premium</b>
              <span>
                Unlock every episode and enjoy uninterrupted stories.
              </span>
            </div>

            <button
              onClick={() =>
                alert('Payments will be connected in the next development stage.')
              }
            >
              Explore
            </button>
          </div>

          {adminChecking && (
            <p className="muted">Checking administrator access...</p>
          )}

          {adminInfo && (
            <div className="admin-entry">
              <div>
                <ShieldCheck size={24} />
                <div>
                  <b>Admin Panel</b>
                  <span>
                    {adminInfo.role === 'owner'
                      ? 'Owner access'
                      : 'Administrator access'}
                  </span>
                </div>
              </div>

              <button
                className="primary"
                onClick={() => {
                  setAdminSection('main');
                  setTab('Admin');
                }}
              >
                Open
              </button>
            </div>
          )}

          {adminОшибка && (
            <p className="muted">Admin error: {adminОшибка}</p>
          )}

          <p className="muted">Язык · English</p>
          <p className="muted">
            Watched эпизодов and account settings will appear here.
          </p>
        </section>
      ) : (
        <>
          <section className="hero">
            <div className="hero-copy">
              <span className="eyebrow">FEATURED SERIES · NEW</span>

              <h1>
                Stories that<br />
                keep you watching.
              </h1>

              <p>Discover bite-sized dramas from around the world.</p>

              <button
                className="primary"
                onClick={() => series[0] && open(series[0])}
              >
                <Play size={16} fill="currentColor" />
                Start watching
              </button>
            </div>

            {series[0]?.poster && <img src={series[0].poster} alt="" />}
          </section>

          <section className="content">
            <div className="section-head">
              <div>
                <span className="eyebrow">HANDPICKED FOR YOU</span>
                <h2>{tab === 'Favorites' ? 'Your watchlist' : 'Trending now'}</h2>
              </div>

              <span className="count">{shown.length} titles</span>
            </div>

            <div className="search">
              <Search size={17} />
              <input
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Search series"
              />
            </div>

            <div className="genres">
              {genres.map(g => (
                <button
                  key={g}
                  className={genre === g ? 'active' : ''}
                  onClick={() => setGenre(g)}
                >
                  {g}
                </button>
              ))}
            </div>

            {favoriteОшибка && <div className="empty">{favoriteОшибка}</div>}

            {loading && <div className="empty">Загрузка сериалов...</div>}

            {!loading && loadОшибка && (
              <div className="empty">
                Unable to load series.
                <p>{loadОшибка}</p>
              </div>
            )}

            {!loading && !loadОшибка && shown.length === 0 && (
              <div className="empty">
                {tab === 'Favorites'
                  ? favorites.length === 0
                    ? 'Your watchlist is empty.'
                    : 'No matching favorites found.'
                  : 'No series found.'}
              </div>
            )}

            {!loading && !loadОшибка && shown.length > 0 && (
              <div className="grid">
                {shown.map(s => (
                  <article
                    className="series"
                    key={s.id}
                    onClick={() => open(s)}
                  >
                    <div className="poster">
                      {s.poster ? (
                        <img src={s.poster} alt={s.title} />
                      ) : (
                        <div className="empty-poster">
                          <Play size={28} />
                          <span>MINIDRAMA</span>
                        </div>
                      )}

                      {s.premium && (
                        <span className="premium-tag">
                          <Crown size={11} />
                          PREMIUM
                        </span>
                      )}

                      <button
                        className="save"
                        aria-label={
                          favorites.includes(s.id)
                            ? 'Remove from favorites'
                            : 'Save to favorites'
                        }
                        disabled={favoriteBusy.includes(s.id)}
                        onClick={event => {
                          event.stopPropagation();
                          void toggleFav(s.id);
                        }}
                      >
                        <Bookmark
                          size={16}
                          fill={favorites.includes(s.id) ? 'currentColor' : 'none'}
                        />
                      </button>

                      <span className="ep-count">{s.эпизодов} эпизодов</span>
                    </div>

                    <div className="series-meta">
                      <b>{s.title}</b>
                      <span>
                        {s.genre}
                        {s.releaseYear ? ` · ${s.releaseYear}` : ''}
                        {s.country ? ` · ${s.country}` : ''}
                        {' · ★ '}
                        {s.rating}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <nav>
        {[
          { name: 'Home', icon: Home },
          { name: 'Discover', icon: Compass },
          { name: 'Favorites', icon: Bookmark },
          { name: 'Profile', icon: User }
        ].map(({ name, icon: Icon }) => (
          <button
            key={name}
            className={tab === name ? 'nav-active' : ''}
            onClick={() => {
              setTab(name === 'Discover' ? 'Home' : name);
              setAdminSection('main');
              setGenre('All');
              setQuery('');
              setFavoriteОшибка('');
            }}
          >
            <Icon size={20} />
            <span>{name}</span>
          </button>
        ))}
      </nav>

      {selected && (
        <div className="modal" onClick={closeSeries}>
          <div className="sheet" onClick={event => event.stopPropagation()}>
            <button className="close" onClick={closeSeries}>
              <X />
            </button>

            {selected.poster ? (
              <img
                className="detail-poster"
                src={selected.poster}
                alt={selected.title}
              />
            ) : (
              <div className="detail-poster empty-poster">
                <Play size={32} />
                <span>MINIDRAMA</span>
              </div>
            )}

            <div className="detail-body">
              <span className="eyebrow">
                {selected.genre.toUpperCase()}
                {' · '}
                {selected.эпизодов} EPISODES
              </span>

              <h2>{selected.title}</h2>
              <p>{selected.description}</p>

              <div className="series-info">
                <span>Audio: {selected.audioLanguage}</span>
                <span>Subtitles: {selected.subtitleLanguage}</span>
                {selected.ageRating && <span>{selected.ageRating}</span>}
                {selected.status && <span>{selected.status}</span>}
              </div>

              <div className="episode-row">
                <div>
                  <b>Эпизод {episode}</b>
                  <small>
                    <Clock3 size={12} />
                    {selected.minutes}
                  </small>
                </div>

                <span>
                  {selected.premium ? 'Премиум-сериал' : 'Free preview'}
                </span>
              </div>

              {episodeLoading && (
                <div className="empty">Loading episode...</div>
              )}

              <video
                ref={videoRef}
                key={`${selected.id}-${episode}-${videoUrl}`}
                className="video-player"
                src={videoUrl || undefined}
                controls
                запусковInline
                preload="metadata"
                onTimeUpdate={handleVideoProgress}
                onPlay={() => {
                  void recordVideoPlay();
                }}
                onPause={event => {
                  void saveWatchHistory(
                    selected.id,
                    episode,
                    event.currentTarget.currentTime
                  );
                }}
                onEnded={event => {
                  void saveWatchHistory(
                    selected.id,
                    episode,
                    event.currentTarget.currentTime
                  );
                }}
              >
                {subtitleUrl && (
                  <track
                    kind="subtitles"
                    src={subtitleUrl}
                    srcLang="en"
                    label="English"
                    default
                  />
                )}
              </video>

              <button
                className="primary wide"
                onClick={() => {
                  if (selected.premium) {
                    alert('Premium checkout will be enabled with Telegram Stars.');
                    return;
                  }

                  const video = videoRef.current;

                  if (video) {
                    if (
                      resumeReady &&
                      resumePosition > 0 &&
                      video.currentTime === 0
                    ) {
                      video.currentTime = resumePosition;
                    }

                    video.play().catch(error =>
                      console.error('Playback error:', error)
                    );
                  }
                }}
              >
                <Play size={16} fill="currentColor" />
                {selected.premium
                  ? 'Unlock episode'
                  : resumePosition > 0
                    ? 'Continue watching'
                    : 'Play episode'}
              </button>

              <div className="episode-list">
                {Array.from({ length: selected.эпизодов }, (_, index) => (
                  <button
                    className={episode === index + 1 ? 'ep-active' : ''}
                    key={index}
                    disabled={episodeLoading}
                    onClick={() => void loadEpisode(selected.id, index + 1)}
                  >
                    EP {index + 1}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
