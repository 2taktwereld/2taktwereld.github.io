import {useEffect,useState} from 'react';
import {Snowflake} from 'lucide-react';

export function useDecemberTheme(){
  const [december,setDecember]=useState(()=>new Date().getMonth()===11);
  useEffect(()=>{
    let timer:number;
    const update=()=>{
      window.clearTimeout(timer);
      const now=new Date();
      setDecember(now.getMonth()===11);
      const midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
      timer=window.setTimeout(update,midnight.getTime()-now.getTime()+50);
    };
    update();
    window.addEventListener('focus',update);
    return()=>{
      window.clearTimeout(timer);
      window.removeEventListener('focus',update);
    };
  },[]);
  return december;
}

const flakes=Array.from({length:16},(_,index)=>{
  const duration=12+(index*7)%13;
  return {left:(index*31+2)%100+'%',size:6+(index*11)%11,duration:duration+'s',delay:-(index*11%duration)+'s'};
});

export function Snowfall(){
  return <div className="snowfall" aria-hidden="true">
    {flakes.map(({left,size,duration,delay},index)=><span key={index} style={{left,animationDuration:duration,animationDelay:delay}}><Snowflake size={size}/></span>)}
  </div>;
}
