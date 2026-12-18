
import {
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import type { SyntheticEvent } from 'react';
import { supabase } from './supabase';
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
  Trash2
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
  episodes: number;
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

type AuthStatus = 'checking' | 'verified' | 'guest' | 'error';

export default function App() {
  const [genres, setGenres] = useState<string[]>(['All']);
  const [tab, setTab] = useState('Home');
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('All');

  const [selected, setSelected] = useState<Series | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoriteBusy, setFavoriteBusy] = useState<string[]>([]);
  const [favoriteError, setFavoriteError] = useState('');

  const [episode, setEpisode] = useState(1);
  const [series, setSeries] = useState<Series[]>([]);
  const [loadError, setLoadError] = useState('');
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

  // TELEGRAM AUTH

  const [telegramUser, setTelegramUser] =
    useState<TelegramUser | null>(null);

  const [authStatus, setAuthStatus] =
    useState<AuthStatus>('checking');

  // ADMIN ACCESS

  const [adminInfo, setAdminInfo] =
    useState<AdminInfo | null>(null);

  const [adminChecking, setAdminChecking] = useState(false);
  const [adminError, setAdminError] = useState('');

  // ADMINISTRATOR MANAGEMENT

  const [adminSection, setAdminSection] = useState<
    'main' | 'administrators'
  >('main');

  const [administrators, setAdministrators] =
    useState<Administrator[]>([]);

  const [administratorsLoading, setAdministratorsLoading] =
    useState(false);

  const [administratorError, setAdministratorError] =
    useState('');

  const [newAdminId, setNewAdminId] = useState('');
  const [newAdminName, setNewAdminName] = useState('');

  const [addingAdmin, setAddingAdmin] = useState(false);
  const [removingAdminId, setRemovingAdminId] = useState('');

  const [adminFormMessage, setAdminFormMessage] = useState('');

  // API HELPER

  const getTelegramHeaders = () => {
    const initData = window.Telegram?.WebApp?.initData;

    if (!initData) {
      throw new Error('Telegram session missing. Reopen MiniDrama.');
    }

    return {
      Authorization: `tma ${initData}`,
      'Content-Type': 'application/json'
    };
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
          headers: {
            Authorization: `tma ${initData}`
          }
        });

        if (!response.ok) {
          throw new Error(
            `Telegram verification failed: ${response.status}`
          );
        }

        const result = await response.json();

        if (!result.ok || !result.user?.id) {
          throw new Error('Invalid server response');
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
      setAdminError('');
      return;
    }

    let active = true;

    const checkAdmin = async () => {
      setAdminChecking(true);
      setAdminError('');

      try {
        const headers = getTelegramHeaders();

        const response = await fetch(`${API_URL}/admin/me`, {
          headers
        });

        if (response.status === 403) {
          if (active) setAdminInfo(null);
          return;
        }

        if (!response.ok) {
          const result = await response.json().catch(() => ({}));

          throw new Error(
            result.detail || 'Unable to verify administrator access'
          );
        }

        const result = await response.json();

        if (
          !result.ok ||
          !result.admin ||
          !['owner', 'admin'].includes(result.admin.role)
        ) {
          throw new Error('Invalid administrator response');
        }

        if (!active) return;

        setAdminInfo(result.admin);
        setAdminError('');
      } catch (error) {
        console.error('Admin verification error:', error);

        if (active) {
          setAdminInfo(null);
          setAdminError(
            error instanceof Error
              ? error.message
              : 'Unable to verify administrator access'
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
        const headers = getTelegramHeaders();

        const response = await fetch(`${API_URL}/favorites`, {
          headers
        });

        if (!response.ok) {
          const result = await response.json();

          throw new Error(
            result.detail || 'Unable to load favorites'
          );
        }

        const result = await response.json();

        if (!active) return;

        setFavorites(result.favorites || []);
        setFavoriteError('');
      } catch (error) {
        console.error('Favorites loading error:', error);

        if (active) {
          setFavoriteError(
            'Unable to load favorites. Please try again.'
          );
        }
      }
    };

    loadFavorites();

    return () => {
      active = false;
    };
  }, [authStatus]);

  // LOAD SERIES

  useEffect(() => {
    let active = true;

    const loadSeries = async () => {
      setLoading(true);
      setLoadError('');

      const { data, error } = await supabase
        .from('series')
        .select('*');

      if (!active) return;

      if (error) {
        console.error('Supabase series error:', error);
        setLoadError(error.message);
        setLoading(false);
        return;
      }

      if (data) {
        setSeries(data.map((item: any) => ({
          id: item.id,
          title: item.title || 'Untitled',
          genre: item.genre || 'Drama',
          episodes: item.episodes_count || 1,
          minutes: '1–3 min',
          rating: item.rating != null
            ? String(item.rating)
            : 'New',
          description: item.description || '',
          poster: item.poster_url || '',
          premium: item.is_premium ?? false,
          audioLanguage: item.audio_language || 'Russian',
          subtitleLanguage: item.subtitle_language || 'English',
          releaseYear: item.release_year ?? null,
          status: item.status || 'Unknown',
          country: item.country || '',
          ageRating: item.age_rating || ''
        })));
      }

      setLoading(false);
    };

    loadSeries();

    return () => {
      active = false;
    };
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

      if (data) {
        const uniqueGenres = [
          ...new Set(
            data
              .map((item: any) => item.genre?.trim())
              .filter(Boolean)
          )
        ].sort((a, b) => a.localeCompare(b));

        setGenres(['All', ...uniqueGenres]);
      }
    };

    loadGenres();

    return () => {
      active = false;
    };
  }, []);

  // REFRESH ADMIN STATUS

  const refreshAdminStatus = async () => {
    setAdminChecking(true);
    setAdminError('');

    try {
      const response = await fetch(`${API_URL}/admin/me`, {
        headers: getTelegramHeaders()
      });

      if (response.status === 403) {
        setAdminInfo(null);
        setAdminError('Administrator access denied.');
        return;
      }

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));

        throw new Error(
          result.detail || 'Unable to verify administrator access'
        );
      }

      const result = await response.json();

      if (
        !result.ok ||
        !result.admin ||
        !['owner', 'admin'].includes(result.admin.role)
      ) {
        throw new Error('Invalid administrator response');
      }

      setAdminInfo(result.admin);
      setAdminError('');
    } catch (error) {
      console.error('Admin refresh error:', error);

      setAdminError(
        error instanceof Error
          ? error.message
          : 'Unable to verify administrator access'
      );
    } finally {
      setAdminChecking(false);
    }
  };

  // LOAD ADMINISTRATORS

  const loadAdministrators = async () => {
    if (adminInfo?.role !== 'owner') return;

    setAdministratorsLoading(true);
    setAdministratorError('');
    setAdminFormMessage('');

    try {
      const response = await fetch(
        `${API_URL}/admin/administrators`,
        {
          headers: getTelegramHeaders()
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.detail || 'Unable to load administrators'
        );
      }

      setAdministrators(result.administrators || []);
    } catch (error) {
      console.error('Administrator loading error:', error);

      setAdministratorError(
        error instanceof Error
          ? error.message
          : 'Unable to load administrators'
      );
    } finally {
      setAdministratorsLoading(false);
    }
  };

  // OPEN ADMINISTRATORS

  const openAdministrators = () => {
    if (adminInfo?.role !== 'owner') return;

    setAdminSection('administrators');
    setAdminFormMessage('');
    setAdministratorError('');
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
      setAdministratorError('Telegram ID must contain digits only.');
      return;
    }

    if (!displayName) {
      setAdministratorError('Enter the administrator name.');
      return;
    }

    setAddingAdmin(true);
    setAdministratorError('');
    setAdminFormMessage('');

    try {
      const response = await fetch(
        `${API_URL}/admin/administrators`,
        {
          method: 'POST',
          headers: getTelegramHeaders(),
          body: JSON.stringify({
            telegram_id: telegramId,
            display_name: displayName
          })
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.detail || 'Unable to add administrator'
        );
      }

      setNewAdminId('');
      setNewAdminName('');
      setAdminFormMessage('Administrator successfully added.');

      await loadAdministrators();
    } catch (error) {
      console.error('Administrator creation error:', error);

      setAdministratorError(
        error instanceof Error
          ? error.message
          : 'Unable to add administrator'
      );
    } finally {
      setAddingAdmin(false);
    }
  };

  // REMOVE ADMINISTRATOR

  const removeAdministrator = async (
    administrator: Administrator
  ) => {
    if (adminInfo?.role !== 'owner') return;

    const confirmed = window.confirm(
      `Revoke administrator access for ${administrator.display_name} (${administrator.telegram_id})?`
    );

    if (!confirmed) return;

    setRemovingAdminId(administrator.telegram_id);
    setAdministratorError('');
    setAdminFormMessage('');

    try {
      const response = await fetch(
        `${API_URL}/admin/administrators/${encodeURIComponent(
          administrator.telegram_id
        )}`,
        {
          method: 'DELETE',
          headers: getTelegramHeaders()
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.detail || 'Unable to remove administrator'
        );
      }

      setAdminFormMessage('Administrator access revoked.');

      await loadAdministrators();
    } catch (error) {
      console.error('Administrator deletion error:', error);

      setAdministratorError(
        error instanceof Error
          ? error.message
          : 'Unable to remove administrator'
      );
    } finally {
      setRemovingAdminId('');
    }
  };

  // SAVE OR REMOVE FAVORITE

  const toggleFav = async (id: string) => {
    if (authStatus !== 'verified') {
      setFavoriteError(
        'Please open MiniDrama through Telegram to save favorites.'
      );
      return;
    }

    if (favoriteBusy.includes(id)) return;

    const wasFavorite = favorites.includes(id);

    setFavorites(current =>
      wasFavorite
        ? current.filter(item => item !== id)
        : current.includes(id)
          ? current
          : [...current, id]
    );

    setFavoriteBusy(current => [...current, id]);
    setFavoriteError('');

    try {
      const headers = getTelegramHeaders();

      const response = await fetch(
        wasFavorite
          ? `${API_URL}/favorites/${encodeURIComponent(id)}`
          : `${API_URL}/favorites`,
        {
          method: wasFavorite ? 'DELETE' : 'POST',
          headers,
          ...(wasFavorite
            ? {}
            : {
                body: JSON.stringify({ series_id: id })
              })
        }
      );

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));

        throw new Error(
          result.detail || 'Unable to save favorite'
        );
      }
    } catch (error) {
      console.error('Favorite error:', error);

      setFavorites(current =>
        wasFavorite
          ? current.includes(id)
            ? current
            : [...current, id]
          : current.filter(item => item !== id)
      );

      setFavoriteError(
        error instanceof Error
          ? error.message
          : 'Unable to save favorite.'
      );
    } finally {
      setFavoriteBusy(current =>
        current.filter(item => item !== id)
      );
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
      const headers = getTelegramHeaders();

      const response = await fetch(
        `${API_URL}/watch-history/${encodeURIComponent(seriesId)}/${episodeNumber}`,
        { headers }
      );

      if (!response.ok) {
        throw new Error('Unable to load watch history');
      }

      const result = await response.json();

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
    if (authStatus !== 'verified') return;
    if (savingProgress.current) return;

    const seconds = Math.max(
      0,
      Math.floor(progressSeconds)
    );

    if (seconds <= 0) return;
    if (seconds <= lastSavedProgress.current) return;

    savingProgress.current = true;

    try {
      const headers = getTelegramHeaders();

      const response = await fetch(`${API_URL}/watch-history`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          series_id: seriesId,
          episode_number: episodeNumber,
          progress_seconds: seconds
        })
      });

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));

        throw new Error(
          result.detail || 'Unable to save watch history'
        );
      }

      lastSavedProgress.current = seconds;
    } catch (error) {
      console.error('Watch history saving error:', error);
    } finally {
      savingProgress.current = false;
    }
  };

  // VIDEO PROGRESS

  const handleVideoProgress = (
    event: SyntheticEvent<HTMLVideoElement>
  ) => {
    if (!selected || !resumeReady) return;

    const currentSeconds = Math.floor(
      event.currentTarget.currentTime
    );

    if (
      currentSeconds - lastSavedProgress.current >= 5
    ) {
      saveWatchHistory(
        selected.id,
        episode,
        currentSeconds
      );
    }
  };

  // RESTORE VIDEO POSITION

  useEffect(() => {
    if (
      !resumeReady ||
      !videoUrl ||
      resumePosition <= 0
    ) {
      return;
    }

    const video = videoRef.current;

    if (!video) return;

    const restore = () => {
      if (
        Number.isFinite(video.duration) &&
        video.duration > resumePosition
      ) {
        video.currentTime = Math.min(
          resumePosition,
          Math.max(0, video.duration - 0.25)
        );
      }
    };

    if (video.readyState >= 1) {
      restore();
    } else {
      video.addEventListener(
        'loadedmetadata',
        restore,
        { once: true }
      );
    }

    return () => {
      video.removeEventListener(
        'loadedmetadata',
        restore
      );
    };
  }, [
    resumeReady,
    resumePosition,
    videoUrl,
    episode
  ]);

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

  const loadEpisode = async (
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
      .from('episodes')
      .select('video_url, subtitle_url')
      .eq('series_id', seriesId)
      .eq('episode_number', episodeNumber)
      .single();

    if (error) {
      console.error('Episode loading error:', error);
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
      .from('episodes')
      .select('video_url, subtitle_url')
      .eq('series_id', s.id)
      .eq('episode_number', 1)
      .single();

    if (error) {
      console.error('Episode loading error:', error);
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
      saveWatchHistory(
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
        Back to Admin Panel
      </button>

      <div className="admin-heading">
        <div className="admin-avatar">
          <Users size={32} />
        </div>

        <span className="eyebrow">
          A.N. ENTERTAINMENT
        </span>

        <h2>Administrators</h2>

        <p>Manage access to MiniDrama</p>
      </div>

      <div className="admin-card">
        <div className="admin-card-head">
          <Plus size={21} />
          <b>Add administrator</b>
        </div>

        <form
          className="admin-form"
          onSubmit={createAdministrator}
        >
          <label htmlFor="new-admin-id">
            Telegram ID
          </label>

          <input
            id="new-admin-id"
            type="text"
            inputMode="numeric"
            value={newAdminId}
            onChange={event => setNewAdminId(event.target.value)}
            placeholder="Enter Telegram ID"
            required
          />

          <label htmlFor="new-admin-name">
            Display name
          </label>

          <input
            id="new-admin-name"
            type="text"
            value={newAdminName}
            onChange={event => setNewAdminName(event.target.value)}
            placeholder="Enter administrator name"
            maxLength={80}
            required
          />

          <button
            className="primary wide"
            type="submit"
            disabled={addingAdmin}
          >
            <Plus size={17} />
            {addingAdmin ? 'Adding...' : 'Add administrator'}
          </button>
        </form>
      </div>

      {adminFormMessage && (
        <div className="admin-message success">
          {adminFormMessage}
        </div>
      )}

      {administratorError && (
        <div className="admin-message error">
          {administratorError}
        </div>
      )}

      <div className="admin-list-heading">
        <h3>Current administrators</h3>

        <button
          className="icon-btn"
          onClick={loadAdministrators}
          disabled={administratorsLoading}
          aria-label="Refresh administrators"
        >
          <RefreshCw size={17} />
        </button>
      </div>

      {administratorsLoading && (
        <div className="empty">
          Loading administrators...
        </div>
      )}

      {!administratorsLoading &&
        administrators.length === 0 &&
        !administratorError && (
          <div className="empty">
            No administrators found.
          </div>
        )}

      {!administratorsLoading &&
        administrators.map(administrator => (
          <div
            className="admin-person"
            key={administrator.telegram_id}
          >
            <div className="admin-person-info">
              <div className="admin-person-avatar">
                <User size={20} />
              </div>

              <div>
                <b>{administrator.display_name}</b>

                <span>
                  ID: {administrator.telegram_id}
                </span>

                <small>
                  Added:{' '}
                  {administrator.created_at
                    ? new Date(
                        administrator.created_at
                      ).toLocaleDateString()
                    : 'Unknown'}
                </small>
              </div>
            </div>

            <button
              className="admin-delete"
              aria-label={`Remove ${administrator.display_name}`}
              disabled={
                removingAdminId === administrator.telegram_id
              }
              onClick={() =>
                removeAdministrator(administrator)
              }
            >
              {removingAdminId === administrator.telegram_id
                ? <RefreshCw size={17} />
                : <Trash2 size={17} />}
            </button>
          </div>
        ))}

      <div className="admin-note">
        <ShieldCheck size={18} />
        Only the owner can add or remove administrators.
        The owner account cannot be removed here.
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
            Back
          </button>

          <div className="admin-card">
            <Shield size={36} />
            <h2>Administrator access required</h2>
            <p>
              Your Telegram account does not have administrator
              permissions.
            </p>
          </div>
        </section>
      );
    }

    if (
      adminInfo.role === 'owner' &&
      adminSection === 'administrators'
    ) {
      return renderAdministrators();
    }

    const isOwner = adminInfo.role === 'owner';

    return (
      <section className="profile admin-panel">
        <button
          className="icon-btn"
          onClick={() => setTab('Profile')}
        >
          <ArrowLeft size={18} />
          Back to profile
        </button>

        <div className="admin-heading">
          <div className="admin-avatar">
            <ShieldCheck size={32} />
          </div>

          <span className="eyebrow">
            A.N. ENTERTAINMENT
          </span>

          <h2>MiniDrama Admin</h2>

          <p>
            {isOwner
              ? 'Owner control panel'
              : 'Administrator workspace'}
          </p>
        </div>

        <div className="admin-card">
          <div className="admin-card-head">
            <ShieldCheck size={22} />
            <b>Account access</b>
          </div>

          <div className="admin-detail">
            <span>Name</span>
            <b>{adminInfo.name}</b>
          </div>

          <div className="admin-detail">
            <span>Telegram ID</span>
            <b>{adminInfo.id}</b>
          </div>

          <div className="admin-detail">
            <span>Role</span>
            <b className="admin-role">
              {isOwner ? 'OWNER' : 'ADMIN'}
            </b>
          </div>

          <div className="admin-detail">
            <span>Status</span>
            <b className="admin-status">Verified</b>
          </div>
        </div>

        <h3 className="admin-section-title">
          Management
        </h3>

        <div className="admin-grid">
          <div className="admin-feature">
            <Film size={25} />
            <b>Series</b>
            <span>Content management</span>
            <small>Coming soon</small>
          </div>

          <div className="admin-feature">
            <Play size={25} />
            <b>Episodes</b>
            <span>Videos and subtitles</span>
            <small>Coming soon</small>
          </div>

          {isOwner && (
            <>
              <button
                type="button"
                className="admin-feature admin-feature-button"
                onClick={openAdministrators}
              >
                <Users size={25} />
                <b>Administrators</b>
                <span>Manage admin access</span>
                <small>Open management</small>
              </button>

              <div className="admin-feature">
                <Settings size={25} />
                <b>System settings</b>
                <span>Owner controls</span>
                <small>Coming soon</small>
              </div>
            </>
          )}
        </div>

        <div className="admin-card">
          <div className="admin-card-head">
            <ShieldCheck size={20} />
            <b>Your permissions</b>
          </div>

          {isOwner ? (
            <p className="muted">
              Full owner access. You can manage the platform,
              administrators and system settings.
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

        {adminError && (
          <div className="empty">{adminError}</div>
        )}

        <button
          className="primary wide"
          onClick={refreshAdminStatus}
          disabled={adminChecking}
        >
          <RefreshCw size={16} />
          {adminChecking
            ? 'Checking...'
            : 'Refresh access'}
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

        <button
          className="icon-btn"
          aria-label="Language"
        >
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

          <h2>
            {telegramUser?.first_name || 'Guest viewer'}
          </h2>

          <p>
            {telegramUser?.username
              ? '@' + telegramUser.username
              : 'Your personal drama space'}
          </p>

          {authStatus === 'verified' && (
            <p className="muted">
              Telegram account verified
            </p>
          )}

          {authStatus === 'checking' && (
            <p className="muted">
              Verifying Telegram account...
            </p>
          )}

          {authStatus === 'error' && (
            <p className="muted">
              Telegram verification failed.
              Reopen MiniDrama through Telegram.
            </p>
          )}

          <div className="premium-card">
            <Crown />

            <div>
              <b>MiniDrama Premium</b>
              <span>
                Unlock every episode and enjoy
                uninterrupted stories.
              </span>
            </div>

            <button
              onClick={() =>
                alert(
                  'Payments will be connected in the next development stage.'
                )
              }
            >
              Explore
            </button>
          </div>

          {adminChecking && (
            <p className="muted">
              Checking administrator access...
            </p>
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

          {adminError && (
            <p className="muted">
              Admin error: {adminError}
            </p>
          )}

          <p className="muted">Language · English</p>

          <p className="muted">
            Watched episodes and account settings
            will appear here.
          </p>
        </section>
      ) : (
        <>
          <section className="hero">
            <div className="hero-copy">
              <span className="eyebrow">
                FEATURED SERIES · NEW
              </span>

              <h1>
                Stories that<br />
                keep you watching.
              </h1>

              <p>
                Discover bite-sized dramas from around the world.
              </p>

              <button
                className="primary"
                onClick={() =>
                  series[0] && open(series[0])
                }
              >
                <Play size={16} fill="currentColor" />
                Start watching
              </button>
            </div>

            {series[0]?.poster && (
              <img src={series[0].poster} alt="" />
            )}
          </section>

          <section className="content">
            <div className="section-head">
              <div>
                <span className="eyebrow">
                  HANDPICKED FOR YOU
                </span>

                <h2>
                  {tab === 'Favorites'
                    ? 'Your watchlist'
                    : 'Trending now'}
                </h2>
              </div>

              <span className="count">
                {shown.length} titles
              </span>
            </div>

            <div className="search">
              <Search size={17} />

              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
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

            {favoriteError && (
              <div className="empty">
                {favoriteError}
              </div>
            )}

            {loading && (
              <div className="empty">
                Loading series...
              </div>
            )}

            {!loading && loadError && (
              <div className="empty">
                Unable to load series.
                <p>{loadError}</p>
              </div>
            )}

            {!loading &&
              !loadError &&
              shown.length === 0 && (
                <div className="empty">
                  {tab === 'Favorites'
                    ? favorites.length === 0
                      ? 'Your watchlist is empty.'
                      : 'No matching favorites found.'
                    : 'No series found.'}
                </div>
              )}

            {!loading &&
              !loadError &&
              shown.length > 0 && (
                <div className="grid">
                  {shown.map(s => (
                    <article
                      className="series"
                      key={s.id}
                      onClick={() => open(s)}
                    >
                      <div className="poster">
                        {s.poster ? (
                          <img
                            src={s.poster}
                            alt={s.title}
                          />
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
                          onClick={e => {
                            e.stopPropagation();
                            toggleFav(s.id);
                          }}
                        >
                          <Bookmark
                            size={16}
                            fill={
                              favorites.includes(s.id)
                                ? 'currentColor'
                                : 'none'
                            }
                          />
                        </button>

                        <span className="ep-count">
                          {s.episodes} episodes
                        </span>
                      </div>

                      <div className="series-meta">
                        <b>{s.title}</b>

                        <span>
                          {s.genre}
                          {s.releaseYear
                            ? ` · ${s.releaseYear}`
                            : ''}
                          {s.country
                            ? ` · ${s.country}`
                            : ''}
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
              setTab(
                name === 'Discover' ? 'Home' : name
              );

              setAdminSection('main');
              setGenre('All');
              setQuery('');
              setFavoriteError('');
            }}
          >
            <Icon size={20} />
            <span>{name}</span>
          </button>
        ))}
      </nav>

      {selected && (
        <div className="modal" onClick={closeSeries}>
          <div
            className="sheet"
            onClick={e => e.stopPropagation()}
          >
            <button
              className="close"
              onClick={closeSeries}
            >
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
                {selected.episodes} EPISODES
              </span>

              <h2>{selected.title}</h2>
              <p>{selected.description}</p>

              <div className="series-info">
                <span>
                  Audio: {selected.audioLanguage}
                </span>

                <span>
                  Subtitles: {selected.subtitleLanguage}
                </span>

                {selected.ageRating && (
                  <span>{selected.ageRating}</span>
                )}

                {selected.status && (
                  <span>{selected.status}</span>
                )}
              </div>

              <div className="episode-row">
                <div>
                  <b>Episode {episode}</b>

                  <small>
                    <Clock3 size={12} />
                    {selected.minutes}
                  </small>
                </div>

                <span>
                  {selected.premium
                    ? 'Premium series'
                    : 'Free preview'}
                </span>
              </div>

              {episodeLoading && (
                <div className="empty">
                  Loading episode...
                </div>
              )}

              <video
                ref={videoRef}
                key={`${selected.id}-${episode}-${videoUrl}`}
                className="video-player"
                src={videoUrl || undefined}
                controls
                playsInline
                preload="metadata"
                onTimeUpdate={handleVideoProgress}
                onPause={e => {
                  saveWatchHistory(
                    selected.id,
                    episode,
                    e.currentTarget.currentTime
                  );
                }}
                onEnded={e => {
                  saveWatchHistory(
                    selected.id,
                    episode,
                    e.currentTarget.currentTime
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
                    alert(
                      'Premium checkout will be enabled with Telegram Stars.'
                    );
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
                      console.error(
                        'Playback error:',
                        error
                      )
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
                {Array.from(
                  { length: selected.episodes },
                  (_, i) => (
                    <button
                      className={
                        episode === i + 1
                          ? 'ep-active'
                          : ''
                      }
                      key={i}
                      disabled={episodeLoading}
                      onClick={() =>
                        loadEpisode(selected.id, i + 1)
                      }
                    >
                      EP {i + 1}
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
