import { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import { Home, Compass, Bookmark, User, Search, Play, ChevronLeft, Crown, Clock3, X, Globe2 } from 'lucide-react';

declare global { interface Window { Telegram?: { WebApp?: any } } }

type Series = { id:number; title:string; genre:string; episodes:number; minutes:string; rating:string; description:string; poster:string; premium:boolean; };
const series:Series[] = [
 {id:1,title:'The Last Promise',genre:'Romance',episodes:24,minutes:'1–2 min',rating:'9.2',description:'Two strangers make a promise that changes both of their lives. A romantic story full of secrets and unexpected turns.',poster:'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=900&q=85',premium:false},
 {id:2,title:'Shadows Between Us',genre:'Thriller',episodes:18,minutes:'2 min',rating:'9.5',description:'A missing message, a hidden identity and one night that reveals everything.',poster:'https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=900&q=85',premium:true},
 {id:3,title:'Second First Love',genre:'Drama',episodes:30,minutes:'1–3 min',rating:'9.1',description:'Years later, a chance meeting brings an unfinished love story back to life.',poster:'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=900&q=85',premium:false},
 {id:4,title:'After the Applause',genre:'Drama',episodes:16,minutes:'2 min',rating:'8.9',description:'Behind the spotlight, an ambitious performer must choose between fame and family.',poster:'https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=900&q=85',premium:true},
 {id:5,title:'Parallel Summer',genre:'Sci-Fi',episodes:12,minutes:'2–3 min',rating:'9.0',description:'A mysterious camera captures moments from a life that has not happened yet.',poster:'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85',premium:false}
];
const genres=['All','Romance','Drama','Thriller','Sci-Fi'];
export default function App(){
 const [tab,setTab]=useState('Home'),[query,setQuery]=useState(''),[genre,setGenre]=useState('All'),[selected,setSelected]=useState<Series|null>(null),[favorites,setFavorites]=useState<number[]>([]),[episode,setEpisode]=useState(1);
 const tg=window.Telegram?.WebApp;
 try { tg?.ready(); tg?.expand(); } catch {}
 const user=tg?.initDataUnsafe?.user;
 const shown=useMemo(()=>series.filter(s=>(tab!=='Favorites'||favorites.includes(s.id))&&(genre==='All'||s.genre===genre)&&s.title.toLowerCase().includes(query.toLowerCase())),[tab,genre,query,favorites]);
 const toggleFav=(id:number)=>setFavorites(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
 const open=(s:Series)=>{setSelected(s);setEpisode(1)};
 return <div className="app">
  <header><div className="brand"><div className="brand-mark">M</div><div><b>MINIDRAMA</b><small>SHORT STORIES. BIG EMOTIONS.</small></div></div><button className="icon-btn" aria-label="Language"><Globe2 size={19}/></button></header>
  {tab==='Profile'?<section className="profile"><div className="avatar">{(user?.first_name||'G')[0]}</div><h2>{user?.first_name||'Guest viewer'}</h2><p>{user?.username?'@'+user.username:'Your personal drama space'}</p><div className="premium-card"><Crown/><div><b>MiniDrama Premium</b><span>Unlock every episode and enjoy uninterrupted stories.</span></div><button onClick={()=>alert('Payments will be connected in the next development stage.')}>Explore</button></div><p className="muted">Language · English</p><p className="muted">Watched episodes and account settings will appear here.</p></section>
  :<><section className="hero"><div className="hero-copy"><span className="eyebrow">FEATURED SERIES · NEW</span><h1>Stories that<br/>keep you watching.</h1><p>Discover bite-sized dramas from around the world.</p><button className="primary" onClick={()=>open(series[0])}><Play size={16} fill="currentColor"/> Start watching</button></div><img src={series[0].poster} /></section>
   <section className="content"><div className="section-head"><div><span className="eyebrow">HANDPICKED FOR YOU</span><h2>{tab==='Favorites'?'Your watchlist':'Trending now'}</h2></div><span className="count">{shown.length} titles</span></div>
    <div className="search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search series"/></div>
    <div className="genres">{genres.map(g=><button key={g} className={genre===g?'active':''} onClick={()=>setGenre(g)}>{g}</button>)}</div>
    <div className="grid">{shown.map(s=><article className="series" key={s.id} onClick={()=>open(s)}><div className="poster"><img src={s.poster}/>{s.premium&&<span className="premium-tag"><Crown size={11}/> PREMIUM</span>}<button className="save" onClick={e=>{e.stopPropagation();toggleFav(s.id)}}><Bookmark size={16} fill={favorites.includes(s.id)?'currentColor':'none'}/></button><span className="ep-count">{s.episodes} episodes</span></div><div className="series-meta"><b>{s.title}</b><span>{s.genre} · {s.minutes} · ★ {s.rating}</span></div></article>)}</div>
    {shown.length===0&&<div className="empty">No series found. Try another search.</div>}
   </section></>}
  <nav>{[{name:'Home',icon:Home},{name:'Discover',icon:Compass},{name:'Favorites',icon:Bookmark},{name:'Profile',icon:User}].map(({name,icon:Icon})=><button key={name} className={tab===name?'nav-active':''} onClick={()=>{setTab(name==='Discover'?'Home':name);setGenre('All')}}><Icon size={20}/><span>{name}</span></button>)}</nav>
  {selected&&<div className="modal" onClick={()=>setSelected(null)}><div className="sheet" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setSelected(null)}><X/></button><img className="detail-poster" src={selected.poster}/><div className="detail-body"><span className="eyebrow">{selected.genre.toUpperCase()} · {selected.episodes} EPISODES</span><h2>{selected.title}</h2><p>{selected.description}</p><div className="episode-row"><div><b>Episode {episode}</b><small><Clock3 size={12}/> {selected.minutes}</small></div><span>{selected.premium?'Premium series':'Free preview'}</span></div><div className="player"><Play size={34} fill="currentColor"/><span>Video player will connect to your licensed video library</span></div><button className="primary wide" onClick={()=>{if(selected.premium)alert('Premium checkout will be enabled with Telegram Stars.');else alert('Demo episode selected. Add your licensed video URL to enable playback.')}}><Play size={16} fill="currentColor"/> {selected.premium?'Unlock episode':'Play episode'}</button><div className="episode-list">{Array.from({length:selected.episodes},(_,i)=><button className={episode===i+1?'ep-active':''} key={i} onClick={()=>setEpisode(i+1)}>EP {i+1}</button>)}</div></div></div></div>}
 </div>
}