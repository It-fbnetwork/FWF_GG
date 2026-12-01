import EmblaCarousel, { type EmblaCarouselType } from "embla-carousel";

type Settings = {
  cellAlign?: "start" | "left" | "center" | "end" | "right";
  freeScroll?: boolean;
  wrapAround?: boolean;
  contain?: boolean;
  autoPlay?: boolean | number;
  pauseAutoPlayOnHover?: boolean;
  prevNextButtons?: boolean;
  adaptiveHeight?: boolean;
  dragThreshold?: number;
  pageDots?: boolean;
  draggable?: boolean;
  rightToLeft?: boolean;
  selectedAttraction?: number;
  friction?: number;
  percentPosition?: boolean;
};

function arrow(direction: "previous" | "next") {
  const control = document.createElement("button");
  control.type = "button";
  control.className = `flickity-button flickity-prev-next-button ${direction}`;
  control.setAttribute("aria-label", direction === "previous" ? "Trước" : "Tiếp");
  control.innerHTML = `<svg class="flickity-button-icon" viewBox="0 0 100 100" aria-hidden="true"><path class="arrow" d="M 10,50 L 60,100 L 70,90 L 30,50 L 70,10 L 60,0 Z"${direction === "next" ? ' transform="translate(100,100) rotate(180)"' : ""}/></svg>`;
  return control;
}

