'use client';

import {useEffect, useRef} from 'react';

export function HomeV9Interactions({children}) {
 const container = useRef(null);
 useEffect(() => {
  const root = container.current;
  const controller = new AbortController();
  const listen = (element, event, callback) => {
   element.addEventListener(event, callback, {signal: controller.signal});
  };
  listen(root.querySelector('#home-contact'), 'submit', async event => {
   event.preventDefault();
   const form = event.currentTarget;
   const button = form.querySelector('button');
   const output = form.querySelector('output');
   if (button.disabled) return;
   button.disabled = true;
   output.textContent = '';
   try {
    const data = Object.fromEntries(new FormData(form));
    const response = await fetch('/api/home-contact', {
     method: 'POST',
     headers: {'Content-Type': 'application/json'},
     body: JSON.stringify({...data, consent: data.consent === 'on'}),
     signal: controller.signal,
    });
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error(result.error);
    form.reset();
    output.textContent = 'درخواست شما در پذیرش و ارتباطات ثبت شد.';
   } catch (error) {
    if (!controller.signal.aborted) {
     output.textContent = error.message && /[\u0600-\u06ff]/.test(error.message)
      ? error.message : 'ارسال درخواست انجام نشد. دوباره تلاش کنید.';
    }
   } finally {
    button.disabled = false;
   }
  });
  const study=root.querySelector('.study-platforms');
  const studyTabs=[...study.querySelectorAll('[role=tab]')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let animation=0, visible=false;
  function countStudy(){
   cancelAnimationFrame(animation);
   const counters=[...study.querySelector('.study-panel:not([hidden])').querySelectorAll('[data-count]')];
   if(!visible||reduced.matches){for(const node of counters)node.textContent=node.dataset.prefix+node.dataset.count;return;}
   const start=performance.now();
   function frame(now){
    const progress=Math.min(1,(now-start)/1050), eased=1-Math.pow(1-progress,3);
    for(const node of counters)node.textContent=node.dataset.prefix+Math.round(Number(node.dataset.count)*eased);
    if(progress<1)animation=requestAnimationFrame(frame);
   }
   animation=requestAnimationFrame(frame);
  }
  function pickStudy(index){
   studyTabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(index===i));tab.tabIndex=i===index?0:-1;root.querySelector('#'+tab.getAttribute('aria-controls')).hidden=index!==i});
   countStudy();
  }
  studyTabs.forEach((tab,i)=>{
   listen(tab,'click',()=>pickStudy(i));
   listen(tab,'keydown',event=>{
    const index={ArrowLeft:1-i,ArrowRight:1-i,Home:0,End:1}[event.key];
    if(index===undefined)return;event.preventDefault();pickStudy(index);studyTabs[index].focus();
   });
  });
  let observer;
  if('IntersectionObserver' in window){
   observer=new IntersectionObserver(entries=>{
    if(!entries.some(entry=>entry.isIntersecting))return;
    visible=true;countStudy();observer.disconnect();
   });
   for(const group of study.querySelectorAll('.study-stats'))observer.observe(group);
  }else visible=true;

  const histo=root.querySelector('#histopathology');
  const histoTabs=[...histo.querySelectorAll('[role=tab]:not(:disabled)')];
  let histoIndex=0;
  function selectHisto(index,focus=false){
   histoIndex=(index+histoTabs.length)%histoTabs.length;
   histoTabs.forEach((tab,i)=>{
    const active=i===histoIndex;
    tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
    root.querySelector('#'+tab.getAttribute('aria-controls')).inert=!active;
   });
   if(focus)histoTabs[histoIndex].focus({preventScroll:true});
   const fa=new Intl.NumberFormat('fa-IR');
   histo.querySelector('.histo-position').textContent=fa.format(histoIndex+1)+' از '+fa.format(histoTabs.length);
   const strip=histo.querySelector('.histo-tabs');
   const first=histoTabs[0];
   const step=first.offsetWidth+Number.parseFloat(getComputedStyle(strip).columnGap);
   const visible=Math.round((strip.clientWidth+7)/step);
   const start=Math.max(0,histoIndex-visible+1);
   strip.scrollTo({left:-start*step,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  histoTabs.forEach((tab,i)=>{
   listen(tab,'click',()=>selectHisto(i));
   listen(tab,'keydown',event=>{
    const index={ArrowLeft:i+1,ArrowRight:i-1,Home:0,End:histoTabs.length-1}[event.key];
    if(index===undefined)return;event.preventDefault();selectHisto(index,true);
   });
  });
  listen(histo.querySelector('.histo-prev'),'click',()=>selectHisto(histoIndex-1));
  listen(histo.querySelector('.histo-next'),'click',()=>selectHisto(histoIndex+1));
  return () => {
   controller.abort();
   observer?.disconnect();
   cancelAnimationFrame(animation);
  };
 }, []);
 return <div dir="rtl" className="home-preview" ref={container}>{children}</div>;
}
