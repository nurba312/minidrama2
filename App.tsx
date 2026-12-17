
import { useEffect, useMemo, useRef, useState } from 'react';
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
  Globe2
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
  const [resumeSeconds, setResumeSeconds] = useState(0);

  const [telegramUser, setTelegramUser] =
    useState<TelegramUser | null>(null);

  const [authStatus, setAuthStatus] =
    useState<AuthStatus>('checking');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastSavedRef = useRef<Record<string, number>>({});

  const getInitData = () =>
    window.Telegram?.WebApp?.initData || '';

  const authHeaders = () => {
    const initData = getInitData();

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
          throw new Error(`Telegram verification failed: ${response.status}`);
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

  // LOAD FAVORITES
  useEffect(() => {
    if (authStatus !== 'verified') return;

    let active = true;

    const loadFavorites = async () => {
      try {
        const response = await fetch(`${API_URL}/favorites`, {
          headers: authHeaders()
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.detail || 'Unable to load favorites');
        }

        if (!active) return;

        setFavorites(result.favorites || []);
        setFavoriteError('');
      } catch (error) {
        console.error('Favorites loading error:', error);

        if (active) {
          setFavoriteError(
            error instanceof Error
              ? error.message
              : 'Unable to load favorites.'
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
        setSeries(
          data.map((item: any) => ({
            id: item.id,
            title: item.title || 'Untitled',
            genre: item.genre || 'Drama',
            episodes: item.episodes_count || 1,
            minutes: '1–3 min',
            rating: item.rating != null ? String(item.rating) : 'New',
            description: item.description || '',
            poster: item.poster_url || '',
            premium: item.is_premium ?? false,
            audioLanguage: item.audio_language || 'Russian',
            subtitleLanguage: item.subtitle_language || 'English',
            releaseYear: item.release_year ?? null,
            status: item.status || 'Unknown',
            country: item.country || '',
            ageRating: item.age_rating || ''
          }))
        );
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

  // SAVE OR REMOVE FAVORITE
  const toggleFav = async (id: string) => {
    if (authStatus !== 'verified') {
      setFavoriteError(
        'Open MiniDrama through Telegram to save favorites.'
      );
      return;
    }

    if (favoriteBusy.includes(id)) return;

    const wasFavorite = favorites.includes(id);

    setFavoriteBusy(current => [...current, id]);
    setFavoriteError('');

    try {
      const response = await fetch(
        wasFavorite
          ? `${API_URL}/favorites/${encodeURIComponent(id)}`
          : `${API_URL}/favorites`,
        {
          method: wasFavorite ? 'DELETE' : 'POST',
          headers: authHeaders(),
          ...(wasFavorite
            ? {}
            : {
                body: JSON.stringify({ series_id: id })
              })
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || 'Unable to save favorite');
      }

      setFavorites(current =>
        wasFavorite
          ? current.filter(item => item !== id)
          : current.includes(id)
            ? current
            : [...current, id]
      );
    } catch (error) {
      console.error('Favorite error:', error);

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

  // SAVE WATCH PROGRESS
  const saveWatchProgress = async (
    seriesId: string,
    episodeNumber: number,
    seconds: number
  ) => {
    if (authStatus !== 'verified' || seconds < 1) return;

    try {
      const response = await fetch(`${API_URL}/watch-history`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          series_id: seriesId,
          episode_number: episodeNumber,
          progress_seconds: Math.floor(seconds)
        })
      });

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.detail || 'Watch history save failed');
      }

      console.log('Watch progress saved:', seconds);
    } catch (error) {
      console.error('Watch history save error:', error);
    }
  };

  // LOAD WATCH PROGRESS
  const loadWatchProgress = async (
    seriesId: string,
    episodeNumber: number
  ) => {
    if (authStatus !== 'verified') {
      setResumeSeconds(0);
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/watch-history/${encodeURIComponent(seriesId)}/${episodeNumber}`,
        {
          headers: authHeaders()
        }
      );

      if (!response.ok) {
        setResumeSeconds(0);
        return;
      }

      const result = await response.json();
      setResumeSeconds(Number(result.progress_seconds) || 0);
    } catch (error) {
      console.error('Watch history loading error:', error);
      setResumeSeconds(0);
    }
  };

  // LOAD EPISODE
  const loadEpisode = async (
    seriesId: string,
    episodeNumber: number
  ) => {
    setEpisodeLoading(true);
    setVideoUrl('');
    setSubtitleUrl('');
    setResumeSeconds(0);

    const { data, error } = await supabase
      .from('episodes')
      .select('video_url, subtitle_url')
      .eq('series_id', seriesId)
      .eq('episode_number', episodeNumber)
      .single();

    if (error) {
      console.error('Episode loading error:', error);
      setEpisodeLoading(false);
      return;
    }

    setVideoUrl(data.video_url || '');
    setSubtitleUrl(data.subtitle_url || '');
    setEpisode(episodeNumber);

    await loadWatchProgress(seriesId, episodeNumber);

    setEpisodeLoading(false);
  };

  // OPEN SERIES
  const open = async (s: Series) => {
    setSelected(s);
    setEpisode(1);
    setVideoUrl('');
    setSubtitleUrl('');
    setResumeSeconds(0);

    await loadEpisode(s.id, 1);
  };

  // CLOSE SERIES
  const closeSeries = () => {
    const video = videoRef.current;

    if (selected && video && video.currentTime > 0) {
      void saveWatchProgress(
        selected.id,
        episode,
        video.currentTime
      );
    }

    video?.pause();
    videoRef.current = null;

    setSelected(null);
    setVideoUrl('');
    setSubtitleUrl('');
    setEpisodeLoading(false);
    setResumeSeconds(0);
  };

  // RESTORE LAST PLAYBACK POSITION
  const restorePlaybackPosition = () => {
    const video = videoRef.current;

    if (!video || resumeSeconds <= 0) return;

    const duration = Number.isFinite(video.duration)
      ? video.duration
      : resumeSeconds + 1;

    if (resumeSeconds < duration - 5) {
      video.currentTime = resumeSeconds;
    }

    setResumeSeconds(0);
  };

  // FILTER CATALOG
  const shown = useMemo(
    () =>
      series.filter(s =>
        (tab !== 'Favorites' || favorites.includes(s.id)) &&
        (genre === 'All' || s.genre === genre) &&
        s.title.toLowerCase().includes(query.toLowerCase())
      ),
    [series, tab, genre, query, favorites]
  );

  return (
    <div className="app">

      {/* HEADER */}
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

      {/* PROFILE */}
      {tab === 'Profile' ? (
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
              Telegram verification failed. Reopen MiniDrama through Telegram.
            </p>
          )}

          <div className="premium-card">
            <Crown />
            <div>
              <b>MiniDrama Premium</b>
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

          <p className="muted">Language · English</p>
          <p className="muted">
            Your watch history is saved automatically when you watch episodes.
          </p>
        </section>
      ) : (
        <>
          {/* HERO */}
          <section className="hero">
            <div className="hero-copy">
              <span className="eyebrow">FEATURED SERIES · NEW</span>

              <h1>
                Stories that
                <br />
                keep you watching.
              </h1>

              <p>
                Discover bite-sized dramas from around the world.
              </p>

              <button
                className="primary"
                onClick={() => series[0] && open(series[0])}
              >
                <Play size={16} fill="currentColor" />
                Start watching
              </button>
            </div>

            {series[0]?.poster && (
              <img src={series[0].poster} alt="" />
            )}
          </section>

          {/* CATALOG */}
          <section className="content">
            <div className="section-head">
              <div>
                <span className="eyebrow">HANDPICKED FOR YOU</span>
                <h2>
                  {tab === 'Favorites' ? 'Your watchlist' : 'Trending now'}
                </h2>
              </div>

              <span className="count">{shown.length} titles</span>
            </div>

            {/* SEARCH */}
            <div className="search">
              <Search size={17} />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search series"
              />
            </div>

            {/* GENRES */}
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
              <div className="empty">{favoriteError}</div>
            )}

            {loading && (
              <div className="empty">Loading series...</div>
            )}

            {!loading && loadError && (
              <div className="empty">
                Unable to load series.
                <p>{loadError}</p>
              </div>
            )}

            {!loading && !loadError && shown.length === 0 && (
              <div className="empty">
                {tab === 'Favorites'
                  ? favorites.length === 0
                    ? 'Your watchlist is empty.'
                    : 'No matching favorites found.'
                  : 'No series found.'}
              </div>
            )}

            {!loading && !loadError && shown.length > 0 && (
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
                        onClick={e => {
                          e.stopPropagation();
                          void toggleFav(s.id);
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

      {/* BOTTOM NAVIGATION */}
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

      {/* SERIES DETAILS */}
      {selected && (
        <div className="modal" onClick={closeSeries}>
          <div
            className="sheet"
            onClick={e => e.stopPropagation()}
          >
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
                {selected.episodes} EPISODES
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
                  <b>Episode {episode}</b>
                  <small>
                    <Clock3 size={12} />
                    {selected.minutes}
                  </small>
                </div>

                <span>
                  {selected.premium ? 'Premium series' : 'Free preview'}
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
                playsInline
                preload="metadata"
                onLoadedMetadata={restorePlaybackPosition}
                onTimeUpdate={e => {
                  const currentVideo = e.currentTarget;
                  const seconds = currentVideo.currentTime;
                  const key = `${selected.id}-${episode}`;
                  const now = Date.now();
                  const lastSaved = lastSavedRef.current[key] || 0;

                  if (seconds > 0 && now - lastSaved >= 10000) {
                    lastSavedRef.current[key] = now;

                    void saveWatchProgress(
                      selected.id,
                      episode,
                      seconds
                    );
                  }
                }}
                onPause={e => {
                  const seconds = e.currentTarget.currentTime;

                  if (seconds > 0) {
                    void saveWatchProgress(
                      selected.id,
                      episode,
                      seconds
                    );
                  }
                }}
                onEnded={e => {
                  void saveWatchProgress(
                    selected.id,
                    episode,
                    e.currentTarget.duration || e.currentTarget.currentTime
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

              {resumeSeconds > 0 && (
                <p className="muted">
                  Your previous position will be restored.
                </p>
              )}

              <button
                className="primary wide"
                onClick={() => {
                  if (selected.premium) {
                    alert(
                      'Premium checkout will be enabled with Telegram Stars.'
                    );
                    return;
                  }

                  videoRef.current?.play().catch(error =>
                    console.error('Playback error:', error)
                  );
                }}
              >
                <Play size={16} fill="currentColor" />
                {selected.premium ? 'Unlock episode' : 'Play episode'}
              </button>

              <div className="episode-list">
                {Array.from(
                  { length: selected.episodes },
                  (_, i) => (
                    <button
                      className={episode === i + 1 ? 'ep-active' : ''}
                      key={i}
                      disabled={episodeLoading}
                      onClick={() =>
                        void loadEpisode(selected.id, i + 1)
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
