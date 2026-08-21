/**
 * Page flip animation controller.
 */
window.PageFlip = (() => {
  let animationEnabled = true;
  let animationSpeed = 400;

  return {
    setEnabled(enabled) { animationEnabled = enabled; },
    setSpeed(ms) { animationSpeed = ms; },

    /**
     * Animate a page transition.
     * @param {HTMLElement} container - the flip container
     * @param {'forward'|'backward'} direction
     * @param {Function} renderNewPage - async callback to render new page
     */
    async flip(container, direction, renderNewPage) {
      if (!animationEnabled) {
        await renderNewPage();
        return;
      }

      // Add flip class
      container.classList.add(direction === 'forward' ? 'flipping-forward' : 'flipping-backward');
      container.style.setProperty('--flip-duration', `${animationSpeed}ms`);

      // Wait half duration, then swap page
      await new Promise(r => setTimeout(r, animationSpeed / 2));
      await renderNewPage();

      // Remove class after full duration
      await new Promise(r => setTimeout(r, animationSpeed / 2));
      container.classList.remove('flipping-forward', 'flipping-backward');
    },
  };
})();
