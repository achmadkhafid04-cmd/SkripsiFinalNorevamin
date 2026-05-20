/* ============================================================
   APP.JS — Navigation, State Management, Core Logic
   ============================================================ */

(function () {
  'use strict';

  const TOTAL_SLIDES = 11;
  let currentSlide = 0;

  // Track current section index per slide (for section-based slides)
  const sectionState = {}; // { slideIndex: currentSectionIndex }

  // ── DOM References ──
  const slidesContainer = document.getElementById('slides-container');
  const topnavTrack = document.getElementById('topnav-track');
  const statusSlide = document.getElementById('status-slide');
  const progressBar = document.getElementById('progress-bar');
  const navPrev = document.getElementById('nav-prev');
  const navNext = document.getElementById('nav-next');
  const topnavTabs = document.querySelectorAll('.topnav__tab');

  // ── Section Helpers ──
  function getSectionContainer(slideIndex) {
    return document.querySelector(`.slide[data-slide="${slideIndex}"] [data-sections]`);
  }

  function getTrack(slideIndex) {
    const container = getSectionContainer(slideIndex);
    if (!container) return null;
    return container.querySelector('.section-slide__track');
  }

  function getSections(slideIndex) {
    const track = getTrack(slideIndex);
    if (!track) return [];
    return Array.from(track.querySelectorAll('.section-page'));
  }

  function getCurrentSection(slideIndex) {
    return sectionState[slideIndex] || 0;
  }

  function setCurrentSection(slideIndex, sectionIndex) {
    sectionState[slideIndex] = sectionIndex;
  }

  function activateSection(slideIndex, sectionIndex) {
    const track = getTrack(slideIndex);
    const sections = getSections(slideIndex);
    if (!track || sections.length === 0) return;

    // Scroll the track vertically by translateY
    const offset = sectionIndex * 100;
    track.style.transform = `translateY(-${offset}%)`;

    // Mark active section
    sections.forEach((sec, i) => {
      sec.classList.toggle('active', i === sectionIndex);
    });

    setCurrentSection(slideIndex, sectionIndex);

    // Dynamically update the topnav tab text
    updateTopnavTabTitle(slideIndex, sections[sectionIndex]);
  }

  function updateTopnavTabTitle(slideIndex, activeSectionEl) {
    const tabEl = document.querySelector(`.topnav__tab[data-slide="${slideIndex}"]`);
    if (!tabEl) return;

    // Save original text once
    if (!tabEl.dataset.originalText) {
      tabEl.dataset.originalText = tabEl.textContent.trim();
    }

    let newTitle = activeSectionEl.dataset.navTitle;
    if (!newTitle) {
      // Find the most prominent title inside this specific section
      const headingEl = activeSectionEl.querySelector('h2.section-page__title, h2.teori-split__title, h2.content-slide__title');
      if (headingEl) {
        // In case there are inner span elements (like custom accents), grab just the first line of text
        newTitle = headingEl.innerText.split('\n')[0].trim();
      }
    }

    if (newTitle) {
      // Truncate if insanely long to prevent breaking navbar
      if (newTitle.length > 35) {
        newTitle = newTitle.substring(0, 35) + '...';
      }
      tabEl.textContent = newTitle;
    } else {
      // Fallback to original tab name if no section title is found
      tabEl.textContent = tabEl.dataset.originalText;
    }

    // Re-center after text change
    if (typeof slideTopnav === 'function') {
      slideTopnav();
    }
  }

  // ── Init ──
  function init() {
    // Initialize all section-based slides — activate first section
    document.querySelectorAll('[data-sections]').forEach(container => {
      const slide = container.closest('.slide');
      const slideIndex = parseInt(slide.dataset.slide);
      activateSection(slideIndex, 0);
    });

    updateUI();
    bindEvents();
  }

  // ── Navigation ──
  function goToSlide(index) {
    if (index < 0 || index >= TOTAL_SLIDES) return;

    // When jumping to a slide (via tab), reset its sections to first
    if (index !== currentSlide) {
      const sections = getSections(index);
      if (sections.length > 0) {
        activateSection(index, 0);
      }
      
      // Reset flowchart modal sequence if leaving slide 5
      if (currentSlide === 5 && window.FlowchartAPI) {
        window.FlowchartAPI.reset();
      }
    }

    currentSlide = index;
    slidesContainer.style.transform = `translateX(-${currentSlide * 100}%)`;

    // Reset scroll on scrollable containers
    const scrollable = document.querySelector(`.slide[data-slide="${currentSlide}"] .scrollable-container`);
    if (scrollable) scrollable.scrollTop = 0;

    updateUI();
  }

  function nextSlide() {
    // Intercept Flowchart Slide (index 5) for sequential modals
    if (currentSlide === 5 && window.FlowchartAPI) {
      if (window.FlowchartAPI.next()) return;
    }

    // First, check if current slide has sections
    const sections = getSections(currentSlide);
    if (sections.length > 0) {
      const currentSec = getCurrentSection(currentSlide);
      if (currentSec < sections.length - 1) {
        // Scroll down to next section
        activateSection(currentSlide, currentSec + 1);
        return;
      }
      // Already at last section — fall through to next slide
    }

    // Check if current slide has scrollable content
    const scrollable = document.querySelector(`.slide[data-slide="${currentSlide}"] .scrollable-container`);
    if (scrollable) {
      const atBottom = scrollable.scrollHeight - scrollable.scrollTop - scrollable.clientHeight < 10;
      if (!atBottom) {
        scrollable.scrollBy({ top: 200, behavior: 'smooth' });
        return;
      }
    }

    goToSlide(currentSlide + 1);
  }

  function prevSlide() {
    // Intercept Flowchart Slide (index 5) for sequential modals
    if (currentSlide === 5 && window.FlowchartAPI) {
      if (window.FlowchartAPI.prev()) return;
    }

    // First, check if current slide has sections
    const sections = getSections(currentSlide);
    if (sections.length > 0) {
      const currentSec = getCurrentSection(currentSlide);
      if (currentSec > 0) {
        // Scroll up to previous section
        activateSection(currentSlide, currentSec - 1);
        return;
      }
      // Already at first section — fall through to prev slide
    }

    // Check scrollable
    const scrollable = document.querySelector(`.slide[data-slide="${currentSlide}"] .scrollable-container`);
    if (scrollable) {
      if (scrollable.scrollTop > 10) {
        scrollable.scrollBy({ top: -200, behavior: 'smooth' });
        return;
      }
    }

    goToSlide(currentSlide - 1);
  }

  // ── UI Updates ──
  function updateUI() {
    // Progress
    const progress = ((currentSlide + 1) / TOTAL_SLIDES) * 100;
    progressBar.style.width = `${progress}%`;
    
    // Status bar
    statusSlide.textContent = `Slide ${currentSlide + 1} / ${TOTAL_SLIDES}`;

    // Nav arrows
    navPrev.disabled = currentSlide === 0;
    navNext.disabled = currentSlide === TOTAL_SLIDES - 1;

    // Top nav tabs — mark active
    topnavTabs.forEach(tab => {
      tab.classList.toggle('active', parseInt(tab.dataset.slide) === currentSlide);
    });

    // Slide the topnav track so active tab is centered
    slideTopnav();
  }

  function slideTopnav() {
    if (!topnavTrack) return;

    const activeTab = topnavTrack.querySelector('.topnav__tab.active');
    if (!activeTab) return;

    const trackParent = topnavTrack.parentElement; // .topnav
    const parentWidth = trackParent.clientWidth;
    const tabLeft = activeTab.offsetLeft;
    const tabWidth = activeTab.offsetWidth;

    // Center the active tab in the viewport
    const offset = -(tabLeft - (parentWidth / 2) + (tabWidth / 2));
    topnavTrack.style.transform = `translateX(${offset}px)`;
  }

  // ── Event Bindings ──
  function bindEvents() {
    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      
      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowDown':
          e.preventDefault();
          nextSlide();
          break;
        case 'ArrowLeft':
        case 'ArrowUp':
          e.preventDefault();
          prevSlide();
          break;
        case 'Home':
          e.preventDefault();
          goToSlide(0);
          break;
        case 'End':
          e.preventDefault();
          goToSlide(TOTAL_SLIDES - 1);
          break;
      }
    });

    // Nav arrows
    navPrev.addEventListener('click', prevSlide);
    navNext.addEventListener('click', nextSlide);

    // Top nav tab clicks
    topnavTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        goToSlide(parseInt(tab.dataset.slide));
      });
    });

    // Scroll lock for scrollable slides
    document.querySelectorAll('.scrollable-container').forEach(container => {
      container.addEventListener('wheel', (e) => {
        e.stopPropagation();
      }, { passive: true });
    });

    // Handle resize for topnav re-centering
    window.addEventListener('resize', () => slideTopnav());
  }

  // ── Expose global ──
  window.PresentationApp = {
    goToSlide,
    nextSlide,
    prevSlide,
    getCurrentSlide: () => currentSlide
  };

  // ── Boot ──
  document.addEventListener('DOMContentLoaded', init);
})();
