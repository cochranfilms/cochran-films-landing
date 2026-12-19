/*
 * Cloudflare Turnstile for the site's forms.
 *
 * The widget is invisible for most visitors ("interaction-only"): Cloudflare checks the
 * browser in the background and only shows a checkbox when it is unsure. Each form gets one
 * widget; CFTurnstile.token(form) hands over its token (waiting briefly if it is still being
 * made) and asks for a fresh one, since a token is good for a single submit.
 *
 * Load this before the script that sends the form. The server checks the token in
 * api/_lib/turnstile.js.
 */
(function () {
  if (window.CFTurnstile) return;

  var SITE_KEY = "0x4AAAAAAG3HXwsiagcSO0hG";
  var SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  var WAIT_MS = 8000;

  var apiPromise = null;
  function loadApi() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (apiPromise) return apiPromise;
    apiPromise = new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.onload = function () {
        if (window.turnstile) resolve(window.turnstile);
        else reject(new Error("Turnstile did not load"));
      };
      script.onerror = function () {
        apiPromise = null;
        reject(new Error("Turnstile did not load"));
      };
      document.head.appendChild(script);
    });
    return apiPromise;
  }

  function stateFor(container) {
    return container && container.__cfTurnstile;
  }

  /**
   * Put a widget in `container` (a form, or any element holding the form fields).
   * `before` is an optional child to insert it in front of, such as the submit button.
   */
  function mount(container, options) {
    if (!container) return null;
    if (stateFor(container)) return stateFor(container);
    options = options || {};

    var state = { token: "", widgetId: null, failed: false };
    container.__cfTurnstile = state;

    var slot = document.createElement("div");
    slot.className = "cf-turnstile-slot";
    var before = options.before || null;
    if (before && before.parentNode) {
      before.parentNode.insertBefore(slot, before);
    } else {
      container.appendChild(slot);
    }
    state.slot = slot;

    loadApi()
      .then(function (turnstile) {
        state.widgetId = turnstile.render(slot, {
          sitekey: SITE_KEY,
          action: options.action || "contact",
          appearance: "interaction-only",
          size: "flexible",
          theme: options.theme || "auto",
          callback: function (token) {
            state.token = token;
            state.failed = false;
          },
          "expired-callback": function () {
            state.token = "";
          },
          "error-callback": function () {
            state.token = "";
            state.failed = true;
          },
          "before-interactive-callback": function () {
            slot.style.margin = "12px 0";
          },
          "after-interactive-callback": function () {
            slot.style.margin = "";
          },
        });
      })
      .catch(function () {
        state.failed = true;
      });

    return state;
  }

  /** Resolve with this form's token ("" if none came in time), then ask for a new one. */
  function token(container) {
    var state = stateFor(container);
    if (!state) return Promise.resolve("");
    var until = Date.now() + WAIT_MS;
    return new Promise(function (resolve) {
      (function poll() {
        if (state.token || state.failed || Date.now() >= until) {
          var value = state.token;
          state.token = "";
          if (window.turnstile && state.widgetId !== null) {
            try { window.turnstile.reset(state.widgetId); } catch (e) { /* ignore */ }
          }
          resolve(value);
          return;
        }
        window.setTimeout(poll, 200);
      })();
    });
  }

  window.CFTurnstile = { mount: mount, token: token, siteKey: SITE_KEY };
})();
