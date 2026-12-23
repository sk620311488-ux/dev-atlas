import {useEffect,useState} from 'react'
export type ThemePreference='system'|'light'|'dark'
const key='dev-atlas.theme.v1'
function initial():ThemePreference{
 try{const value=localStorage.getItem(key);if(value==='light'||value==='dark')return value}catch{/* Storage may be unavailable. */}
 return 'system'
}
export function useWorkspaceTheme(){
 const [preference,setPreference]=useState<ThemePreference>(initial)
 const [systemDark,setSystemDark]=useState(()=>window.matchMedia('(prefers-color-scheme: dark)').matches)
 useEffect(()=>{const media=window.matchMedia('(prefers-color-scheme: dark)');const sync=()=>setSystemDark(media.matches);sync();media.addEventListener('change',sync);return()=>media.removeEventListener('change',sync)},[])
 useEffect(()=>{try{localStorage.setItem(key,preference)}catch{/* Theme still works in this session. */}},[preference])
 return {preference,setPreference,dark:preference==='dark'||(preference==='system'&&systemDark)}
}
