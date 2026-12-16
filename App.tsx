import { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import { Home, Compass, Bookmark, User, Search, Play, ChevronLeft, Crown, Clock3, X, Globe2 } from 'lucide-react';

declare global { interface Window { Telegram?: { WebApp?: any } } }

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

const [genres, setGenres] = useState<string[]>([
  'All',
  'Romance',
  'Drama',
  'Thriller',
  'Comedy',
  'Fantasy'
]);
export default function App(){
 const [tab,setTab]=useState('Home'),
[query,setQuery]=useState(''),
[genre,setGenre]=useState('All'),
[selected,setSelected]=useState<Series|null>(null),
[favorites,setFavorites]=useState<string[]>([]),
[episode,setEpisode]=useState(1),
[series,setSeries]=useState<Series[]>([]);
const [loadError,setLoadError]=useState('');
const [videoUrl,setVideoUrl]=useState('');
const [subtitleUrl,setSubtitleUrl]=useState('');
useEffect(() => {
  const loadSeries = async () => {
    const { data, error } = await supabase
  .from('series')
  .select('*');

console.log('SUPABASE DATA:', data);
console.log('SUPABASE ERROR:', error);
   if (error) {
  console.error('Supabase error:', error);
  setLoadError(error.message);
  return;
}

    if (data) {
  console.log('Получено записей:', data.length);
  console.log('Данные:', data);


  setSeries(data.map((item: any) => ({
  id: item.id,
  title: item.title,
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
})));

}
  };

  loadSeries();
}, []);
useEffect(() => {
  const loadGenres = async () => {
    const { data, error } = await supabase
      .from('series')
      .select('genre');

    if (error) {
      console.error('Genres loading error:', error);
      return;
    }

    if (data) {
      const uniqueGenres = [
        ...new Set(
          data
            .map((item: any) => item.genre)
            .filter(Boolean)
        )
      ];

      setGenres(['All', ...uniqueGenres]);
    }
  };

  loadGenres();
}, []);
 const tg=window.Telegram?.WebApp;
 try { tg?.ready(); tg?.expand(); } catch {}
 const user=tg?.initDataUnsafe?.user;
 const shown=useMemo(
  () => series.filter(s =>
    (tab !== 'Favorites' || favorites.includes(s.id)) &&
    (genre === 'All' || s.genre === genre) &&
    s.title.toLowerCase().includes(query.toLowerCase())
  ),
  [series, tab, genre, query, favorites]
);
 const toggleFav=(id:string)=>setFavorites(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
const loadEpisode = async (seriesId:string, episodeNumber:number) => {
  setVideoUrl('');

  const { data, error } = await supabase
    .from('episodes')
    .select('video_url, subtitle_url')
    .eq('series_id', seriesId)
    .eq('episode_number', episodeNumber)
    .single();

  if (error) {
    console.error('Episode loading error:', error);
    return;
  }

  setVideoUrl(data.video_url || '');
  setSubtitleUrl(data.subtitle_url || '');
  setEpisode(episodeNumber);
};
 const open=async (s:Series)=>{
  setSelected(s);
  setEpisode(1);
  setVideoUrl('');

  const { data, error } = await supabase
    .from('episodes')
    .select('video_url, subtitle_url')
    .eq('series_id', s.id)
    .eq('episode_number', 1)
    .single();

  if (error) {
    console.error('Episode loading error:', error);
    return;
  }

  setVideoUrl(data.video_url || '');
  setSubtitleUrl(data.subtitle_url || '');
};
 return <div className="app">
  <header><div className="brand"><div className="brand-mark">M</div><div><b>MINIDRAMA</b><small>SHORT STORIES. BIG EMOTIONS.</small></div></div><button className="icon-btn" aria-label="Language"><Globe2 size={19}/></button></header>
  {tab==='Profile'?<section className="profile"><div className="avatar">{(user?.first_name||'G')[0]}</div><h2>{user?.first_name||'Guest viewer'}</h2><p>{user?.username?'@'+user.username:'Your personal drama space'}</p><div className="premium-card"><Crown/><div><b>MiniDrama Premium</b><span>Unlock every episode and enjoy uninterrupted stories.</span></div><button onClick={()=>alert('Payments will be connected in the next development stage.')}>Explore</button></div><p className="muted">Language · English</p><p className="muted">Watched episodes and account settings will appear here.</p></section>
  :<><section className="hero"><div className="hero-copy"><span className="eyebrow">FEATURED SERIES · NEW</span><h1>Stories that<br/>keep you watching.</h1><p>Discover bite-sized dramas from around the world.</p><button className="primary" onClick={()=>series[0] && open(series[0])} >< Play size={16} fill="currentColor"/> Start watching</button></div><img src={series[0]?.poster || ''} /></section>
   <section className="content"><div className="section-head"><div><span className="eyebrow">HANDPICKED FOR YOU</span><h2>{tab==='Favorites'?'Your watchlist':'Trending now'}</h2></div><span className="count">{shown.length} titles</span></div>
    <div className="search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search series"/></div>
    <div className="genres">{genres.map(g=><button key={g} className={genre===g?'active':''} onClick={()=>setGenre(g)}>{g}</button>)}</div>
    <div className="grid">{shown.map(s=><article className="series" key={s.id} onClick={()=>open(s)}><div className="poster"><img src={s.poster}/>{s.premium&&<span className="premium-tag"><Crown size={11}/> PREMIUM</span>}<button className="save" onClick={e=>{e.stopPropagation();toggleFav(s.id)}}><Bookmark size={16} fill={favorites.includes(s.id)?'currentColor':'none'}/></button><span className="ep-count">{s.episodes} episodes</span></div><div className="series-meta"><b>{s.title}</b><span>
  {s.genre}
  {s.releaseYear ? ` · ${s.releaseYear}` : ''}
  {s.country ? ` · ${s.country}` : ''}
  {' · ★ '}{s.rating}
</span></div></article>)}</div>
   </section></>}
  <nav>{[{name:'Home',icon:Home},{name:'Discover',icon:Compass},{name:'Favorites',icon:Bookmark},{name:'Profile',icon:User}].map(({name,icon:Icon})=><button key={name} className={tab===name?'nav-active':''} onClick={()=>{setTab(name==='Discover'?'Home':name);setGenre('All')}}><Icon size={20}/><span>{name}</span></button>)}</nav>
  {selected&&<div className="modal" onClick={()=>setSelected(null)}><div className="sheet" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setSelected(null)}><X/></button><img className="detail-poster" src={selected.poster}/><div className="detail-body"><span className="eyebrow">{selected.genre.toUpperCase()} · {selected.episodes} EPISODES</span><h2>{selected.title}</h2><p>{selected.description}</p>
<div className="series-info">
  <span>Audio: {selected.audioLanguage}</span>
  <span>Subtitles: {selected.subtitleLanguage}</span>
  {selected.ageRating && <span>{selected.ageRating}</span>}
  {selected.status && <span>{selected.status}</span>}
</div><div className="episode-row"><div><b>Episode {episode}</b><small><Clock3 size={12}/> {selected.minutes}</small></div><span>{selected.premium?'Premium series':'Free preview'}</span></div>
<video
  className="video-player"
  src={videoUrl}
  controls
  playsInline
  preload="metadata"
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

    const video = document.querySelector('.video-player') as HTMLVideoElement | null;

    if (video) {
      video.play().catch(error => console.error('Playback error:', error));
    }
  }}
>
  <Play size={16} fill="currentColor"/>
  {selected.premium ? 'Unlock episode' : 'Play episode'}
</button>

<div className="episode-list">
  {Array.from({length:selected.episodes},(_,i)=>(
    <button
      className={episode===i+1?'ep-active':''}
      key={i}
      onClick={()=>loadEpisode(selected.id,i+1)}
    >
      EP {i+1}
    </button>
  ))}
</div>
</div></div></div>}
 </div>
}