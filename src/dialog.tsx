import {useEffect,useRef,type ReactNode} from 'react';

// One focus boundary for welcome and every dialog, including native disclosure controls.
export function Dialog({label,className,close,children}:{label:string;className:string;close?:()=>void;children:ReactNode}) {
  const ref=useRef<HTMLElement>(null),closeRef=useRef(close);
  closeRef.current=close;
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;
    const controls=()=>Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input,a[href],summary,[tabindex="0"]')||[]);
    (ref.current?.querySelector<HTMLElement>('[data-initial-focus]') ?? controls()[0])?.focus();
    const key=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();closeRef.current?.();}
      if(event.key!=='Tab')return;
      const all=controls(),first=all[0],last=all[all.length-1];
      if(!ref.current?.contains(document.activeElement)){event.preventDefault();(event.shiftKey?last:first)?.focus();}
      else if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
    };
    document.addEventListener('keydown',key);
    return()=>{document.removeEventListener('keydown',key);if(previous?.isConnected)previous.focus();};
  },[]);
  return <section ref={ref} className={className} role="dialog" aria-modal="true" aria-label={label}>{children}</section>;
}
