
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowLeft,
  Film,
  Plus,
  Edit3,
  Save,
  Trash2,
  RefreshCw,
  Upload,
  X,
  Video,
  Volume2,
  ShieldCheck
} from 'lucide-react';
import { supabase } from './supabase';
import { parseIntroTiming } from './introTiming';

type ManagedSeries = {
  id: string;
  title: string;
  episodes_count?: number;
};

type Episode = {
  id: number;
  series_id: string;
  episode_number: number;
  season_number?: number | null;
  season_episode_number?: number | null;
  title: string;
  video_url: string;
  subtitle_url?: string;
  duration_seconds?: number | null;
  intro_start_seconds?: number | null;
  intro_end_seconds?: number | null;
};

type EpisodeForm = {
  episode_number: string;
  season_number: string;
  season_episode_number: string;
  title: string;
  video_url: string;
  subtitle_url: string;
  duration_seconds: string;
  intro_start_seconds: string;
  intro_end_seconds: string;
};

type Props = {
  role: 'owner' | 'admin';
  onBack: () => void;
  apiRequest: (path: string, options?: RequestInit) => Promise<any>;
  t: (key: string) => string;
};

const videoMimeTypes: Record<string, string> = {
  mp4: 'video/mp4', mov: 'video/quicktime',
  m4v: 'video/x-m4v', webm: 'video/webm'
};

function readVideoDuration(file: File): Promise<number | null> {
  return new Promise(resolve => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(file);
    let finished = false;
    const finish = (duration: number | null) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      resolve(duration);
    };
    const timer = window.setTimeout(() => finish(null), 4000);
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      const duration = Math.round(video.duration);
      finish(Number.isFinite(duration) && duration > 0 && duration <= 86400 ? duration : null);
    };
    video.onerror = () => finish(null);
    video.src = url;
  });
}

const emptyForm: EpisodeForm = {
  episode_number: '1',
  season_number: '1',
  season_episode_number: '1',
  title: '',
  video_url: '',
  subtitle_url: '',
  duration_seconds: '',
  intro_start_seconds: '',
  intro_end_seconds: ''
};

