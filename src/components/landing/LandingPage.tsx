"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, ChevronDown, LayoutDashboard, LogOut, Menu, TrendingDown, UserRound, X } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { api, ClientApiError } from "@/lib/client/api";
import { useMe } from "@/lib/client/hooks";
import { useToast } from "@/components/ui/Toast";

const features = [
  { n: "01", title: "One link. A wider view.", text: "Start with an Amazon product. PriceWatch finds matching listings across the stores you already shop.", tag: "CROSS-STORE CHECK" },
  { n: "02", title: "Know the price behind the price.", text: "A price looks different when you can see its history. Follow the trend before you decide.", tag: "PRICE HISTORY" },
  { n: "03", title: "Let the right moment find you.", text: "Set your target once. Get an alert when the price moves into reach, including on Telegram.", tag: "PRICE ALERTS" },
  { n: "04", title: "A second opinion, on demand.", text: "Deal analysis puts today’s offer in context, so a discount badge is never the whole story.", tag: "DEAL ANALYSIS" },
];

function PriceScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lowPower = window.matchMedia("(max-width: 700px)").matches;
    const pointer = { x: 0, y: 0 };
    let frame = 0;
    let width = 0;
    let height = 0;
    let scroll = 0;
    const values = [0.62, 0.58, 0.67, 0.53, 0.57, 0.47, 0.51, 0.39, 0.44, 0.32, 0.37, 0.24, 0.29, 0.18, 0.22];
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const onPointer = (event: PointerEvent) => {
      pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
      pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;
    };
    const onScroll = () => { scroll = window.scrollY / Math.max(document.body.scrollHeight - window.innerHeight, 1); };
    const draw = (time = 0) => {
      if (!ctx || !width || !height) return;
      ctx.clearRect(0, 0, width, height);
      const t = reduced ? 0 : time * 0.00018;
      const cx = width * (lowPower ? 0.54 : 0.53) + pointer.x * (lowPower ? 4 : 15);
      const cy = height * 0.50 + pointer.y * (lowPower ? 3 : 11) + scroll * 10;
      const depth = lowPower ? 0.25 : 0.42;
      const project = (x: number, y: number, z: number): [number, number] => {
        const wave = Math.sin(t + x * 0.65) * 4;
        return [cx + x * width * 0.34 + z * width * depth * 0.25, cy + y * height * 0.42 + z * height * 0.21 + wave];
      };
      // Receding price grid: a simple perspective projection keeps the scene crisp and cheap to render.
      ctx.lineWidth = 1;
      for (let row = 0; row <= 6; row++) {
        const y = row / 6 - 0.5;
        const a = project(-1, y, 0);
        const b = project(1, y, 0);
        const c = project(1, y, 1);
        const d = project(-1, y, 1);
        ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.lineTo(...d);
        ctx.strokeStyle = row === 5 ? "rgba(230,232,245,.24)" : "rgba(230,232,245,.10)"; ctx.stroke();
      }
      for (let col = 0; col <= 8; col++) {
        const x = col / 4 - 1;
        ctx.beginPath(); ctx.moveTo(...project(x, -0.5, 0)); ctx.lineTo(...project(x, -0.5, 1));
        ctx.strokeStyle = "rgba(230,232,245,.12)"; ctx.stroke();
      }
      // The descending vermilion line is the product story: a price finding its floor.
      const points = values.map((v, i) => project((i / (values.length - 1)) * 2 - 1, 0.5 - v, 0.72));
      ctx.beginPath();
      points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.strokeStyle = "#8b8ef9"; ctx.lineWidth = lowPower ? 2 : 2.5; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.stroke();
      const last = points[points.length - 1];
      ctx.beginPath(); ctx.arc(last[0], last[1], lowPower ? 4 : 5, 0, Math.PI * 2); ctx.fillStyle = "#8b8ef9"; ctx.fill();
      ctx.beginPath(); ctx.arc(last[0], last[1], lowPower ? 9 : 13, 0, Math.PI * 2); ctx.strokeStyle = "rgba(139,142,249,.36)"; ctx.lineWidth = 1; ctx.stroke();
      if (!reduced) frame = requestAnimationFrame(draw);
    };
    resize(); onScroll(); draw();
    frame = requestAnimationFrame(draw);
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", resize); window.removeEventListener("pointermove", onPointer); window.removeEventListener("scroll", onScroll); };
  }, []);

  return <canvas ref={canvasRef} className="price-scene" aria-hidden="true" />;
}

