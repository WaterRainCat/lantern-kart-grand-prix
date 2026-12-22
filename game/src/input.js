// input.js — keyboard, mouse and touch, normalised into one
// controls object the kart physics reads, plus discrete key events
// (pause, mute, item, menu navigation) for the state machine.
(function () {
  'use strict';
  var LK = window.LK;

  var held = {};
  var pressedQueue = [];
  var touchHeld = { left: false, right: false, gas: false, brake: false, drift: false, item: false };
  var itemWasHeld = false;

  var KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'gas', KeyW: 'gas',
    ArrowDown: 'brake', KeyS: 'brake',
    ShiftLeft: 'drift', ShiftRight: 'drift',
    Space: 'item', KeyX: 'item', KeyJ: 'item'
  };

  LK.input = {
    click: null, // {x, y} in canvas coordinates, consumed by main.js

    init: function (canvas) {
      window.addEventListener('keydown', function (event) {
        if (KEYMAP[event.code] || event.code === 'Space') event.preventDefault();
        if (!event.repeat) {
          pressedQueue.push(event.code);
          if (KEYMAP[event.code]) held[KEYMAP[event.code]] = true;
        }
      });
      window.addEventListener('keyup', function (event) {
        if (KEYMAP[event.code]) held[KEYMAP[event.code]] = false;
      });
      window.addEventListener('blur', function () { held = {}; });

      function canvasPoint(event) {
        var rect = canvas.getBoundingClientRect();
        var source = event.touches && event.touches[0] ? event.touches[0] : event;
        return {
          x: (source.clientX - rect.left) / rect.width * LK.VIEW_W,
          y: (source.clientY - rect.top) / rect.height * LK.VIEW_H
        };
      }
      canvas.addEventListener('mousedown', function (event) {
        LK.input.click = canvasPoint(event);
      });
      canvas.addEventListener('touchstart', function (event) {
        document.body.classList.add('touch');
        LK.input.click = canvasPoint(event);
      }, { passive: true });

      [['btn-left', 'left'], ['btn-right', 'right'], ['btn-gas', 'gas'],
       ['btn-brake', 'brake'], ['btn-drift', 'drift'], ['btn-item', 'item']
      ].forEach(function (pair) {
        var button = document.getElementById(pair[0]);
        if (!button) return;
        var name = pair[1];
        function press(event) {
          event.preventDefault();
          document.body.classList.add('touch');
          touchHeld[name] = true;
          button.classList.add('held');
        }
        function release(event) {
          event.preventDefault();
          touchHeld[name] = false;
          button.classList.remove('held');
        }
        button.addEventListener('touchstart', press, { passive: false });
        button.addEventListener('touchend', release, { passive: false });
        button.addEventListener('touchcancel', release, { passive: false });
        button.addEventListener('mousedown', press);
        button.addEventListener('mouseup', release);
        button.addEventListener('mouseleave', release);
      });
    },

    // Continuous driving controls for this frame.
    controls: function () {
      var left = held.left || touchHeld.left;
      var right = held.right || touchHeld.right;
      return {
        steer: (right ? 1 : 0) - (left ? 1 : 0),
        gas: !!(held.gas || touchHeld.gas),
        brake: !!(held.brake || touchHeld.brake),
        drift: !!(held.drift || touchHeld.drift)
      };
    },

    // Item use is edge-triggered: one press, one item.
    itemPressed: function () {
      var now = !!(held.item || touchHeld.item);
      var pressed = now && !itemWasHeld;
      itemWasHeld = now;
      return pressed;
    },

    // Drain discrete key presses since the last frame.
    takePresses: function () {
      var presses = pressedQueue;
      pressedQueue = [];
      return presses;
    },

    takeClick: function () {
      var click = LK.input.click;
      LK.input.click = null;
      return click;
    }
  };
})();
