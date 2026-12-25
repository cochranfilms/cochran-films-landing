(function () {
  var BLUEPRINT_BASE = "https://community.cochranfilms.studio/";
  var BLUEPRINT_PATHS = {
    craft: "",
    kit: "",
    portfolio: "",
    setup: "",
    pricing: "",
    outreach: "",
    delivery: "",
    rebooking: ""
  };
  var STORAGE_KEY = "cfCareersPath";
  var Q1 = { shoot: "media", build: "development", run: "creator" };
  var Q2 = { learning: "craft", skills: "portfolio", paid: "pricing", booked: "rebooking" };
  var Q3 = { gear: "kit", setup: "setup", pricing: "pricing", clients: "outreach", delivery: "delivery" };
  var STAGE_SAY = {
    craft: ["Learn the picture", "Get good first. Everything after this gets easier."],
    kit: ["Get the gear", "Buy one thing at a time. Let a real job pick it."],
    portfolio: ["Show your work", "You have the skill. Now let people see it."],
    setup: ["Make it a business", "A few papers and you’re a real company."],
    pricing: ["Set your price", "Let’s find a number that pays your bills."],
    outreach: ["Find your first client", "Somebody close by needs you right now."],
    delivery: ["Hand it over", "Send it so clean they tell a friend."],
    rebooking: ["Get called back", "You’re good. Now let’s fill the calendar."]
  };
  var POSE = { media: "thumbs", development: "think", creator: "proud" };

  function withUtm(url, campaign) {
    var parsed = new URL(url);
    parsed.searchParams.set("utm_source", "cochranfilms");
    parsed.searchParams.set("utm_medium", "careers");
    parsed.searchParams.set("utm_campaign", campaign);
    return parsed.toString();
  }

  function blueprintUrl(stage, campaign) {
    var path = String(BLUEPRINT_PATHS[stage] || "").replace(/^\/+|\/+$/g, "");
    var base = BLUEPRINT_BASE.replace(/\/$/, "");
    var url = path ? base + "/" + path : base + "/";
    return withUtm(url, campaign);
  }

  function minimumDayRate(expenses, income, percent, days) {
    var exp = Number(expenses);
    var goal = Number(income);
    var pct = Number(percent);
    var billable = Number(days);
    if (!Number.isFinite(exp) || !Number.isFinite(goal) || exp < 0 || goal < 0) return null;
    if (!Number.isFinite(pct) || pct < 0 || pct > 90) return null;
    if (!Number.isFinite(billable) || billable < 1) return null;
    var decimal = pct / 100;
    var divisor = 1 - decimal;
    if (divisor <= 0) return null;
    return (exp + goal) / divisor / billable;
  }

  function money(value) {
    return value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  }

  function readPath() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function writePath(value) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch (error) {}
  }

  function selected(form, name) {
    var field = form.querySelector('input[name="' + name + '"]:checked');
    return field ? field.value : "";
  }

  function routePath(answers) {
    var lane = Q1[answers.q1] || "";
    var stage = Q3[answers.q3] || Q2[answers.q2] || "";
    return { q1: answers.q1, q2: answers.q2, q3: answers.q3, lane: lane, stage: stage };
  }

  function paintPath(path) {
    document.querySelectorAll("[data-lane]").forEach(function (node) {
      node.classList.toggle("is-yours", Boolean(path.lane) && node.getAttribute("data-lane") === path.lane);
    });
    document.querySelectorAll("[data-stage]").forEach(function (node) {
      node.classList.toggle("is-yours", Boolean(path.stage) && node.getAttribute("data-stage") === path.stage);
    });
    var result = document.querySelector("[data-path-result]");
    var say = STAGE_SAY[path.stage];
    if (!result || !say) return;
    document.querySelector("[data-path-lead]").textContent = "Start with";
    document.querySelector("[data-path-stage]").textContent = say[0];
    document.querySelector("[data-path-copy]").textContent = say[1];
    document.querySelector("[data-path-jump]").href = "#stage-" + path.stage;
    result.hidden = false;
    var more = document.querySelector("[data-path-cta]");
    if (more) more.href = blueprintUrl(path.stage, "path-finder-" + path.stage);
    var cue = document.querySelector("[data-cue-finder]");
    if (cue && cue.cueStage) cue.cueStage.pose(POSE[path.lane] || "thumbs");
  }

  function initPathFinder() {
    var form = document.querySelector("[data-path-finder]");
    if (!form) return;
    var saved = readPath();
    if (saved) {
      ["q1", "q2", "q3"].forEach(function (name) {
        if (!saved[name]) return;
        var input = form.querySelector('input[name="' + name + '"][value="' + saved[name] + '"]');
        if (input) input.checked = true;
      });
      paintPath(saved);
    }
    form.addEventListener("change", function () {
      var next = routePath({
        q1: selected(form, "q1"),
        q2: selected(form, "q2"),
        q3: selected(form, "q3")
      });
      writePath(next);
      paintPath(next);
    });
  }

  function initCalculator() {
    var form = document.querySelector("[data-rate-form]");
    if (!form) return;
    var out = form.querySelector("[data-rate-out]");
    var note = form.querySelector("[data-rate-note]");
    var cue = document.querySelector("[data-cue-rate]");
    function board(rate, clap) {
      if (!cue || !cue.cueStage) return;
      cue.cueStage.setSlate("A day\\n" + money(rate) + "|1|1");
      if (clap) cue.cueStage.clap();
    }
    function work(clap) {
      var rate = minimumDayRate(form.expenses.value, form.income.value, form.setAside.value, form.days.value);
      out.classList.toggle("is-word", rate == null);
      if (rate == null) {
        out.textContent = "Check your numbers.";
        note.textContent = "Taxes can be 0 to 90. Paid days must be 1 or more.";
        return;
      }
      out.textContent = money(rate);
      note.textContent = "is the least you should charge for a day.";
      board(rate, clap);
    }
    form.addEventListener("submit", function (event) { event.preventDefault(); work(true); });
    form.addEventListener("input", function () { work(false); });
    if (cue) cue.addEventListener("cue:live", function () { work(false); }, { once: true });
  }

  function paintOpportunities(list, status, jobs) {
    list.replaceChildren();
    if (!jobs.length) {
      status.textContent = "New jobs go up all the time. Open the board to see today’s.";
      return;
    }
    status.textContent = "";
    jobs.forEach(function (job) {
      if (!job || !job.href || !job.title) return;
      var card = document.createElement("a");
      card.className = "cx-job";
      card.href = withUtm(job.href, "studio-opportunity");
      card.target = "_blank";
      card.rel = "noopener noreferrer";
      [["small", [job.type, job.postedLabel].filter(Boolean).join(" · ")], ["strong", job.title], ["span", job.location], ["b", job.pay || "See the job"]].forEach(function (part) {
        if (!part[1]) return;
        var node = document.createElement(part[0]);
        node.textContent = part[1];
        card.appendChild(node);
      });
      list.appendChild(card);
    });
    if (!list.childElementCount) {
      status.textContent = "New jobs go up all the time. Open the board to see today’s.";
    }
  }

  // The jobs make the page taller. If you came in on a link to a spot below them, go back to that spot.
  var touched = false;
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach(function (name) {
    window.addEventListener(name, function () { touched = true; }, { once: true, passive: true });
  });
  function backToSpot() {
    var spot = !touched && location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (spot) spot.scrollIntoView({ block: "start", behavior: "instant" });
  }

  function initOpportunities() {
    var root = document.querySelector("[data-opportunities]");
    if (!root) return;
    var list = root.querySelector("[data-opportunities-list]");
    var status = root.querySelector("[data-opportunities-status]");
    if (!list || !status) return;

    function show(body) {
      paintOpportunities(list, status, body && Array.isArray(body.jobs) ? body.jobs : []);
      backToSpot();
    }

    fetch("/api/opportunities/preview", { headers: { Accept: "application/json" } })
      .then(function (response) {
        if (!response.ok) throw new Error("preview");
        return response.json();
      })
      .then(show)
      .catch(function () {
        // The live board is served by /api/opportunities/preview on Vercel.
        // A local static server cannot run that function, so the preview file is only a stand-in.
        var local = location.hostname === "127.0.0.1" || location.hostname === "localhost";
        if (!local) {
          status.textContent = "New jobs go up all the time. Open the board to see today’s.";
          return;
        }
        fetch("/assets/careers/opportunities-preview.json")
          .then(function (response) {
            if (!response.ok) throw new Error("snapshot");
            return response.json();
          })
          .then(show)
          .catch(function () {
            status.textContent = "New jobs go up all the time. Open the board to see today’s.";
          });
      });
  }

  function initRoster() {
    var form = document.querySelector("[data-roster-form]");
    if (!form) return;
    var panel = form.closest(".cr-roster-panel");
    var intro = panel ? panel.querySelector("[data-roster-intro]") : null;
    var done = panel ? panel.querySelector("[data-roster-done]") : null;
    var loaded = form.querySelector('input[name="formLoadedAt"]');
    var status = form.querySelector("[data-roster-status]");
    var button = form.querySelector('button[type="submit"]');
    var buttonLabel = button ? button.textContent : "Join the roster";
    var lastSubmit = 0;
    if (loaded) loaded.value = String(Date.now());
    // "instagram.com/me" is a fine answer. Add the https:// so nobody gets stopped for leaving it off.
    var link = form.querySelector('input[name="portfolioUrl"]');
    if (link) link.addEventListener("change", function () {
      var typed = link.value.trim();
      if (typed && !/^[a-z][a-z0-9+.-]*:/i.test(typed) && /^[^\s@]+\.[^\s@]+$/.test(typed)) link.value = "https://" + typed.replace(/^\/+/, "");
    });
    if (window.CFTurnstile) {
      window.CFTurnstile.mount(form, { action: "contact", before: button });
    }
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var now = Date.now();
      if (now - lastSubmit < 8000) {
        status.textContent = "Please wait a moment before sending again.";
        return;
      }
      var data = new FormData(form);
      if (String(data.get("cf_roster_trap") || "").trim()) {
        if (intro) intro.hidden = true;
        form.hidden = true;
        if (done) done.hidden = false;
        return;
      }
      lastSubmit = now;
      status.textContent = "";
      if (button) {
        button.disabled = true;
        button.textContent = "Sending...";
      }
      form.dispatchEvent(new CustomEvent("cf:work", { bubbles: true }));
      var loadedAt = Number(data.get("formLoadedAt")) || now;
      var wait = Math.max(0, 4000 - (now - loadedAt));
      window.setTimeout(function () {
      (window.CFTurnstile ? window.CFTurnstile.token(form) : Promise.resolve("")).then(function (turnstileToken) {
      return fetch("/api/contact/send-inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          turnstileToken: turnstileToken,
          name: String(data.get("name") || "").trim(),
          email: String(data.get("email") || "").trim(),
          city: String(data.get("city") || "").trim(),
          role: String(data.get("role") || "").trim(),
          portfolioUrl: String(data.get("portfolioUrl") || "").trim(),
          availability: String(data.get("availability") || "").trim(),
          source: "careers-roster",
          companyWebsite: "",
          formLoadedAt: data.get("formLoadedAt")
        })
      });
      }).then(function (response) {
        return response.text().then(function (text) {
          var body = {};
          try { body = JSON.parse(text); } catch (parseError) { body = {}; }
          return { ok: response.ok && body.success === true, body: body };
        });
      }).then(function (result) {
        if (!result.ok) throw new Error((result.body && result.body.error) || "Unable to send. Email info@cochranfilms.com.");
        if (intro) intro.hidden = true;
        form.hidden = true;
        if (done) done.hidden = false;
        if (done) done.dispatchEvent(new CustomEvent("cf:sent", { bubbles: true }));
      }).catch(function (error) {
        if (button) {
          button.disabled = false;
          button.textContent = buttonLabel;
        }
        status.textContent = (error && error.message) || "Unable to send. Email info@cochranfilms.com.";
        form.dispatchEvent(new CustomEvent("cf:oops", { bubbles: true }));
      });
      }, wait);
    });
  }

  /* One screen, and a list of films beside it. */
  function initFilms() {
    var root = document.querySelector("[data-cca-advice]");
    if (!root) return;
    var frame = root.querySelector("[data-cca-frame]");
    var picks = Array.prototype.slice.call(root.querySelectorAll("[data-cca-pick]"));
    picks.forEach(function (pick) {
      pick.addEventListener("click", function () {
        var title = pick.textContent.trim();
        picks.forEach(function (other) { other.setAttribute("aria-pressed", String(other === pick)); });
        var iframe = document.createElement("iframe");
        iframe.src = "https://www.youtube-nocookie.com/embed/" + pick.getAttribute("data-cca-pick") + "?rel=0&playsinline=1&autoplay=1";
        iframe.title = title;
        iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
        iframe.allowFullscreen = true;
        frame.replaceChildren(iframe);
        if (window.innerWidth < 900) frame.scrollIntoView({ block: "center", behavior: "smooth" });
      });
    });
  }

  /* What you get: cards rise out of the envelope, and a tap swaps the card or the website. */
  function initTools() {
    var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    var cards = Array.prototype.slice.call(document.querySelectorAll(".cc-card"));
    if (!("IntersectionObserver" in window)) {
      cards.forEach(function (card) { card.classList.add("is-seen"); });
    } else {
      var watch = new IntersectionObserver(function (rows) {
        rows.forEach(function (row) {
          if (!row.isIntersecting) return;
          row.target.closest(".cc-card").classList.add("is-seen");
          watch.unobserve(row.target);
        });
      }, { threshold: 0.3 });
      cards.forEach(function (card) { watch.observe(card.querySelector(".cc-envelope, .cc-duo, .cc-list")); });
    }

    // The new picture is ready before the old one leaves, so there is never an empty frame.
    function ready(src) {
      var next = new Image();
      next.src = src;
      return next.decode ? next.decode().catch(function () {}) : Promise.resolve();
    }

    Array.prototype.slice.call(document.querySelectorAll("[data-cc-picks]")).forEach(function (group) {
      var card = group.closest(".cc-card");
      var picks = Array.prototype.slice.call(group.querySelectorAll("button"));
      var turn = 0;
      picks.forEach(function (pick) {
        pick.addEventListener("click", function () {
          if (pick.getAttribute("aria-pressed") === "true") return;
          var mine = ++turn;
          picks.forEach(function (other) { other.setAttribute("aria-pressed", String(other === pick)); });
          if (group.getAttribute("data-cc-picks") === "site") {
            Promise.all([ready(pick.dataset.src), ready(pick.dataset.phone)]).then(function () {
              if (mine !== turn) return;
              var page = card.querySelector("[data-cc-site]");
              page.src = pick.dataset.src;
              page.alt = pick.dataset.alt;
              card.querySelector("[data-cc-site-phone]").src = pick.dataset.phone;
            });
            return;
          }
          var gift = card.querySelector("[data-cc-card]");
          card.classList.add("is-seen");
          if (!calm.matches) { gift.classList.remove("is-up"); gift.classList.add("is-down"); }
          Promise.all([ready(pick.dataset.src), new Promise(function (done) { window.setTimeout(done, calm.matches ? 0 : 300); })]).then(function () {
            if (mine !== turn) return;
            gift.src = pick.dataset.src;
            gift.alt = pick.dataset.alt;
            gift.classList.add("is-up");
            gift.classList.remove("is-down");
          });
        });
      });
    });
  }

  initPathFinder();
  initTools();
  initCalculator();
  initOpportunities();
  initRoster();
  initFilms();

  window.cfCareersMinimumDayRate = minimumDayRate;
})();