export default function AdminEpisodes({
  role,
  onBack,
  apiRequest,
  t
}: Props) {
  const isOwner = role === 'owner';

  const [series, setSeries] = useState<ManagedSeries[]>([]);
  const [seriesLoading, setSeriesLoading] = useState(true);
  const [selectedSeriesId, setSelectedSeriesId] = useState('');

  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [seasonSupport, setSeasonSupport] = useState(false);
  const [introSupport, setIntroSupport] = useState(false);

  const [form, setForm] = useState<EpisodeForm>({ ...emptyForm });
  const [editingId, setEditingId] = useState<number | null>(null);

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const saveInFlight = useRef(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [trackEpisodeId, setTrackEpisodeId] = useState<number | null>(null);
  const [trackLanguage, setTrackLanguage] = useState('en');
  const [trackFile, setTrackFile] = useState<File | null>(null);
  const [trackVideoUrl, setTrackVideoUrl] = useState('');
  const [trackSubtitleUrl, setTrackSubtitleUrl] = useState('');
  const [trackDefault, setTrackDefault] = useState(false);
  const [trackSaving, setTrackSaving] = useState(false);
  const [trackUploading, setTrackUploading] = useState(false);
  const [trackItems, setTrackItems] = useState<Array<{id:number;language_code:string;video_url:string;subtitle_url?:string|null;is_default:boolean}>>([]);
  const [trackLoading, setTrackLoading] = useState(false);

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const busy = loading || uploading || episodesLoading || deletingId !== null || trackSaving || trackUploading || trackLoading;
  const clearVideoFile = () => {
    setVideoFile(null);
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  const getNextEpisodeNumber = (items: Episode[] = episodes) =>
    Math.max(0, ...items.map(item => item.episode_number)) + 1;
  const getSeason = (item: Episode) => item.season_number || 1;
  const getSeasonEpisode = (item: Episode) => item.season_episode_number || item.episode_number;
  const getNextSeasonEpisode = (season: number, items: Episode[] = episodes) => {
    const used = new Set(items.filter(item => getSeason(item) === season).map(getSeasonEpisode));
    let next = 1;
    while (used.has(next)) next++;
    return next;
  };

  useEffect(() => {
    let active = true;

    const loadSeries = async () => {
      setSeriesLoading(true);
      setError('');

      try {
        const result = await apiRequest('/admin/series');

        if (!active) return;

        const items = (result.series || []) as ManagedSeries[];
        setSeries(items);

        if (items.length > 0) {
          setSelectedSeriesId(items[0].id);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load series.'
          );
        }
      } finally {
        if (active) setSeriesLoading(false);
      }
    };

    void loadSeries();

    return () => {
      active = false;
    };
  }, []);

  const loadEpisodes = async (seriesId: string) => {
    if (!seriesId) {
      setEpisodes([]);
      return [] as Episode[];
    }

    setEpisodesLoading(true);
    setSeasonSupport(false);
    setIntroSupport(false);
    setError('');

    try {
      const result = await apiRequest(
        `/admin/series/${encodeURIComponent(seriesId)}/episodes`
      );

      const items = (result.episodes || []) as Episode[];

      setEpisodes(items);
      setSeasonSupport(result.season_support === true);
      setIntroSupport(result.intro_support === true);

      setForm(current =>
        editingId === null
          ? {
              ...current,
              episode_number: String(getNextEpisodeNumber(items)),
              season_episode_number: String(getNextSeasonEpisode(Number(current.season_number), items))
            }
          : current
      );
      return items;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load episodes.'
      );

      setEpisodes([]);
      return null;
    } finally {
      setEpisodesLoading(false);
    }
  };

  useEffect(() => {
    if (selectedSeriesId) {
      void loadEpisodes(selectedSeriesId);
    } else {
      setEpisodes([]);
    }
  }, [selectedSeriesId]);

  const updateField = (
    field: keyof EpisodeForm,
    value: string
  ) => {
    setForm(current => ({
      ...current,
      [field]: value
    }));
  };

  const resetForm = () => {
    setEditingId(null);

    setForm({
      ...emptyForm,
      episode_number: String(getNextEpisodeNumber()),
      season_episode_number: String(getNextSeasonEpisode(1))
    });

    clearVideoFile();
    setError('');
    setMessage('');
  };

  const startEdit = (item: Episode) => {
    setEditingId(item.id);

    setForm({
      episode_number: String(item.episode_number),
      season_number: String(getSeason(item)),
      season_episode_number: String(getSeasonEpisode(item)),
      title: item.title || '',
      video_url: item.video_url || '',
      subtitle_url: item.subtitle_url || '',
      duration_seconds:
        item.duration_seconds != null
          ? String(item.duration_seconds)
          : '',
      intro_start_seconds: item.intro_start_seconds == null ? '' : String(item.intro_start_seconds),
      intro_end_seconds: item.intro_end_seconds == null ? '' : String(item.intro_end_seconds)
    });

    clearVideoFile();
    setError('');
    setMessage('');

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  const uploadVideo = async (file: File, seriesId: string, episodeNumber: number): Promise<string> => {
    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    const contentType = videoMimeTypes[extension];
    if (!contentType || file.size === 0) {
      throw new Error('Supported video formats: MP4, MOV, M4V and WEBM. The file must not be empty.');
    }

    const signed = await apiRequest('/admin/uploads/sign', {
      method: 'POST',
      body: JSON.stringify({
        series_id: seriesId,
        episode_number: episodeNumber,
        file_name: file.name,
        content_type: contentType
      })
    });

    if (!signed.path || !signed.token || !signed.bucket) {
      throw new Error('The server did not return upload details.');
    }

    const { error: uploadError } = await supabase.storage
      .from(signed.bucket)
      .uploadToSignedUrl(signed.path, signed.token, file, { contentType, upsert: true });

    if (uploadError) throw new Error(uploadError.message || 'Video upload failed.');

    const { data } = supabase.storage.from(signed.bucket).getPublicUrl(signed.path);
    if (!data?.publicUrl) throw new Error('Video uploaded, but its public URL could not be created.');
    return data.publicUrl;
  };

  const loadAudioTracks = async (episodeId: number) => {
    setTrackEpisodeId(episodeId);
    setTrackLoading(true);
    setError('');
    try {
      const result = await apiRequest(`/episodes/${episodeId}/audio-tracks`);
      setTrackItems(Array.isArray(result.audio_tracks) ? result.audio_tracks : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load audio tracks.');
      setTrackItems([]);
    } finally {
      setTrackLoading(false);
    }
  };

  const uploadAudioTrack = async () => {
    if (!trackFile || !selectedSeriesId || trackEpisodeId === null) {
      setError('Choose an audio-language video file first.');
      return;
    }
    const extension = trackFile.name.split('.').pop()?.toLowerCase() || '';
    const mimeByExtension: Record<string,string> = {
      mp4:'video/mp4', mov:'video/quicktime', m4v:'video/x-m4v', webm:'video/webm'
    };
    const contentType = mimeByExtension[extension];
    if (!contentType) {
      setError('Supported video formats: MP4, MOV, M4V and WEBM.');
      return;
    }
    const episode = episodes.find(item => item.id === trackEpisodeId);
    if (!episode) {
      setError('Episode not found.');
      return;
    }
    setTrackUploading(true);
    setError('');
    setMessage('');
    try {
      const signed = await apiRequest('/admin/uploads/sign', {
        method:'POST',
        body:JSON.stringify({
          series_id:selectedSeriesId,
          episode_number:episode.episode_number,
          file_name:trackFile.name,
          content_type:contentType
        })
      });
      const {error:uploadError} = await supabase.storage.from(signed.bucket).uploadToSignedUrl(
        signed.path, signed.token, trackFile, {contentType,upsert:true}
      );
      if (uploadError) throw uploadError;
      const {data} = supabase.storage.from(signed.bucket).getPublicUrl(signed.path);
      if (!data?.publicUrl) throw new Error('Video uploaded, but its public URL could not be created.');
      setTrackVideoUrl(data.publicUrl);
      setTrackFile(null);
      setMessage('Audio-language video uploaded. Save the track to apply it.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Audio-language video upload failed.');
    } finally {
      setTrackUploading(false);
    }
  };

  const saveAudioTrack = async () => {
    if (trackEpisodeId === null || !trackVideoUrl.trim()) {
      setError('Upload a video or enter its URL first.');
      return;
    }
    setTrackSaving(true);
    setError('');
    setMessage('');
    try {
      await apiRequest(`/admin/episodes/${trackEpisodeId}/audio-tracks`, {
        method:'POST',
        body:JSON.stringify({
          language_code:trackLanguage,
          video_url:trackVideoUrl.trim(),
          subtitle_url:trackSubtitleUrl.trim(),
          is_default:trackDefault
        })
      });
      setMessage('Audio language saved successfully.');
      setTrackFile(null);
      setTrackVideoUrl('');
      setTrackSubtitleUrl('');
      await loadAudioTracks(trackEpisodeId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save audio language.');
    } finally {
      setTrackSaving(false);
    }
  };

  const deleteAudioTrack = async (languageCode: string) => {
    if (trackEpisodeId === null || !window.confirm(`Delete ${languageCode.toUpperCase()} audio track?`)) return;
    setError('');
    setMessage('');
    try {
      await apiRequest(`/admin/episodes/${trackEpisodeId}/audio-tracks/${languageCode}`, {method:'DELETE'});
      setMessage('Audio track deleted.');
      await loadAudioTracks(trackEpisodeId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete audio track.');
    }
  };

  const saveEpisode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saveInFlight.current || busy) return;
    if (!seasonSupport) { setError(t('seasonUnavailable')); return; }

    if (!selectedSeriesId) {
      setError('Select a series first.');
      return;
    }

    const episodeNumber = Number(form.episode_number);
    const seasonNumber = Number(form.season_number);
    const localNumber = Number(form.season_episode_number);
    let duration = form.duration_seconds.trim() ? Number(form.duration_seconds) : null;
    const title = form.title.trim() || `${t('episodeLabel')} ${localNumber}`;
    let videoUrl = form.video_url.trim();

    if (!Number.isInteger(episodeNumber) || episodeNumber < 1 || episodeNumber > 10000) {
      setError('Episode number must be between 1 and 10000.');
      return;
    }
    if (!Number.isInteger(seasonNumber) || seasonNumber < 1 || seasonNumber > 10000 || !Number.isInteger(localNumber) || localNumber < 1 || localNumber > 10000) {
      setError('Invalid season or season episode number.');
      return;
    }
    if (episodes.some(item => getSeason(item) === seasonNumber && getSeasonEpisode(item) === localNumber && item.id !== editingId)) {
      setError('This season episode number already exists.');
      return;
    }
    if (!videoFile && !videoUrl) {
      setError('Add a video URL or choose a video file.');
      return;
    }
    if (duration !== null && (!Number.isInteger(duration) || duration < 0 || duration > 86400)) {
      setError('Duration must be between 0 and 86400 seconds.');
      return;
    }

    if (introSupport && !parseIntroTiming(form.intro_start_seconds, form.intro_end_seconds, duration)) {
      setError(t('introError')); return;
    }
    saveInFlight.current = true;
    setLoading(true);
    setError('');
    setMessage('');

    try {
      if (videoFile) {
        setUploading(true);
        if (duration === null) {
          duration = await readVideoDuration(videoFile);
          if (duration !== null) updateField('duration_seconds', String(duration));
        }
        if (introSupport && !parseIntroTiming(form.intro_start_seconds, form.intro_end_seconds, duration)) {
          throw new Error(t('introError'));
        }
        videoUrl = await uploadVideo(videoFile, selectedSeriesId, episodeNumber);
        // Keep the uploaded URL if saving the episode fails, so retry does not upload twice.
        updateField('video_url', videoUrl);
        clearVideoFile();
        setUploading(false);
      }

      const intro = parseIntroTiming(form.intro_start_seconds, form.intro_end_seconds, duration);
      const payload = {
        episode_number: episodeNumber,
        season_number: seasonNumber,
        season_episode_number: localNumber,
        title,
        video_url: videoUrl,
        subtitle_url: form.subtitle_url.trim(),
        duration_seconds: duration,
        ...(introSupport && intro ? intro : {})
      };

      const result = editingId !== null
        ? await apiRequest(`/admin/episodes/${editingId}`, {
            method: 'PUT', body: JSON.stringify(payload)
          })
        : await apiRequest('/admin/episodes', {
            method: 'POST', body: JSON.stringify({ ...payload, series_id: selectedSeriesId })
          });

      setMessage(editingId !== null ? 'Episode updated successfully.' : 'Episode created successfully.');
      setEditingId(null);
      clearVideoFile();
      const refreshed = await loadEpisodes(selectedSeriesId);
      const fallback = episodes.filter(item => item.id !== editingId);
      if (result?.episode) fallback.push(result.episode);
      else fallback.push({id: editingId ?? -1, series_id: selectedSeriesId, ...payload});
      if (!refreshed) setEpisodes(fallback);
      setForm({
        ...emptyForm,
        episode_number: String(getNextEpisodeNumber(refreshed ?? fallback)),
        season_number: String(seasonNumber),
        season_episode_number: String(getNextSeasonEpisode(seasonNumber, refreshed ?? fallback))
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload or save episode.');
    } finally {
      saveInFlight.current = false;
      setUploading(false);
      setLoading(false);
    }
  };

  const deleteEpisode = async (item: Episode) => {
    if (!isOwner) return;

    const confirmed = window.confirm(
      `Delete season ${getSeason(item)}, episode ${getSeasonEpisode(item)}: "${item.title}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(item.id);
    setError('');
    setMessage('');

    try {
      await apiRequest(`/admin/episodes/${item.id}`, {
        method: 'DELETE'
      });

      setMessage('Episode deleted.');

      if (editingId === item.id) {
        setEditingId(null);
      }

      await loadEpisodes(selectedSeriesId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to delete episode.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="profile admin-panel">
      <button
        className="icon-btn"
        onClick={onBack}
        disabled={busy}
      >
        <ArrowLeft size={18} />
        Back to Admin Panel
      </button>

      <div className="admin-heading">
        <div className="admin-avatar">
          <Video size={32} />
        </div>

        <span className="eyebrow">
          A.N. ENTERTAINMENT
        </span>

        <h2>{t('episodesManagement')}</h2>

        <p>
          {t('episodeIntro')}
        </p>
      </div>

      <div className="admin-card">
        <div className="admin-card-head">
          <Film size={21} />
          <b>{t('selectSeries')}</b>
        </div>

        {seriesLoading ? (
          <div className="empty">
            {t('loadingSeriesShort')}
          </div>
        ) : series.length === 0 ? (
          <div className="empty">
            {t('noSeriesCreate')}
          </div>
        ) : (
          <select
            className="admin-select"
            value={selectedSeriesId}
            disabled={busy}
            onChange={event => {
              setTrackEpisodeId(null);
              setTrackItems([]);
              setTrackFile(null);
              setTrackVideoUrl('');
              setTrackSubtitleUrl('');
              setTrackDefault(false);
              setEpisodes([]);
              setSelectedSeriesId(event.target.value);
              resetForm();
            }}
          >
            {series.map(item => (
              <option
                key={item.id}
                value={item.id}
              >
                {item.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {selectedSeriesId && (
        <>
          <div className="admin-card">
            <div className="admin-card-head">
              {editingId !== null
                ? <Edit3 size={21} />
                : <Plus size={21} />}

              <b>
                {editingId !== null
                  ? t('editEpisodeLabel')
                  : t('addEpisodeLabel')}
              </b>
            </div>

            <form
              className="admin-form"
              onSubmit={saveEpisode}
            >
              <label>{t('videoFile')}</label>
              <label className="admin-upload-row" style={{cursor: busy ? 'default' : 'pointer', border: '1px dashed currentColor', borderRadius: 12, padding: 14}}>
                <Upload size={20} />
                <span>{videoFile ? videoFile.name : t('uploadVideoLabel')}</span>
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/quicktime,video/x-m4v,video/webm,.mp4,.mov,.m4v,.webm"
                  disabled={busy}
                  aria-label={t('uploadVideoLabel')}
                  style={{width: '1px', height: '1px', opacity: 0, position: 'absolute'}}
                  onChange={event => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    const ext = file.name.split('.').pop()?.toLowerCase() || '';
                    if (!videoMimeTypes[ext] || file.size === 0) {
                      clearVideoFile();
                      setError('Supported video formats: MP4, MOV, M4V and WEBM.');
                      return;
                    }
                    setVideoFile(file);
                    setError('');
                    setMessage('');
                    updateField('duration_seconds', '');
                  }}
                />
              </label>
              {videoFile && (
                <div className="admin-upload-row">
                  <span>{(videoFile.size / 1024 / 1024).toFixed(1)} MB</span>
                  <button type="button" className="icon-btn" disabled={busy} onClick={clearVideoFile} aria-label={t('remove')}><X size={16}/></button>
                </div>
              )}
              {!videoFile && form.video_url && <div className="admin-message success">{t('videoAdded')}</div>}

              <label>{t('seasonLabel')} *</label>
              <input type="number" min="1" max="10000" value={form.season_number} disabled={busy}
                onChange={event => {
                  const value = event.target.value;
                  const season = Number(value);
                  setForm(current => ({ ...current, season_number: value,
                    season_episode_number: Number.isInteger(season) && season > 0 ? String(getNextSeasonEpisode(season)) : current.season_episode_number
                  }));
                }} required />
              <label>{t('seasonEpisodeNumber')} *</label>
              <input type="number" min="1" max="10000" value={form.season_episode_number}
                disabled={busy} onChange={event => updateField('season_episode_number', event.target.value)} required />

              <label>{t('episodeTitle')}</label>
              <input value={form.title} disabled={busy}
                onChange={event => updateField('title', event.target.value)}
                placeholder={`${t('episodeLabel')} ${form.season_episode_number}`} maxLength={200} />

              <details>
                <summary style={{cursor: 'pointer', marginBottom: 10}}>{t('videoLink')} / {t('subtitleLink')} / {t('durationSeconds')}</summary>
                <div className="admin-form">
                  <label>{t('videoLink')}</label>
                  <input type="url" value={form.video_url} disabled={busy || !!videoFile}
                    onChange={event => updateField('video_url', event.target.value)} placeholder="https://..." />
                  <label>{t('subtitleLink')} (VTT)</label>
                  <input type="url" value={form.subtitle_url} disabled={busy}
                    onChange={event => updateField('subtitle_url', event.target.value)} placeholder="https://..." />
                  <label>{t('durationSeconds')}</label>
                  <input type="number" min="0" max="86400" value={form.duration_seconds} disabled={busy}
                    onChange={event => updateField('duration_seconds', event.target.value)} placeholder="120" />
                </div>
              </details>

              {introSupport && <details open={!!(form.intro_start_seconds || form.intro_end_seconds)}>
                <summary style={{cursor: 'pointer', marginBottom: 10}}>{t('skipIntro')}</summary>
                <div className="admin-form">
                  <p className="muted">{t('introHint')}</p>
                  <label>{t('introStart')}</label>
                  <input type="number" min="0" max="86399" step="1" value={form.intro_start_seconds} disabled={busy} onChange={event => updateField('intro_start_seconds', event.target.value)} placeholder="0" />
                  <label>{t('introEnd')}</label>
                  <input type="number" min="1" max="86399" step="1" value={form.intro_end_seconds} disabled={busy} onChange={event => updateField('intro_end_seconds', event.target.value)} placeholder="90" />
                </div>
              </details>}
              {!episodesLoading && !seasonSupport && <div className="admin-message error">{t('seasonUnavailable')}</div>}
              <button className="primary wide" type="submit" disabled={busy || !seasonSupport || (!videoFile && !form.video_url.trim())}>
                {uploading ? <RefreshCw size={17} /> : <Save size={17} />}
                {uploading ? t('uploading') : loading ? t('savingEpisode') :
                  editingId !== null ? t('saveEpisodeChanges') : t('createEpisode')}
              </button>
              {uploading && <progress aria-label={t('uploading')} style={{width: '100%'}} />}

              {editingId !== null && (
                <button
                  className="icon-btn"
                  type="button"
                  onClick={resetForm}
                  disabled={busy}
                >
                  {t('cancelEditingEpisode')}
                </button>
              )}
            </form>
          </div>

          {message && (
            <div className="admin-message success">
              {message}
            </div>
          )}

          {error && (
            <div className="admin-message error">
              {error}
            </div>
          )}

          <div className="admin-list-heading">
            <h3>{t('episodesList')}</h3>

            <button
              className="icon-btn"
              onClick={() =>
                void loadEpisodes(selectedSeriesId)
              }
              disabled={busy}
              aria-label={t('refresh')}
            >
              <RefreshCw size={17} />
            </button>
          </div>

          {episodesLoading && (
            <div className="empty">
              {t('loadingEpisodes')}
            </div>
          )}

          {!episodesLoading && episodes.length === 0 && (
            <div className="empty">
              {t('noEpisodes')}
            </div>
          )}

          {trackEpisodeId !== null && (
            <div className="admin-card audio-track-admin">
              <div className="admin-card-head">
                <Video size={20} />
                <b>Аудиодорожки: {(() => { const item = episodes.find(row => row.id === trackEpisodeId); return item ? `${t('seasonLabel')} ${getSeason(item)} · ${t('episodeLabel')} ${getSeasonEpisode(item)}` : ''; })()}</b>
              </div>
              {trackLoading ? <div className="empty">Загрузка языков...</div> : (
                <>
                  {trackItems.length > 0 && (
                    <div className="audio-track-admin-list">
                      {trackItems.map(track => (
                        <div className="admin-person" key={track.id}>
                          <div className="admin-person-info">
                            <div className="admin-person-avatar"><Video size={17} /></div>
                            <div>
                              <b>{({ru:'Русский',en:'English',fr:'Français',es:'Español'} as Record<string,string>)[track.language_code] || track.language_code}</b>
                              <small>{track.is_default ? 'Основная дорожка' : 'Дополнительная дорожка'}</small>
                            </div>
                          </div>
                          <button type="button" className="admin-delete" disabled={busy} onClick={() => void deleteAudioTrack(track.language_code)}><Trash2 size={16}/></button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="admin-form">
                    <label>Язык озвучки</label>
                    <select className="admin-select" value={trackLanguage} disabled={busy} onChange={event => setTrackLanguage(event.target.value)}>
                      <option value="ru">Русский</option><option value="en">English</option><option value="fr">Français</option><option value="es">Español</option>
                    </select>
                    <label>Видеофайл озвучки</label>
                    <input type="file" accept="video/mp4,video/quicktime,video/x-m4v,video/webm,.mp4,.mov,.m4v,.webm" disabled={busy} onChange={event => setTrackFile(event.target.files?.[0] || null)} />
                    {trackFile && <div className="admin-upload-row"><span>{trackFile.name}</span><button type="button" className="secondary-button" onClick={() => void uploadAudioTrack()} disabled={busy}>{trackUploading ? <RefreshCw size={15}/> : <Upload size={15}/>} {trackUploading ? 'Загрузка...' : 'Загрузить видео'}</button></div>}
                    <label>Или ссылка на видео</label>
                    <input type="url" value={trackVideoUrl} disabled={busy} onChange={event => setTrackVideoUrl(event.target.value)} placeholder="https://..." />
                    <label>Ссылка на субтитры (VTT), если есть</label>
                    <input type="url" value={trackSubtitleUrl} disabled={busy} onChange={event => setTrackSubtitleUrl(event.target.value)} placeholder="https://..." />
                    <label className="audio-default-toggle"><input type="checkbox" checked={trackDefault} disabled={busy} onChange={event => setTrackDefault(event.target.checked)}/> Использовать как основную озвучку</label>
                    <button type="button" className="primary wide" onClick={() => void saveAudioTrack()} disabled={busy || !trackVideoUrl.trim()}><Save size={16}/>{trackSaving ? 'Сохранение...' : 'Сохранить озвучку'}</button>
                  </div>
                </>
              )}
              <button type="button" className="icon-btn" disabled={busy} onClick={() => {setTrackEpisodeId(null);setTrackItems([]);}}>Закрыть</button>
            </div>
          )}

          {!episodesLoading &&
            [...episodes].sort((a,b) => getSeason(a)-getSeason(b) || getSeasonEpisode(a)-getSeasonEpisode(b)).map(item => (
              <div
                className="admin-person"
                key={item.id}
              >
                <div className="admin-person-info">
                  <div className="admin-person-avatar">
                    <Video size={19} />
                  </div>

                  <div>
                    <b>
                      {t('seasonLabel')} {getSeason(item)} · {t('episodeLabel')} {getSeasonEpisode(item)}: {item.title}
                    </b>

                    <span>
                      {item.duration_seconds
                        ? `${Math.floor(item.duration_seconds / 60)} min`
                        : t('durationMissing')}
                    </span>

                    <small>
                      {item.video_url
                        ? t('videoAdded')
                        : t('videoMissing')}

                      {item.subtitle_url
                        ? ` · ${t('subtitlesAdded')}`
                        : ` · ${t('noSubtitles')}`}
                    </small>
                  </div>
                </div>

                <div className="admin-series-actions">
                  <button
                    className="icon-btn"
                    title="Управление озвучками"
                    aria-label={`Audio languages for episode ${item.episode_number}`}
                    disabled={busy}
                    onClick={() => void loadAudioTracks(item.id)}
                  >
                    <Volume2 size={17}/>
                  </button>
                  <button
                    className="icon-btn"
                    aria-label={`${t('editEpisode')} ${item.episode_number}`}
                    disabled={busy}
                    onClick={() => startEdit(item)}
                  >
                    <Edit3 size={17} />
                  </button>

                  {isOwner && (
                    <button
                      className="admin-delete"
                      aria-label={`${t('deleteEpisode')} ${item.episode_number}`}
                      disabled={busy}
                      onClick={() =>
                        void deleteEpisode(item)
                      }
                    >
                      {deletingId === item.id
                        ? <RefreshCw size={17} />
                        : <Trash2 size={17} />}
                    </button>
                  )}
                </div>
              </div>
            ))}
        </>
      )}

      <div className="admin-note">
        <ShieldCheck size={18} />
        {t('episodePermissions')}
      </div>
    </section>
  );
}
