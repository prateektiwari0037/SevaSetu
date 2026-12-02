import React from 'react';
import { Zap, Droplets, Sparkles, Wrench } from 'lucide-react';

/** Original vector artwork. Decorative service labels contain no provider claims. */
export default function ServiceIllustration({ compact = false }) {
  return <div className={`service-scene ${compact ? 'scene-compact' : ''}`}>
    <div className="scene-orbit scene-orbit-one"/><div className="scene-orbit scene-orbit-two"/>
    <svg viewBox="0 0 560 520" role="img" aria-label="Illustration of a local professional caring for a neighborhood home" className="scene-art">
      <ellipse cx="286" cy="452" rx="220" ry="30" fill="rgb(var(--primary-200))" opacity=".5"/>
      <path d="M65 418V295l71-49 58 42v130" fill="rgb(var(--primary-100))"/>
      <path d="M360 413V236l62-39 67 42v174" fill="rgb(var(--primary-100))"/>
      <g fill="rgb(var(--surface))" opacity=".85"><path d="M84 307h22v29H84zm42 0h22v29h-22zm-42 52h22v29H84zm42 0h22v29h-22zm277-107h22v30h-22zm38 0h22v30h-22zm-38 51h22v30h-22zm38 0h22v30h-22z"/></g>
      <path d="M134 252l142-115 145 115v184H134z" fill="rgb(var(--surface))"/>
      <path d="M276 137l145 115v184H276z" fill="rgb(var(--surface-secondary))"/>
      <path d="M116 254l160-132 164 132-17 18-147-119-144 119z" fill="rgb(var(--navy))"/>
      <path d="M356 180v-59h34v88" fill="rgb(var(--primary-900))"/>
      <path d="M341 121h62v12h-62" fill="rgb(var(--navy))"/>
      <rect x="169" y="278" width="64" height="67" rx="6" fill="rgb(var(--primary-600))"/>
      <path d="M201 278v67m-32-34h64" stroke="rgb(var(--surface))" strokeWidth="5"/>
      <rect x="316" y="274" width="65" height="70" rx="6" fill="rgb(var(--primary-600))"/>
      <path d="M348 274v70m-32-35h65" stroke="rgb(var(--surface))" strokeWidth="5"/>
      <path d="M246 356a29 29 0 0 1 58 0v80h-58z" fill="rgb(var(--primary-900))"/>
      <circle cx="290" cy="391" r="3.5" fill="rgb(var(--coral-500))"/>
      <circle cx="276" cy="218" r="25" fill="rgb(var(--coral-100))"/>
      <path d="M266 218l7 7 14-16" fill="none" stroke="rgb(var(--coral-500))" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M124 438h313" stroke="rgb(var(--primary-600))" strokeWidth="5" strokeLinecap="round"/>
      <g><path d="M113 425v-70" stroke="rgb(var(--primary-900))" strokeWidth="5"/><ellipse cx="100" cy="365" rx="14" ry="26" transform="rotate(-30 100 365)" fill="rgb(var(--primary-600))"/><ellipse cx="128" cy="384" rx="12" ry="24" transform="rotate(35 128 384)" fill="rgb(var(--primary-400))"/><path d="M94 413h39l-6 27h-27z" fill="rgb(var(--navy))"/></g>
      <g><path d="M406 453l8-66 27 1 10 65" fill="rgb(var(--navy))"/><path d="M409 452h-13v9h23l4-11m24 0h15v11h-25l-2-12" fill="rgb(var(--navy))"/>
      <path d="M394 328q28-14 56 1l12 59h-64z" fill="rgb(var(--primary-600))"/><path d="M421 327v60" stroke="rgb(var(--coral-400))" strokeWidth="3.5"/>
      <circle cx="425" cy="307" r="20" fill="rgb(var(--coral-200))"/><path d="M403 303q0-28 24-27 23 1 23 27z" fill="rgb(var(--primary-900))"/><path d="M401 303h51" stroke="rgb(var(--coral-500))" strokeWidth="6" strokeLinecap="round"/>
      <path d="M399 334l-16 35-20-8m85-24l16 35 8-9" fill="none" stroke="rgb(var(--primary-600))" strokeWidth="17" strokeLinecap="round"/>
      <circle cx="363" cy="361" r="9" fill="rgb(var(--coral-200))"/><path d="M360 361l-16-37m-7-10l7 10 8-2 2-12" stroke="rgb(var(--navy))" strokeWidth="6" fill="none" strokeLinecap="round"/>
      <rect x="452" y="377" width="45" height="32" rx="5" fill="rgb(var(--navy))"/><path d="M464 377v-9h20v9" fill="none" stroke="rgb(var(--navy))" strokeWidth="4"/><path d="M452 389h45" stroke="rgb(var(--coral-500))" strokeWidth="2.5"/></g>
      <g fill="rgb(var(--coral-500))"><circle cx="174" cy="167" r="5"/><circle cx="461" cy="169" r="4" fill="rgb(var(--primary-500))"/><path d="M103 217h14m-7-7v14" stroke="rgb(var(--primary-500))" strokeWidth="2.5" strokeLinecap="round"/><path d="M317 98h12m-6-6v12" stroke="rgb(var(--coral-500))" strokeWidth="2.5" strokeLinecap="round"/></g>
    </svg>
    {!compact && <><div className="scene-label scene-label-one"><span><Zap size={19}/></span><div>Electrician<small>Powering your everyday</small></div></div><div className="scene-label scene-label-two"><span><Droplets size={19}/></span><div>Plumber<small>A little care goes a long way</small></div></div><div className="scene-label scene-label-three"><Sparkles size={18}/> Home cleaning</div><div className="scene-label scene-label-four"><Wrench size={18}/> Appliance repair</div></>}
  </div>;
}