function WordReveal({ children }: { children: string }) {
  return <span className="word-reveal">{children.split(" ").map((word, i) => <span className="reveal-word" key={`${word}-${i}`}>{word}</span>)}</span>;
}

export function LandingPage() {
  const { data: me } = useMe();
  const toast = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [cursor, setCursor] = useState({ x: -100, y: -100, visible: false });
  const [headerVisible, setHeaderVisible] = useState(true);
  const previousY = useRef(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const account = me;

  function scrollToSection(event: MouseEvent<HTMLAnchorElement>) {
    const hash = event.currentTarget.hash;
    if (!hash) return;
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    window.history.pushState(null, "", hash);
  }

  async function logout() {
    setLoggingOut(true);
    try {
      await api("/api/auth/logout", { method: "POST" });
      window.location.replace("/");
    } catch (error) {
      toast.error(error instanceof ClientApiError ? error.message : "Could not sign out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      if (!reduced) {
        gsap.fromTo(".intro-word", { yPercent: 115, rotate: 2 }, { yPercent: 0, rotate: 0, duration: 1.1, stagger: 0.08, ease: "expo.out", delay: 0.15 });
        gsap.fromTo(".hero-meta", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.8, stagger: 0.12, ease: "power3.out", delay: 0.55 });
        gsap.utils.toArray<HTMLElement>(".reveal-word").forEach((word) => gsap.fromTo(word, { yPercent: 115 }, {
          yPercent: 0, duration: 0.72, ease: "expo.out", scrollTrigger: { trigger: word.parentElement, start: "top 86%", once: true },
        }));
        gsap.utils.toArray<HTMLElement>(".rise-in").forEach((el) => gsap.fromTo(el, { y: 28, opacity: 0 }, {
          y: 0, opacity: 1, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%", once: true },
        }));
        if (trackRef.current && window.matchMedia("(min-width: 900px)").matches) {
          const track = trackRef.current;
          gsap.to(track, { x: () => -(track.scrollWidth - window.innerWidth), ease: "none", scrollTrigger: { trigger: ".features-section", start: "top top", end: () => `+=${track.scrollWidth - window.innerWidth}`, scrub: 1, pin: true, invalidateOnRefresh: true } });
        }
      }
    });
    const onScroll = () => {
      const y = window.scrollY;
      setHeaderVisible(y < 40 || y < previousY.current);
      previousY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); ctx.revert(); };
  }, []);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduced) return;
    const move = (event: PointerEvent) => setCursor({ x: event.clientX, y: event.clientY, visible: true });
    const leave = () => setCursor((c) => ({ ...c, visible: false }));
    const magnets = Array.from(document.querySelectorAll<HTMLElement>(".landing .button, .landing .text-link, .landing .nav-login"));
    const magnetMoves = magnets.map((element) => {
      const onMove = (event: PointerEvent) => {
        const rect = element.getBoundingClientRect();
        gsap.to(element, { x: (event.clientX - rect.left - rect.width / 2) * 0.12, y: (event.clientY - rect.top - rect.height / 2) * 0.12, duration: 0.38, ease: "power3.out" });
      };
      const onLeave = () => gsap.to(element, { x: 0, y: 0, duration: 0.55, ease: "elastic.out(1, 0.45)" });
      element.addEventListener("pointermove", onMove);
      element.addEventListener("pointerleave", onLeave);
      return () => { element.removeEventListener("pointermove", onMove); element.removeEventListener("pointerleave", onLeave); };
    });
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    return () => { window.removeEventListener("pointermove", move); document.removeEventListener("pointerleave", leave); magnetMoves.forEach((remove) => remove()); gsap.killTweensOf(magnets); };
  }, []);

  const closeMenu = () => setMenuOpen(false);

  return (
    <main className="landing" id="main">
      <div className={`custom-cursor${cursor.visible ? " is-visible" : ""}`} style={{ transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)` }} aria-hidden="true" />
      <header className={`landing-header${headerVisible ? " header-visible" : " header-hidden"}`}>
        <Link href="/" className="landing-brand" aria-label="PriceWatch home"><span className="brand-mark"><TrendingDown size={19} strokeWidth={2.4} /></span><span>pricewatch</span></Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          <a href="#how-it-works" onClick={scrollToSection}>How it works</a><a href="#features" onClick={scrollToSection}>What you get</a><a href="#account" onClick={scrollToSection}>Your watchlist</a><a href="#about" onClick={scrollToSection}>Why PriceWatch</a>
        </nav>
        <div className="header-actions">
          {account ? (
            <div className="account-menu" onMouseEnter={() => setAccountOpen(true)} onMouseLeave={() => setAccountOpen(false)} onFocus={() => setAccountOpen(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setAccountOpen(false); }} onKeyDown={(event) => { if (event.key === "Escape") setAccountOpen(false); }}>
              <button type="button" className="account-trigger" aria-haspopup="menu" aria-expanded={accountOpen} onClick={() => setAccountOpen((open) => !open)}>
                <span className="account-avatar">{account.name.slice(0, 1).toUpperCase()}</span><span className="account-name">{account.name}</span><ChevronDown size={14} aria-hidden />
              </button>
              {accountOpen && <div className="account-dropdown" role="menu"><div className="account-dropdown-user"><strong>{account.name}</strong><span>{account.email}</span></div><Link href="/settings" role="menuitem" onClick={() => setAccountOpen(false)}><UserRound size={16} aria-hidden /> Profile</Link><Link href="/dashboard" role="menuitem" onClick={() => setAccountOpen(false)}><LayoutDashboard size={16} aria-hidden /> Dashboard</Link><button type="button" role="menuitem" onClick={() => void logout()} disabled={loggingOut}><LogOut size={16} aria-hidden /> {loggingOut ? "Signing out…" : "Log out"}</button></div>}
            </div>
          ) : <><Link href="/login" className="nav-login">Sign in</Link><Link href="/signup" className="button button-dark nav-cta">Sign up <ArrowUpRight size={15} /></Link></>}
        </div>
        <button className="menu-toggle" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => { setMenuOpen(!menuOpen); setHeaderVisible(true); }}>{menuOpen ? <X /> : <Menu />}</button>
      </header>
      <div className={`mobile-menu${menuOpen ? " mobile-menu-open" : ""}`} aria-hidden={!menuOpen} inert={!menuOpen}>
        <a href="#how-it-works" onClick={(event) => { scrollToSection(event); closeMenu(); }}>How it works <span>01</span></a><a href="#features" onClick={(event) => { scrollToSection(event); closeMenu(); }}>What you get <span>02</span></a><a href="#account" onClick={(event) => { scrollToSection(event); closeMenu(); }}>Your watchlist <span>03</span></a><a href="#about" onClick={(event) => { scrollToSection(event); closeMenu(); }}>Why PriceWatch <span>04</span></a>
        {account ? <div className="mobile-account"><div className="mobile-account-heading"><span className="account-avatar">{account.name.slice(0, 1).toUpperCase()}</span><span><strong>{account.name}</strong><small>{account.email}</small></span></div><Link href="/settings" onClick={closeMenu}><UserRound size={17} aria-hidden /> Profile</Link><Link href="/dashboard" onClick={closeMenu}><LayoutDashboard size={17} aria-hidden /> Dashboard</Link><button type="button" onClick={() => void logout()} disabled={loggingOut}><LogOut size={17} aria-hidden /> {loggingOut ? "Signing out…" : "Log out"}</button></div> : <div className="mobile-menu-actions"><Link href="/login" onClick={closeMenu}>Sign in</Link><Link href="/signup" className="button button-dark" onClick={closeMenu}>Sign up <ArrowRight size={16} /></Link></div>}
      </div>

      <section className="hero-section" aria-labelledby="hero-title">
        <div className="hero-topline"><span>PRICE INTELLIGENCE, FOR EVERYDAY INDIA</span><span className="availability"><i /> TRACKING THE NEXT DROP</span></div>
        <div className="hero-copy">
          <p className="eyebrow hero-meta"><span>01 / SHOP WITH CONTEXT</span><span>AMAZON · FLIPKART · AND MORE</span></p>
          <h1 id="hero-title"><div className="desktop-heading"><span className="heading-line"><span className="intro-word">Buy it</span> <span className="intro-word">when</span></span><span className="heading-line"><span className="intro-word">the price</span> <em className="intro-word">is right.</em></span></div><div className="mobile-heading"><span className="heading-line"><span className="intro-word">Buy it</span></span><span className="heading-line"><span className="intro-word">when the</span></span><span className="heading-line"><span className="intro-word">price <em>is right.</em></span></span></div></h1>
          <div className="hero-bottom">
            <p className="hero-description hero-meta">Prices move. Your decision doesn’t have to be a guess. Track products, compare stores and get a heads-up when the number comes down.</p>
            <div className="hero-actions hero-meta"><Link href={account ? "/dashboard" : "/signup"} className="button button-accent">{account ? "Open your dashboard" : "Track your first product"} <ArrowRight size={17} /></Link><span>{account ? "Your watches and alerts" : <>No card required <b>·</b> Free to start</>}</span></div>
          </div>
        </div>
        <div className="hero-visual" aria-label="Illustration of a product price trending down over time">
          <PriceScene />
          <div className="scene-label scene-label-top"><span>PRICE HISTORY / 30 DAYS</span><span>— LIVE SIGNAL</span></div>
          <div className="scene-product"><span className="product-index">01 / PRODUCT WATCH</span><strong>Price, in perspective.</strong><span>Amazon India <i>↗</i> Flipkart <i>↗</i> Croma</span></div>
          <div className="scene-price"><span>TRACKED PRICE</span><strong>₹ 54,990</strong><small>↓ 18% this month</small></div>
          <div className="scene-axis"><span>30 DAYS AGO</span><span>TODAY</span></div>
        </div>
        <a className="scroll-cue" href="#manifesto" onClick={scrollToSection}><span>SCROLL TO SEE THE DIFFERENCE</span><ArrowDown size={15} /></a>
      </section>

      <section id="manifesto" className="manifesto-section" aria-labelledby="manifesto-title">
        <div className="section-rail"><span>02 / THE BETTER BUY</span><span>PRICEWATCH POINT OF VIEW</span></div>
        <div className="manifesto-content"><p className="eyebrow">A LITTLE MORE CONTEXT. A LOT LESS GUESSWORK.</p><h2 id="manifesto-title"><WordReveal>Good timing is not luck.</WordReveal><br /><span className="muted-line"><WordReveal>It is knowing what a fair price looks like.</WordReveal></span></h2><div className="manifesto-foot"><span className="manifesto-mark">PW—01</span><p>From the first listing to the moment the price drops, keep the decision in your hands.</p></div></div>
      </section>

      <section id="features" className="features-section" aria-labelledby="features-title">
        <div className="features-intro"><span className="eyebrow">03 / BUILT FOR THE BUYING MOMENT</span><h2 id="features-title">Less hunting.<br /><em>Better timing.</em></h2><p>Everything you need to make the call with confidence. No spreadsheet required.</p><span className="horizontal-note">FOUR WAYS TO BUY WITH CONTEXT <ArrowRight size={14} /></span></div>
        <div className="feature-track" ref={trackRef}>
          {features.map((feature, i) => <article className={`feature-panel feature-panel-${i + 1}`} key={feature.n}><div className="feature-panel-top"><span>{feature.n} / 04</span><span>{feature.tag}</span></div><div className="feature-art" aria-hidden="true"><div className={`feature-glyph glyph-${i + 1}`}><span>{i === 0 ? "₹" : i === 1 ? "↘" : i === 2 ? "↓" : "≈"}</span></div><div className="feature-art-line" /></div><div className="feature-panel-bottom"><h3>{feature.title}</h3><p>{feature.text}</p></div></article>)}
        </div>
      </section>

      <section id="how-it-works" className="process-section" aria-labelledby="process-title">
        <div className="section-rail"><span>04 / FROM LINK TO RIGHT MOMENT</span><span>THREE SIMPLE STEPS</span></div>
        <div className="process-layout"><div className="process-heading"><p className="eyebrow">YOUR NEXT GOOD BUY STARTS HERE</p><h2 id="process-title"><WordReveal>Set it up once.</WordReveal><br /><em><WordReveal>Then get on with your day.</WordReveal></em></h2><Link className="text-link" href={account ? "/dashboard" : "/signup"}>{account ? "Go to dashboard" : "Start your watch"} <ArrowUpRight size={16} /></Link></div>
          <ol className="process-list"><li className="rise-in"><span className="step-no">01</span><div><h3>Paste a product link</h3><p>Drop in a link from Amazon. We’ll find the product and get its watch started.</p></div><span className="step-symbol">↳</span></li><li className="rise-in"><span className="step-no">02</span><div><h3>Choose your number</h3><p>Check the price history, compare available stores and set the price that works for you.</p></div><span className="step-symbol">⌁</span></li><li className="rise-in"><span className="step-no">03</span><div><h3>Get the heads-up</h3><p>We keep checking. When the price reaches your target, we’ll let you know.</p></div><span className="step-symbol">↗</span></li></ol>
        </div>
      </section>

      <section className="conditions-section" aria-labelledby="conditions-title">
        <div className="section-rail"><span>05 / YOUR WATCH, YOUR RULES</span><span>SET THE SIGNAL</span></div>
        <div className="conditions-layout">
          <div className="conditions-copy rise-in"><p className="eyebrow">NOT EVERY PRICE DROP IS YOUR PRICE</p><h2 id="conditions-title">Choose what<br /><em>counts as a deal.</em></h2><p>Set a target that feels right for your budget. Add the signals you care about, then leave the checking to PriceWatch.</p><Link className="text-link" href={account ? "/dashboard" : "/signup"}>{account ? "Manage your watches" : "Create your first watch"} <ArrowUpRight size={16} /></Link></div>
          <div className="condition-list" aria-label="Available price alert conditions">
            <article className="condition-row rise-in"><span className="condition-index">01</span><div><h3>Your target price</h3><p>Choose the number you’re happy to pay. Get notified when a tracked price reaches it.</p></div><span className="condition-mark">₹↓</span></article>
            <article className="condition-row rise-in"><span className="condition-index">02</span><div><h3>A discount threshold</h3><p>Set a percentage drop that matters to you, so small fluctuations don’t steal your attention.</p></div><span className="condition-mark">%↓</span></article>
            <article className="condition-row rise-in"><span className="condition-index">03</span><div><h3>A new lowest price</h3><p>Keep an eye out for a fresh low in the product’s recorded price history.</p></div><span className="condition-mark">↘</span></article>
          </div>
        </div>
        <div className="condition-delivery"><span>DELIVER THE ALERT WHERE YOU’LL SEE IT</span><div><span>Email</span><span>Telegram</span><span>Discord</span></div></div>
      </section>

      <section id="about" className="proof-section" aria-label="Supported stores and product capabilities"><div className="proof-copy rise-in"><span className="eyebrow">MADE FOR THE WAY INDIA SHOPS</span><h2>One watch.<br /><em>More places to look.</em></h2><p>Start with Amazon. See comparable offers from Flipkart, Croma, Reliance Digital and more—when available for your product.</p><Link href={account ? "/dashboard" : "/signup"} className="text-link">{account ? "Review your tracked products" : "See what your product costs"} <ArrowUpRight size={16} /></Link></div><div className="proof-markets rise-in"><span className="market-label">MARKETPLACES WE CHECK</span><div className="market-row"><span>amazon<span className="market-dot">.</span></span><span>Flipkart</span></div><div className="market-row"><span className="market-croma">croma</span><span className="market-reliance">Reliance <b>Digital</b></span></div><div className="market-foot"><span>AND OTHER LISTINGS, WHEN FOUND</span><span>₹ INR / INDIA</span></div></div></section>

      <section id="account" className="account-section" aria-labelledby="account-title">
        <div className="section-rail"><span>06 / YOUR BUYING CONTEXT</span><span>WATCHES · ALERTS · HISTORY</span></div>
        <div className="account-layout">
          <div className="account-copy rise-in"><p className="eyebrow">PICK UP WHERE YOU LEFT OFF</p><h2 id="account-title">Your shortlist,<br /><em>with a memory.</em></h2><p>Keep the products you’re considering together. Come back to the price trend, your target and the alerts that have already fired before you make the call.</p><Link className="text-link" href={account ? "/settings" : "/signup"}>{account ? "View your account" : "Start a watchlist"} <ArrowUpRight size={16} /></Link></div>
          <div className="account-timeline" aria-label="What you can revisit in your PriceWatch account">
            <article className="account-row rise-in"><span>01</span><div><small>YOUR WATCHLIST</small><h3>What you’re waiting on</h3><p>See active and paused product watches together, with the latest tracked price and target.</p></div><i aria-hidden="true">↗</i></article>
            <article className="account-row rise-in"><span>02</span><div><small>ALERT HISTORY</small><h3>What changed while you were away</h3><p>Review past price alerts and revisit the products that moved.</p></div><i aria-hidden="true">↘</i></article>
            <article className="account-row rise-in"><span>03</span><div><small>YOUR ACCOUNT</small><h3>One place for your details</h3><p>Update your profile and notification preferences when your needs change.</p></div><i aria-hidden="true">→</i></article>
          </div>
        </div>
      </section>

      <section id="faq" className="faq-section" aria-labelledby="faq-title">
        <div className="section-rail"><span>07 / GOOD QUESTIONS</span><span>PRICEWATCH, EXPLAINED</span></div>
        <div className="faq-layout"><div className="faq-heading"><p className="eyebrow">BEFORE YOU START TRACKING</p><h2 id="faq-title">A few things<br /><em>worth knowing.</em></h2><p>Clear answers about watches, stores and alerts.</p></div><div className="faq-list">
          <details><summary>Which stores can I track?</summary><p>Start with an Amazon India product link. PriceWatch can look for matching listings across Flipkart, Croma, Reliance Digital and other supported stores.</p></details>
          <details><summary>How often does PriceWatch check?</summary><p>Choose a check interval for your product: every 1, 6, 12 or 24 hours.</p></details>
          <details><summary>Where can I receive an alert?</summary><p>Choose from email, Telegram or Discord in your alert settings. Connect the channel you want to use.</p></details>
          <details><summary>Can I pause a product watch?</summary><p>Yes. Pause a watch whenever you like, then resume it when you want PriceWatch to check again.</p></details>
        </div></div>
      </section>

      <section className="closing-section"><div className="closing-orbit" aria-hidden="true"><span /><span /><span /></div><div className="closing-content"><span className="eyebrow">THE NEXT DROP COULD BE YOURS</span><h2>Wait for the<br /><em>right number.</em></h2><p>Start with one product. We’ll watch the price while you do anything else.</p><Link href={account ? "/dashboard" : "/signup"} className="button button-light">{account ? "Open your dashboard" : "Create your free account"} <ArrowRight size={17} /></Link><span className="closing-note">{account ? "YOUR WATCHES AND PRICE ALERTS" : <>NO CARD REQUIRED <i>·</i> SET UP IN A MINUTE</>}</span></div><div className="closing-index">PRICEWATCH / 2026</div></section>

      <footer className="landing-footer"><div className="footer-top"><Link href="/" className="footer-wordmark">pricewatch<span>®</span></Link><p>Buy it when<br />the price is right.</p><div className="footer-links"><a href="#how-it-works" onClick={scrollToSection}>How it works</a><a href="#features" onClick={scrollToSection}>What you get</a><a href="#account" onClick={scrollToSection}>Your watchlist</a><a href="#faq" onClick={scrollToSection}>FAQs</a>{account ? <><Link href="/settings">Profile</Link><Link href="/dashboard">Dashboard <ArrowUpRight size={13} /></Link></> : <><Link href="/login">Sign in</Link><Link href="/signup">Sign up <ArrowUpRight size={13} /></Link></>}</div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} PRICEWATCH. MADE FOR BETTER TIMING.</span><a href="#main" onClick={scrollToSection}>BACK TO TOP ↑</a><span>INDIA / ₹ INR</span></div></footer>
    </main>
  );
}
