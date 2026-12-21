'use client';

import { useEffect } from 'react';

/**
 * Landing motion, progressive: without JS (or with reduced motion) every block is simply visible.
 * Reveals [data-rv] blocks once as they enter the viewport, marks the header after scrolling and highlights the current section in the nav.
 */
export function LandingMotion() {
  useEffect(() => {
    document.documentElement.classList.add('rv-on');
    const reveal = new IntersectionObserver(
      entries =>
        entries.forEach(e => {
          if (!e.isIntersecting) return;
          e.target.classList.add('is-in');
          reveal.unobserve(e.target);
        }),
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    );
    document.querySelectorAll('[data-rv]').forEach(el => reveal.observe(el));

    const head = document.querySelector('.l-head');
    const onScroll = () => head?.classList.toggle('is-scrolled', window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.l-nav a'));
    const spy = new IntersectionObserver(
      entries =>
        entries.forEach(e => {
          if (!e.isIntersecting) return;
          links.forEach(a => (a.hash === `#${e.target.id}` ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')));
        }),
      { rootMargin: '-45% 0px -50% 0px' },
    );
    links.forEach(a => {
      const section = document.getElementById(a.hash.slice(1));
      if (section) spy.observe(section);
    });

    return () => {
      reveal.disconnect();
      spy.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);
  return null;
}
