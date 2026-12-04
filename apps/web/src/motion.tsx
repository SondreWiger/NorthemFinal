'use client';
import { useEffect } from 'react';

/**
 * Scroll reveals for the public sites. Anything marked [data-reveal] slides in
 * once when it reaches the viewport; children of [data-stagger] follow one
 * after another. Pages read fine without JS, and nothing moves for people who
 * ask their system for reduced motion.
 */
export function Motion() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const root = document.documentElement;
    root.classList.add('mo');
    const els = document.querySelectorAll<HTMLElement>('[data-reveal], [data-stagger] > *');
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
    els.forEach((el) => {
      const parent = el.parentElement;
      if (parent?.hasAttribute('data-stagger')) el.style.setProperty('--d', `${Math.min([...parent.children].indexOf(el), 10) * 70}ms`);
      if (el.getBoundingClientRect().top < window.innerHeight) { el.classList.add('in'); return; }
      io.observe(el);
    });
    return () => { io.disconnect(); root.classList.remove('mo'); };
  }, []);
  return null;
}
