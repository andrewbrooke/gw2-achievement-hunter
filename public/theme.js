// Sets <html data-theme> before the page paints, so a dark device never flashes light. The choice is
// per device: "light" or "dark" in localStorage overrides the system setting; nothing means follow it.
// The page changes it through theme.ts, which fires a "theme-change" event. A plain script, not a
// module, because modules run after the first paint; CSP allows it as a same-origin file. Borrowed
// from homelab's kit (packages/kit/src/web/theme.js); here Vite serves it from public/.
(function () {
  var media = matchMedia("(prefers-color-scheme: dark)");
  var choice = null;
  try {
    choice = localStorage.getItem("theme");
  } catch (e) {
    /* storage blocked: follow the system */
  }
  function apply() {
    var dark = choice === "dark" || (choice !== "light" && media.matches);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }
  apply();
  media.addEventListener("change", apply);
  addEventListener("theme-change", function (e) {
    choice = e.detail;
    apply();
  });
  addEventListener("storage", function (e) {
    if (e.key === "theme") {
      choice = e.newValue;
      apply();
    }
  });
})();
