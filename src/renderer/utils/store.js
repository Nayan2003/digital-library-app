/**
 * Simple reactive state store for the renderer.
 */
window.store = (() => {
  const _state = {
    currentView: 'dashboard',
    currentSection: null,
    currentBook: null,
    settings: {},
    stats: null,
    readerOpen: false,
  };
  const _listeners = {};

  return {
    get(key) { return _state[key]; },
    set(key, value) {
      _state[key] = value;
      if (_listeners[key]) {
        _listeners[key].forEach(fn => fn(value));
      }
    },
    on(key, fn) {
      if (!_listeners[key]) _listeners[key] = [];
      _listeners[key].push(fn);
    },
    off(key, fn) {
      if (_listeners[key]) {
        _listeners[key] = _listeners[key].filter(f => f !== fn);
      }
    },
    getState() { return { ..._state }; },
  };
})();
