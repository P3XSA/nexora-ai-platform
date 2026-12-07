// Ollyo-inspired calm, editorial GSAP motion choreography
// - [data-intro="mask"]   : headline clip-path reveal from baseline
// - [data-intro="rise"]   : text & CTA buttons lift 24px
// - [data-intro="media"]  : hero tilted cards & bar lift 36px with stagger
// - [data-intro="fade"]   : gentle fade-in
// - [data-reveal]         : scroll-triggered section entrance
// - [data-reveal-group]   : staggered children entrance
// - [data-count]          : animated number count-up with blur settle

export function runMotion(root = document) {
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!gsap || reduced) {
    root.querySelectorAll('[data-count]').forEach((el) => {
      const dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
      const val = parseFloat(el.getAttribute('data-count') || '0');
      el.textContent = (el.getAttribute('data-prefix') || '') + val.toFixed(dec) + (el.getAttribute('data-suffix') || '');
    });
    return;
  }

  if (ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.getAll().forEach((st) => st.kill());
  }

  // Hero Intro Timeline (plays smoothly on initial view)
  const tl = gsap.timeline({ defaults: { ease: 'power3.out', clearProps: 'transform,opacity,clipPath' } });

  const maskEls = root.querySelectorAll('[data-intro="mask"]');
  if (maskEls.length) {
    tl.fromTo(
      maskEls,
      { yPercent: 115, clipPath: 'inset(-15% -5% 100% -5%)' },
      { yPercent: 0, clipPath: 'inset(-15% -5% -20% -5%)', duration: 0.95, ease: 'expo.out', stagger: 0.08 },
      0
    );
  }

  const fadeEls = root.querySelectorAll('[data-intro="fade"]');
  if (fadeEls.length) {
    tl.fromTo(fadeEls, { opacity: 0 }, { opacity: 1, duration: 0.7, stagger: 0.06 }, 0.12);
  }

  const riseEls = root.querySelectorAll('[data-intro="rise"]');
  if (riseEls.length) {
    tl.fromTo(riseEls, { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: 0.75, stagger: 0.08 }, 0.22);
  }

  const mediaEls = root.querySelectorAll('[data-intro="media"]');
  if (mediaEls.length) {
    tl.fromTo(
      mediaEls,
      { y: 36, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.85, ease: 'expo.out', stagger: 0.09 },
      0.24
    );
  }

  // Gentle continuous float on the hero spark lines
  root.querySelectorAll('[data-float]').forEach((el) => {
    gsap.to(el, { y: -5, duration: 2.2, ease: 'sine.inOut', repeat: -1, yoyo: true });
  });

  // Scroll-triggered reveals
  if (ScrollTrigger) {
    root.querySelectorAll('[data-reveal]').forEach((el) => {
      gsap.from(el, {
        y: 28,
        opacity: 0,
        duration: 0.85,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true }
      });
    });

    root.querySelectorAll('[data-reveal-group]').forEach((group) => {
      const children = Array.from(group.children);
      if (!children.length) return;
      gsap.from(children, {
        y: 30,
        opacity: 0,
        duration: 0.8,
        ease: 'power3.out',
        stagger: 0.08,
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: group, start: 'top 90%', once: true }
      });
    });

    // Animated counters with Ollyo blur-to-sharp settle
    root.querySelectorAll('[data-count]').forEach((el) => {
      const dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
      const target = parseFloat(el.getAttribute('data-count') || '0');
      const prefix = el.getAttribute('data-prefix') || '';
      const suffix = el.getAttribute('data-suffix') || '';
      const format = (n) => prefix + (dec === 0 ? Math.round(n).toLocaleString('en-US') : n.toFixed(dec)) + suffix;
      const obj = { v: 0 };
      el.textContent = format(0);

      ScrollTrigger.create({
        trigger: el,
        start: 'top 92%',
        once: true,
        onEnter: () => {
          gsap.fromTo(el, { filter: 'blur(5px)' }, { filter: 'blur(0px)', duration: 1.4, ease: 'power2.out' });
          gsap.to(obj, {
            v: target,
            duration: 1.4,
            ease: 'power2.out',
            onUpdate: () => { el.textContent = format(obj.v); }
          });
        }
      });
    });
  }
}

export function runWorkspaceMotion(root = document) {
  const gsap = window.gsap;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!gsap || reduced) return;

  const items = root.querySelectorAll('.ws-hero, .kpi-card, .card, .card-navy, .table-wrap');
  if (items.length) {
    gsap.fromTo(
      items,
      { y: 18, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.55, ease: 'power3.out', stagger: 0.04, clearProps: 'transform,opacity' }
    );
  }
}
