/**
 * 3D Physical Page Flip Animation Controller
 * Simulates physical paper turning around the book spine axis with realistic lighting,
 * dynamic curvature illusion, and opposite page shadow falloff.
 */
window.PageFlip = (() => {
  let _animationEnabled = true;
  let _animationSpeed = 450; // ms
  let _isAnimating = false;

  return {
    setEnabled(enabled) { _animationEnabled = !!enabled; },
    setSpeed(ms) { _animationSpeed = parseInt(ms, 10) || 450; },
    isAnimating() { return _isAnimating; },

    /**
     * Executes a realistic 3D physical page flip.
     * @param {Object} options
     * @param {HTMLElement} options.bookSpread - the spread container (.fb-book-spread)
     * @param {'forward'|'backward'} options.direction
     * @param {HTMLCanvasElement|HTMLElement|string} options.frontContent - front face content
     * @param {HTMLCanvasElement|HTMLElement|string} options.backContent - back face content
     * @param {Function} options.onComplete - async callback after animation completes
     */
    async flip(options) {
      if (!_animationEnabled) {
        if (options.onComplete) await options.onComplete();
        return;
      }
      if (_isAnimating) return;
      _isAnimating = true;

      const { bookSpread, direction, frontContent, backContent, onComplete } = options;
      if (!bookSpread) {
        _isAnimating = false;
        if (onComplete) await options.onComplete();
        return;
      }

      const isForward = direction === 'forward';
      const leaf = document.createElement('div');
      leaf.className = `fb-leaf ${isForward ? 'fb-leaf-forward' : 'fb-leaf-backward'}`;

      const faceFront = document.createElement('div');
      faceFront.className = 'fb-leaf-face fb-leaf-front';
      if (frontContent instanceof HTMLElement) {
        faceFront.appendChild(frontContent);
      } else if (typeof frontContent === 'string') {
        faceFront.innerHTML = frontContent;
      }

      const faceBack = document.createElement('div');
      faceBack.className = 'fb-leaf-face fb-leaf-back';
      if (backContent instanceof HTMLElement) {
        faceBack.appendChild(backContent);
      } else if (typeof backContent === 'string') {
        faceBack.innerHTML = backContent;
      }

      const lighting = document.createElement('div');
      lighting.className = 'fb-leaf-lighting';

      const shadow = document.createElement('div');
      shadow.className = `fb-page-shadow ${isForward ? 'fb-page-shadow-left' : 'fb-page-shadow-right'}`;
      shadow.style.opacity = '0';

      leaf.appendChild(faceFront);
      leaf.appendChild(faceBack);
      leaf.appendChild(lighting);
      bookSpread.appendChild(leaf);
      bookSpread.appendChild(shadow);

      const startTime = performance.now();
      const duration = _animationSpeed;

      function easeInOutCubic(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      }

      await new Promise((resolve) => {
        function animate(currentTime) {
          const elapsed = currentTime - startTime;
          const progress = Math.min(elapsed / duration, 1.0);
          const eased = easeInOutCubic(progress);

          const targetAngle = isForward ? -180 * eased : 180 * eased;
          const bendFactor = Math.sin(progress * Math.PI);
          const skewAngle = (isForward ? -1 : 1) * bendFactor * 3.5;

          leaf.style.transform = `rotateY(${targetAngle}deg) skewY(${skewAngle}deg)`;

          if (progress < 0.5) {
            const lightOpacity = Math.sin(progress * Math.PI) * 0.35;
            lighting.style.background = isForward
              ? `linear-gradient(to right, rgba(0,0,0,${lightOpacity}) 0%, rgba(255,255,255,${lightOpacity * 0.8}) 100%)`
              : `linear-gradient(to left, rgba(0,0,0,${lightOpacity}) 0%, rgba(255,255,255,${lightOpacity * 0.8}) 100%)`;
          } else {
            const lightOpacity = Math.sin(progress * Math.PI) * 0.35;
            lighting.style.background = isForward
              ? `linear-gradient(to left, rgba(0,0,0,${lightOpacity}) 0%, rgba(255,255,255,${lightOpacity * 0.8}) 100%)`
              : `linear-gradient(to right, rgba(0,0,0,${lightOpacity}) 0%, rgba(255,255,255,${lightOpacity * 0.8}) 100%)`;
          }

          shadow.style.opacity = (bendFactor * 0.45).toString();

          if (progress < 1.0) {
            requestAnimationFrame(animate);
          } else {
            resolve();
          }
        }

        requestAnimationFrame(animate);
      });

      if (leaf.parentNode) leaf.parentNode.removeChild(leaf);
      if (shadow.parentNode) shadow.parentNode.removeChild(shadow);

      if (onComplete) {
        await onComplete();
      }

      _isAnimating = false;
    }
  };
})();
