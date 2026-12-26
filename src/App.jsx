import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';

const demoSongs = [
 {id:'demo-1', title:'Tu amor no falla', key:'G', lyrics:'[G] Nada podrá [D] separarnos\n[Em] De tu amor [C] Señor', position:0},
 {id:'demo-2', title:'Grande es tu fidelidad', key:'C', lyrics:'[C] Grande es tu [F] fidelidad\n[G] Cada mañana [C] nueva es', position:1},
 {id:'demo-3', title:'Digno y Santo', key:'D', lyrics:'[D] Digno y [A] santo\n[Bm] Rey de [G] gloria', position:2}
];

const NOTES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const FLATS = { Db:'C#', Eb:'D#', Gb:'F#', Ab:'G#', Bb:'A#' };
const code = () => Math.random().toString(36).slice(2,8).toUpperCase();

function transposeRoot(root, semitones) {
 const normalized = FLATS[root] || root;
 const index = NOTES.indexOf(normalized);
 if (index < 0) return root;
 return NOTES[(index + semitones % 12 + 12) % 12];
}

function transposeChord(chord, semitones) {
 if (!semitones) return chord;
 return chord.split('/').map(part => {
   const match = part.match(/^([A-G])([#b]?)(.*)$/);
   if (!match) return part;
   const root = match[1] + match[2];
   return transposeRoot(root, semitones) + match[3];
 }).join('/');
}

function transposeKey(key, semitones) {
 return transposeChord(key || 'C', semitones);
}

function renderLyricLine(line, semitones) {
 const parts = line.split(/(\[[^\]]+\])/g);
 const units = [];
 let pendingChord = '';
 for (const part of parts) {
   if (!part) continue;
   if (part.startsWith('[') && part.endsWith(']')) {
     pendingChord = part.slice(1, -1);
   } else {
     // Keep whitespace and text attached to the chord immediately before it.
     const chunks = part.match(/\s*\S+(?:\s+\S+)*/g) || [part];
     for (const chunk of chunks) {
       if (!chunk) continue;
       units.push({ chord: pendingChord, text: chunk });
       pendingChord = '';
     }
   }
 }
 if (pendingChord) units.push({ chord: pendingChord, text: '' });
 return units.map((unit, i) => (
   <span className="lyric-unit" key={i}>
     <b className="chord">{unit.chord ? transposeChord(unit.chord, semitones) : '\u00a0'}</b>
     <span className="lyric-words">{unit.text || '\u00a0'}</span>
   </span>
 ));
}

export default function App(){
 const [mode,setMode]=useState('home'), [role,setRole]=useState('director');
 const [name,setName]=useState('Director'), [joinCode,setJoinCode]=useState('');
 const [sessionCode,setSessionCode]=useState(''), [sessionId,setSessionId]=useState(null);
 const [songs,setSongs]=useState(demoSongs), [active,setActive]=useState(0);
 const [lyrics,setLyrics]=useState(demoSongs[0].lyrics), [songTitle,setSongTitle]=useState('');
 const [songKey,setSongKey]=useState('C'), [editing,setEditing]=useState(false);
 const [scrollValue,setScrollValue]=useState(0), [status,setStatus]=useState('Modo demostración');
 const [transpose,setTranspose]=useState(0);
 const connected=!!supabase;
 const current=songs[active] || songs[0];
 const sorted=useMemo(()=>[...songs].sort((a,b)=>a.position-b.position),[songs]);
 useEffect(()=>{ if(!supabase) return; setStatus('Conectando…'); const ch=supabase.channel('app-presence'); ch.subscribe(s=>{if(s==='SUBSCRIBED')setStatus('Conectado a Supabase')}); return ()=>{supabase.removeChannel(ch)}; },[]);
 useEffect(()=>{
   if(!supabase || !sessionId) return;
   const ch=supabase.channel('session-'+sessionId).on('broadcast',{event:'state'},({payload})=>{
     if(payload.type==='active'){setActive(payload.index);setScrollValue(payload.scroll||0);setTranspose(0)}
     if(payload.type==='content'){setSongs(payload.songs);setLyrics(payload.lyrics);setSongTitle(payload.title);setSongKey(payload.key);setTranspose(0)}
     if(payload.type==='scroll')setScrollValue(payload.value);
     if(payload.type==='transpose')setTranspose(payload.value);
   }).subscribe();
   return ()=>{supabase.removeChannel(ch)};
 },[sessionId]);
 const broadcast=async payload=>{ if(supabase&&sessionId) await supabase.channel('session-'+sessionId).send({type:'broadcast',event:'state',payload}); };
 const selectSong=async i=>{
   const selected=sorted[i];
   if(!selected) return;
   setActive(i);setLyrics(selected.lyrics);setSongTitle(selected.title);setSongKey(selected.key);setScrollValue(0);setTranspose(0);
   await broadcast({type:'active',index:i,scroll:0});
   await broadcast({type:'transpose',value:0});
 };
 const createSession=async()=>{
   const c=code(); setSessionCode(c); setRole('director'); setMode('live'); setStatus(connected?'Sesión creada':'Demostración local');
   if(supabase){const {data,error}=await supabase.from('sessions').insert({code:c,host_name:name}).select().single();if(error){setStatus('No se pudo crear: '+error.message);return;}setSessionId(data.id);}
 };
 
const joinSession = async () => {
  if (!supabase) {
    alert('Supabase no está conectado');
    return;
  }

  const { data: session, error: sessionError } = await supabase
    .from('sessions')
    .select('*')
    .eq('code', joinCode.toUpperCase())
    .eq('active', true)
    .single();

  if (sessionError || !session) {
    alert('No encontramos esa sesión. Revisá el código.');
    return;
  }

  const { data: savedSongs, error: songsError } = await supabase
    .from('songs')
    .select('*')
    .eq('session_id', session.id)
    .order('position', { ascending: true });

  if (songsError) {
    alert('Error al cargar canciones: ' + songsError.message);
    return;
  }

  const loadedSongs = savedSongs || [];

  setSongs(loadedSongs);
  setActive(0);
  setSessionId(session.id);
  setSessionCode(session.code);
  setRole('musician');
  setMode('live');
  setStatus('Conectado a la sesión');

  if (loadedSongs.length > 0) {
    setLyrics(loadedSongs[0].lyrics);
    setSongTitle(loadedSongs[0].title);
    setSongKey(loadedSongs[0].key);
  } else {
    setLyrics('');
    setSongTitle('');
    setSongKey('C');
  }
};
 const saveSong = async () => {
  if (!supabase || !sessionId) {
    alert('Primero tenés que crear o ingresar a una sesión.');
    return;
  }

  const isSavedSong =
    current?.id && !String(current.id).startsWith('demo-');

  const songData = {
    title: songTitle || 'Nueva canción',
    key: songKey,
    lyrics,
    position: active
  };

  let result;

  if (isSavedSong) {
    result = await supabase
      .from('songs')
      .update(songData)
      .eq('id', current.id)
      .eq('session_id', sessionId)
      .select()
      .single();
  } else {
    result = await supabase
      .from('songs')
      .insert({
        ...songData,
        session_id: sessionId
      })
      .select()
      .single();
  }

  if (result.error) {
    alert('No se pudo guardar: ' + result.error.message);
    return;
  }

  const next = [...songs];
  next[active] = result.data;

  setSongs(next);
  setEditing(false);
  setTranspose(0);

  await broadcast({
    type: 'content',
    songs: next,
    lyrics,
    title: result.data.title,
    key: result.data.key
  });

  alert('¡Canción guardada correctamente!');
};
 const addSong=()=>{
   const item={id:crypto.randomUUID(),title:'Nueva canción',key:'C',lyrics:'[C] Escribí aquí la letra\n[G] Y agregá los acordes entre corchetes',position:songs.length};
   setSongs([...songs,item]);setActive(songs.length);setSongTitle(item.title);setSongKey(item.key);setLyrics(item.lyrics);setTranspose(0);setEditing(true);
 };
 const changeScroll=async v=>{setScrollValue(v);await broadcast({type:'scroll',value:v});};
 const changeTranspose=async amount=>{
   const next=Math.max(-11,Math.min(11,transpose+amount));
   setTranspose(next);
   await broadcast({type:'transpose',value:next});
 };
 if(mode==='home') return <main className="shell"><header><div className="brand">♫ <span>Repertorio</span> en Vivo</div><span className="pill">WEB APP</span></header><section className="hero"><div className="eyebrow">MÚSICA EN EQUIPO · EN TIEMPO REAL</div><h1>Todos en la misma<br/><em>canción.</em></h1><p>Letras, acordes y repertorios sincronizados entre el director y cada músico.</p><div className="status">{connected?'● Supabase disponible':'● Vista previa · falta conectar Supabase'}</div></section><section className="panels"><article className="panel"><div className="icon">♬</div><h2>Crear una sesión</h2><p>Vos dirigís. Los demás se conectan con un código.</p><label>Tu nombre</label><input value={name} onChange={e=>setName(e.target.value)} placeholder="Nombre del director"/><button onClick={createSession}>Crear sesión en vivo</button></article><article className="panel"><div className="icon">⌁</div><h2>Unirme a una sesión</h2><p>Ingresá el código que te compartió el director.</p><label>Código de sesión</label><input value={joinCode} onChange={e=>setJoinCode(e.target.value.toUpperCase())} maxLength="6" placeholder="Ej. A8K2QZ"/><button className="secondary" onClick={joinSession}>Conectarme</button></article></section><footer>Repertorio en Vivo · Primera versión</footer></main>;
 return <main className="live"><header><button className="back" onClick={()=>setMode('home')}>← Salir</button><div className="brand">♫ Repertorio en Vivo</div><span className="pill">{role==='director'?'DIRECTOR':'MÚSICO'}</span></header><div className="sessionbar"><div><small>SESIÓN</small><strong>{sessionCode}</strong></div><div className="online">● {status}</div><button className="copy" onClick={()=>navigator.clipboard?.writeText(sessionCode)}>Copiar código</button></div><div className="workspace"><aside className="playlist"><div className="listhead"><h3>Repertorio</h3>{role==='director'&&<button className="plus" onClick={addSong}>＋</button>}</div>{sorted.map((s,i)=><button key={s.id} className={'songrow '+(i===active?'selected':'')} onClick={()=>role==='director'?selectSong(i):null}><span className="num">{String(i+1).padStart(2,'0')}</span><span>{s.title}</span>{i===active&&<b>EN VIVO</b>}</button>)}</aside><section className="stage"><div className="stagehead"><div><div className="eyebrow">AHORA SONANDO</div><h1>{current?.title||'Sin canción'}</h1><span className="key">TONALIDAD: {transposeKey(current?.key,transpose)}</span></div>{role==='director'&&<button className="outline" onClick={()=>{setSongTitle(current.title);setSongKey(current.key);setLyrics(current.lyrics);setEditing(!editing)}}>{editing?'Cerrar editor':'Editar canción'}</button>}</div><div className="transposebar"><span className="transpose-label">TRANSPONER TONO</span><button className="transpose-button" onClick={()=>changeTranspose(-1)} aria-label="Bajar un semitono">−</button><strong>{transpose===0?'Original':`${transpose>0?'+':''}${transpose} semitonos`}</strong><button className="transpose-button" onClick={()=>changeTranspose(1)} aria-label="Subir un semitono">＋</button><button className="reset-tone" onClick={()=>changeTranspose(-transpose)} disabled={transpose===0}>Original</button></div>{editing&&role==='director'?<div className="editor"><label>Título</label><input value={songTitle} onChange={e=>setSongTitle(e.target.value)}/><label>Tonalidad original</label><select value={songKey} onChange={e=>setSongKey(e.target.value)}>{NOTES.map(k=><option key={k} value={k}>{k}</option>)}</select><label>Letra y acordes (escribí cada acorde entre corchetes, antes de la letra; ejemplo: [G] Tu amor [D] no falla)</label><textarea value={lyrics} onChange={e=>setLyrics(e.target.value)} rows="9"/><button onClick={saveSong}>Guardar y sincronizar</button></div>:<div className="lyrics" style={{transform:`translateY(-${scrollValue}px)`}}>{(current?.lyrics||'Agregá una canción para comenzar.').split('\n').map((line,i)=><p className="lyric-line" key={i}>{renderLyricLine(line,transpose)}</p>)}</div>}<div className="controls">{role==='director'?<><button className="secondary" onClick={()=>selectSong(Math.max(0,active-1))}>← Anterior</button><button onClick={()=>selectSong(Math.min(sorted.length-1,active+1))}>Siguiente canción →</button></>:<span>Siguiendo al director · Los cambios se actualizan automáticamente</span>}</div><div className="scrollcontrol"><label>Desplazamiento compartido</label><input type="range" min="0" max="500" value={scrollValue} onChange={e=>changeScroll(Number(e.target.value))} disabled={role!=='director'}/></div></section></div></main>;
}
