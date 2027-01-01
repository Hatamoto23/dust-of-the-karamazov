/* Native controls remain usable with keyboard and without a separate game menu. */
(function () {
  "use strict";
  class AudioPanel {
    constructor(settings, panel) {
      this.settings = settings;
      this.panel = panel;
      this.cleanups = [];
      const listen = (target, event, fn) => {
        target.addEventListener(event, fn);
        this.cleanups.push(() => target.removeEventListener(event, fn));
      };
      for (const input of panel.querySelectorAll("[data-audio-setting]")) {
        listen(input, "input", () => {
          const key = input.dataset.audioSetting;
          settings.set({ [key]: input.type === "checkbox" ? input.checked : Number(input.value) / 100 });
        });
      }
      const render = () => {
        for (const input of panel.querySelectorAll("[data-audio-setting]")) {
          const value = settings.values[input.dataset.audioSetting];
          if (input.type === "checkbox") input.checked = value;
          else input.value = Math.round(value * 100);
        }
        for (const output of panel.querySelectorAll("[data-audio-value]")) {
          output.textContent = Math.round(settings.values[output.dataset.audioValue] * 100) + "%";
        }
      };
      listen(panel, "keydown", (event) => {
        event.stopPropagation();
        if (event.key === "Escape" && panel.open) { panel.open = false; panel.querySelector("summary").focus(); }
      });
      listen(panel, "keyup", (event) => event.stopPropagation());
      this.cleanups.push(settings.subscribe(render));
      render();
    }
    isFocused() { return this.panel.contains(document.activeElement); }
    destroy() { for (const cleanup of this.cleanups) cleanup(); this.cleanups.length = 0; }
  }
  window.DustAudioUI = { AudioPanel };
})();
