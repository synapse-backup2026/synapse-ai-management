'use client';

import {useEffect, useRef} from 'react';

export default function ResearcherSampleFormFrame({referrals = false, researcherSubmissions = false, projectId, caseCode}: {referrals?: boolean; researcherSubmissions?: boolean; projectId?: string; caseCode?:string}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const params = new URLSearchParams();
  if (referrals) params.set('mode', 'referrals');
  if (researcherSubmissions) params.set('mode', 'researcher-submissions');
  if (projectId) params.set('project', projectId);
  if (projectId&&caseCode) params.set('caseCode',caseCode);
  const src = '/synapse-sample-form.html' + (params.size ? '?' + params : '');

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    let observer: ResizeObserver | undefined;

    function fitForm() {
      observer?.disconnect();
      const content = element?.contentDocument?.querySelector('main');
      if (!content || !element) return;
      const resize = () => {
        element.style.height = `${Math.ceil(content.getBoundingClientRect().height)}px`;
      };
      resize();
      observer = new ResizeObserver(resize);
      observer.observe(content);
    }

    element.addEventListener('load', fitForm);
    fitForm();
    return () => {
      element.removeEventListener('load', fitForm);
      observer?.disconnect();
    };
  }, [src]);

  return <iframe
    ref={frame}
    src={src}
    title={researcherSubmissions ? "ثبت نمونه‌های ثبتی محققان" : "برگهٔ تحویل و اطلاعات نمونه‌های محقق"}
    style={{display: 'block', width: '100%', height: 720, border: 0}}
  />;
}