export function startCarousel(slider: HTMLElement) {
  let settings: Settings;
  try {
    settings = JSON.parse(slider.dataset.flickityOptions ?? "{}") as Settings;
  } catch {
    return () => {};
  }

  const slides = Array.from(slider.children).filter((child): child is HTMLElement =>
    child instanceof HTMLElement && child.tagName !== "STYLE");
  if (slides.length < 2) return () => {};

  const feedbackCarousel = slider.hasAttribute("data-feedback-carousel");
  const viewport = document.createElement("div");
  const track = document.createElement("div");
  viewport.className = "original-carousel-viewport flickity-viewport";
  track.className = "original-carousel-track flickity-slider";
  track.append(...slides);
  viewport.append(track);
  slider.prepend(viewport);
  slider.classList.add("flickity-enabled");
  if (settings.draggable !== false) slider.classList.add("is-draggable");
  if (settings.rightToLeft) viewport.dir = "rtl";
  viewport.tabIndex = 0;
  viewport.setAttribute("aria-label", "Nội dung trình chiếu");

  const prev = arrow("previous");
  const next = arrow("next");
  const dots = document.createElement("ol");
  dots.className = "flickity-page-dots";
  if (settings.prevNextButtons !== false) slider.append(prev, next);
  if (settings.pageDots !== false) slider.append(dots);

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const align = settings.cellAlign === "left" ? "start" : settings.cellAlign === "right" ? "end" : settings.cellAlign;
  const carousel = EmblaCarousel(viewport, {
    align: align ?? "center",
    loop: settings.wrapAround && !feedbackCarousel,
    dragFree: settings.freeScroll,
    watchDrag: settings.draggable !== false,
    ...(feedbackCarousel && { duration: 18 }),
    dragThreshold: settings.dragThreshold,
    direction: settings.rightToLeft ? "rtl" : "ltr",
    containScroll: settings.contain && !settings.wrapAround ? "trimSnaps" : false,
  });

  let moveFrame = 0;
  let velocity = 0;

  function resetMovement() {
    window.cancelAnimationFrame(moveFrame);
    track.style.translate = "";
    velocity = 0;
  }

  function center(slide: HTMLElement) {
    const rect = slide.getBoundingClientRect();
    return rect.left + rect.width / 2;
  }

  function select(index: number) {
    const count = carousel.scrollSnapList().length;
    const nextIndex = settings.wrapAround ? (index + count) % count : Math.max(0, Math.min(index, count - 1));
    if (nextIndex === carousel.selectedScrollSnap()) return;

    // Use one animation engine for the affected sliders, including when cells loop or are dragged.
    if (feedbackCarousel) {
      carousel.scrollTo(nextIndex, reducedMotion.matches || nextIndex !== index);
      return;
    }

    const target = slides[nextIndex];
    const previousCenter = center(target);
    window.cancelAnimationFrame(moveFrame);
    track.style.translate = "";
    carousel.scrollTo(nextIndex, true);
    if (reducedMotion.matches) {
      velocity = 0;
      return;
    }

    let distance = previousCenter - center(target);
    const viewportWidth = viewport.getBoundingClientRect().width;
    const attraction = settings.selectedAttraction ?? 0.025;
    const damping = 1 - (settings.friction ?? 0.28);
    let quietFrames = 0;

    function step() {
      const previous = distance;
      velocity -= distance * attraction;
      distance += velocity;
      velocity *= damping;
      const offset = settings.percentPosition !== false && viewportWidth
        ? Math.round(distance / viewportWidth * 10000) * viewportWidth / 10000
        : Math.round(distance);
      track.style.translate = `${offset}px 0`;

      quietFrames = Math.round(previous * 100) === Math.round(distance * 100) ? quietFrames + 1 : 0;
      if (quietFrames > 2) resetMovement();
      else moveFrame = window.requestAnimationFrame(step);
    }

    step();
  }

  function update(api: EmblaCarouselType) {
    const selected = api.selectedScrollSnap();
    slides.forEach((slide, index) => slide.classList.toggle("is-selected", index === selected));
    Array.from(dots.children).forEach((dot, index) => {
      dot.classList.toggle("is-selected", index === selected);
      dot.firstElementChild?.setAttribute("aria-current", index === selected ? "true" : "false");
    });
    const canRewind = feedbackCarousel && settings.wrapAround;
    prev.disabled = !canRewind && !api.canScrollPrev();
    next.disabled = !canRewind && !api.canScrollNext();
    const heights = slides.map((slide) => parseFloat(getComputedStyle(slide).height) || slide.offsetHeight);
    const height = settings.adaptiveHeight ? heights[selected] : Math.max(...heights);
    if (height) viewport.style.height = `${height}px`;
  }

  function refresh(api: EmblaCarouselType) {
    dots.replaceChildren(...api.scrollSnapList().map((_, index) => {
      const dot = document.createElement("li");
      dot.className = "dot";
      const control = document.createElement("button");
      control.type = "button";
      control.setAttribute("aria-label", `Trang ${index + 1}`);
      control.onclick = () => {
        stopAutoplay();
        select(index);
      };
      dot.append(control);
      return dot;
    }));
    update(api);
  }

  prev.onclick = () => {
    stopAutoplay();
    select(carousel.selectedScrollSnap() - 1);
  };
  next.onclick = () => {
    stopAutoplay();
    select(carousel.selectedScrollSnap() + 1);
  };
  viewport.onkeydown = (event) => {
    if (event.key === "ArrowLeft") prev.click();
    if (event.key === "ArrowRight") next.click();
  };
  carousel.on("select", update).on("reInit", (api) => {
    resetMovement();
    refresh(api);
  });
  refresh(carousel);

  const playDelay = typeof settings.autoPlay === "number" ? settings.autoPlay : 3000;
  let timer = 0;
  let stopped = false;
  let hovered = false;

  function scheduleAutoplay() {
    window.clearTimeout(timer);
    if (!settings.autoPlay || stopped || hovered || document.hidden || reducedMotion.matches) return;
    timer = window.setTimeout(() => {
      if (slider.getClientRects().length) {
        select(settings.wrapAround || carousel.canScrollNext() ? carousel.selectedScrollSnap() + 1 : 0);
      }
      scheduleAutoplay();
    }, playDelay);
  }

  function pauseOnHover() {
    if (settings.pauseAutoPlayOnHover === false) return;
    hovered = true;
    scheduleAutoplay();
  }

  function resumeAfterHover() {
    hovered = false;
    scheduleAutoplay();
  }

  function stopAutoplay() {
    stopped = true;
    window.clearTimeout(timer);
  }

  slider.addEventListener("mouseenter", pauseOnHover);
  slider.addEventListener("mouseleave", resumeAfterHover);
  document.addEventListener("visibilitychange", scheduleAutoplay);
  reducedMotion.addEventListener("change", scheduleAutoplay);
  scheduleAutoplay();

  carousel.on("pointerDown", () => {
    stopAutoplay();
    resetMovement();
  });

  return () => {
    stopAutoplay();
    resetMovement();
    slider.removeEventListener("mouseenter", pauseOnHover);
    slider.removeEventListener("mouseleave", resumeAfterHover);
    document.removeEventListener("visibilitychange", scheduleAutoplay);
    reducedMotion.removeEventListener("change", scheduleAutoplay);
    carousel.destroy();
    slider.prepend(...slides);
    viewport.remove();
    prev.remove();
    next.remove();
    dots.remove();
    slider.classList.remove("flickity-enabled", "is-draggable");
  };
}
