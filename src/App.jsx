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

  const { data: session, error: sessionError } =
    await supabase
      .from('sessions')
      .select('*')
      .eq('code', joinCode.toUpperCase())
      .eq('active', true)
      .single();

  if (sessionError || !session) {
    alert('No encontramos esa sesión. Revisá el código.');
    return;
  }

  const { data: savedSongs, error: songsError } =
    await supabase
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
