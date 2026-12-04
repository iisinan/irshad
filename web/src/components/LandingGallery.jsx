import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Maximize2, Pause, Play, Sparkles, X } from 'lucide-react';
import { fetchGalleryImages } from '../services/api';

const SLIDE_DURATION_MS = 4500;
const SWIPE_THRESHOLD_PX = 40;

export default function LandingGallery() {
  const [slides, setSlides] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [slideFormats, setSlideFormats] = useState({});
  const dragStartX = useRef(null);
  const didSwipe = useRef(false);

  const handleImageLoad = useCallback((id, img) => {
    const w = img?.naturalWidth || 0;
    const h = img?.naturalHeight || 0;
    if (!w || !h) return;
    const ratio = w / h;
    let kind = 'landscape';
    if (ratio < 0.72) kind = 'story';
    else if (ratio <= 0.92) kind = 'instagram';
    else if (ratio <= 1.15) kind = 'square';
    setSlideFormats((prev) => (prev[id]?.kind === kind ? prev : { ...prev, [id]: { ratio, kind } }));
  }, []);

  useEffect(() => {
    let mounted = true;
    fetchGalleryImages()
      .then((res) => {
        if (!mounted) return;
        const list = Array.isArray(res?.data) ? res.data : [];
        setSlides(list);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const count = slides.length;

  const goTo = useCallback(
    (index) => {
      if (count <= 0) return;
      setActiveIndex(((index % count) + count) % count);
    },
    [count]
  );

  const goNext = useCallback(() => goTo(activeIndex + 1), [activeIndex, goTo]);
  const goPrev = useCallback(() => goTo(activeIndex - 1), [activeIndex, goTo]);

  const handlePointerStart = (clientX) => {
    dragStartX.current = clientX;
    didSwipe.current = false;
  };

  const handlePointerEnd = (clientX) => {
    if (dragStartX.current === null || count <= 1) {
      dragStartX.current = null;
      return;
    }
    const deltaX = clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(deltaX) >= SWIPE_THRESHOLD_PX) {
      didSwipe.current = true;
      if (deltaX < 0) goNext();
      else goPrev();
    }
  };

  useEffect(() => {
    if (count <= 1 || isPaused || lightboxOpen) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, SLIDE_DURATION_MS);
    return () => clearInterval(timer);
  }, [count, isPaused, lightboxOpen]);

  useEffect(() => {
    if (!lightboxOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, goNext, goPrev]);

  if (count === 0) return null;

  const current = slides[activeIndex] || slides[0];
  const currentFormat = slideFormats[current?.id] || { kind: 'landscape', ratio: 16 / 9 };
  const hasText = Boolean(current.title || current.caption);

  return (
    <div className="lp-gallery-shell">
      <div className="lp-section-head">
        <div>
          <div className="lp-section-kicker">
            <Sparkles size={13} aria-hidden="true" /> Inside Irshad
          </div>
          <h2 className="lp-section-title">Moments, milestones &amp; community</h2>
        </div>

        {count > 1 && (
          <div className="lp-gallery-controls">
            <button
              type="button"
              className="lp-gallery-icon-btn"
              onClick={() => setIsPaused((p) => !p)}
              aria-label={isPaused ? 'Resume slideshow' : 'Pause slideshow'}
              title={isPaused ? 'Resume slideshow' : 'Pause slideshow'}
            >
              {isPaused ? <Play size={15} /> : <Pause size={15} />}
            </button>
            <button
              type="button"
              className="lp-gallery-icon-btn"
              onClick={goPrev}
              aria-label="Previous slide"
            >
              <ChevronLeft size={17} />
            </button>
            <span className="lp-gallery-counter">
              {String(activeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
            </span>
            <button
              type="button"
              className="lp-gallery-icon-btn"
              onClick={goNext}
              aria-label="Next slide"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        )}
      </div>

      <div className="lp-gallery-frame">
        {/* Ambient blurred glow behind stage */}
        <div
          className="lp-gallery-ambient"
          style={{ backgroundImage: `url(${current.image_url})` }}
          aria-hidden="true"
        />

        {/* Main Slideshow Viewport */}
        <div
          className={`lp-gallery-stage is-${currentFormat.kind}`}
          onTouchStart={(e) => handlePointerStart(e.touches[0].clientX)}
          onTouchEnd={(e) => handlePointerEnd(e.changedTouches[0].clientX)}
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse') handlePointerStart(e.clientX);
          }}
          onPointerUp={(e) => {
            if (e.pointerType === 'mouse') handlePointerEnd(e.clientX);
          }}
          onClick={() => {
            if (didSwipe.current) {
              didSwipe.current = false;
              return;
            }
            setLightboxOpen(true);
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              goNext();
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              goPrev();
            } else if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setLightboxOpen(true);
            }
          }}
          aria-label={`View ${current.title || 'gallery image'} in fullscreen`}
        >
          <div
            className="lp-gallery-stage-backdrop"
            style={{ backgroundImage: `url(${current.image_url})` }}
            aria-hidden="true"
          />

          {slides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            const fmt = slideFormats[slide.id] || { kind: 'landscape' };
            return (
              <div
                key={slide.id}
                className={`lp-gallery-slide is-${fmt.kind} ${isActive ? 'is-active' : ''}`}
                aria-hidden={!isActive}
              >
                <img
                  src={slide.image_url}
                  alt={slide.title || `Irshad gallery image ${idx + 1}`}
                  className="lp-gallery-img"
                  loading="eager"
                  onLoad={(e) => handleImageLoad(slide.id, e.currentTarget)}
                />
              </div>
            );
          })}

          <div className="lp-gallery-scrim" aria-hidden="true" />

          {/* On-stage Prev / Next arrows */}
          {count > 1 && (
            <>
              <button
                type="button"
                className="lp-gallery-stage-nav is-prev"
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                aria-label="Previous slide"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                type="button"
                className="lp-gallery-stage-nav is-next"
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                aria-label="Next slide"
              >
                <ChevronRight size={20} />
              </button>
            </>
          )}

          {/* Expand button */}
          <button
            type="button"
            className="lp-gallery-expand"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxOpen(true);
            }}
            aria-label="Open fullscreen view"
          >
            <Maximize2 size={15} />
          </button>

          {/* Floating Frosted Caption Card */}
          {(current.title || current.caption || current.badge) && (
            <div key={current.id} className={`lp-gallery-caption ${!hasText ? 'is-badge-only' : ''}`}>
              {current.badge && <span className="lp-gallery-badge" style={{ marginBottom: hasText ? 6 : 0 }}>{current.badge}</span>}
              {current.title && <h3 className="lp-gallery-caption-title">{current.title}</h3>}
              {current.caption && <p className="lp-gallery-caption-text">{current.caption}</p>}
            </div>
          )}

          {/* Animated Slide Progress Bar */}
          {count > 1 && (
            <div className="lp-gallery-progress-track" aria-hidden="true">
              <div
                key={`${activeIndex}-${isPaused ? 'paused' : 'play'}`}
                className={`lp-gallery-progress-fill ${isPaused ? 'is-paused' : ''}`}
                style={{ animationDuration: `${SLIDE_DURATION_MS}ms` }}
              />
            </div>
          )}
        </div>

        {/* Thumbnail Filmstrip */}
        {count > 1 && (
          <div className="lp-gallery-thumbs" role="tablist" aria-label="Gallery slides">
            {slides.map((slide, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => goTo(idx)}
                  className={`lp-gallery-thumb ${isActive ? 'is-active' : ''}`}
                >
                  <img
                    src={slide.image_url}
                    alt={slide.title || `Slide ${idx + 1}`}
                    loading="eager"
                  />
                  {slide.title && <span className="lp-gallery-thumb-label">{slide.title}</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox */}
      {lightboxOpen &&
        createPortal(
          <div
            className="lp-gallery-lightbox"
            onClick={() => {
              if (didSwipe.current) {
                didSwipe.current = false;
                return;
              }
              setLightboxOpen(false);
            }}
            onTouchStart={(e) => handlePointerStart(e.touches[0].clientX)}
            onTouchEnd={(e) => handlePointerEnd(e.changedTouches[0].clientX)}
            role="dialog"
            aria-modal="true"
            aria-label={current.title || 'Gallery viewer'}
          >
            <button
              type="button"
              className="lp-gallery-lb-close"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close fullscreen gallery"
            >
              <X size={20} />
            </button>
            {count > 1 && (
              <>
                <button
                  type="button"
                  className="lp-gallery-lb-nav is-prev"
                  onClick={(e) => {
                    e.stopPropagation();
                    goPrev();
                  }}
                  aria-label="Previous image"
                >
                  <ChevronLeft size={24} />
                </button>
                <button
                  type="button"
                  className="lp-gallery-lb-nav is-next"
                  onClick={(e) => {
                    e.stopPropagation();
                    goNext();
                  }}
                  aria-label="Next image"
                >
                  <ChevronRight size={24} />
                </button>
              </>
            )}
            <div className="lp-gallery-lb-body" onClick={(e) => e.stopPropagation()}>
              <img src={current.image_url} alt={current.title || 'Gallery image'} />
              {(current.title || current.caption) && (
                <div className="lp-gallery-lb-caption">
                  {current.title && <strong>{current.title}</strong>}
                  {current.caption && <span>{current.caption}</span>}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
