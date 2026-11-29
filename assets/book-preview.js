const trigger = document.querySelector('[data-book-preview]');
const dialog = document.createElement('dialog');

if (trigger && typeof dialog.showModal === 'function') {
  setupPreview(trigger, dialog);
}

function setupPreview(trigger, dialog) {
  const binding = trigger.dataset.bookPreview;
  const cover = trigger.closest('figure').querySelector('img');
  const bookTitle = document.querySelector('#title').textContent.trim();
  const options = document.querySelector('#book-preview-models');
  const closeIcon = new URL('./button-icons.svg#close', import.meta.url);
  const failedLoads = new Map();
  let supportsWebGL;

  dialog.id = 'book-preview';
  dialog.className = 'book-preview-dialog';
  dialog.setAttribute('aria-labelledby', 'book-preview-title');
  dialog.innerHTML = `
    <header class="book-preview-header">
      <h2 id="book-preview-title"></h2>
      <form method="dialog">
        <button class="button secondary book-preview-close" type="submit" autofocus>
          <svg class="button-icon" aria-hidden="true" viewBox="0 0 24 24">
            <use href="${closeIcon}"></use>
          </svg>
          <span>Close</span>
        </button>
      </form>
    </header>
    <label class="book-preview-volume" hidden>
      Volume <select></select>
    </label>
    <div class="book-preview-stage">
      <div class="book-preview-model"></div>
      <p class="book-preview-status" role="status" hidden></p>
    </div>
    <p class="book-preview-hint" hidden>
      Drag or use the arrow keys to rotate. Pinch or scroll to zoom.
    </p>
    <template>
      <model-viewer
        camera-controls
        camera-orbit="-32deg 75deg 100%"
        disable-pan
        interaction-prompt="none"
        loading="eager"
        shadow-intensity="0.85"
        shadow-softness="0.65"
        touch-action="pan-y"
        inert
      ></model-viewer>
    </template>
  `;

  const volume = dialog.querySelector('select');
  const stage = dialog.querySelector('.book-preview-stage');
  const model = dialog.querySelector('.book-preview-model');
  const status = dialog.querySelector('[role="status"]');
  const hint = dialog.querySelector('.book-preview-hint');
  const template = dialog.querySelector('template');
  dialog.querySelector('h2').textContent = `${binding} preview`;
  volume.append(options.content.cloneNode(true));
  volume.parentElement.hidden = volume.options.length === 1;
  document.body.append(dialog);

  function showPoster(message) {
    stage.style.backgroundImage = `url("${cover.currentSrc || cover.src}")`;
    hint.hidden = true;
    status.hidden = false;
    status.textContent = message;
  }

  async function loadVolume() {
    const path = volume.value;
    const viewer = template.content.firstElementChild.cloneNode(true);
    const edition = volume.options.length > 1 ? `, ${volume.selectedOptions[0].textContent}` : '';
    viewer.setAttribute('alt', `${bookTitle}${edition} ${binding.toLowerCase()} with front cover, spine, and back cover`);
    model.replaceChildren(viewer);
    showPoster('Loading 3D preview…');

    function showUnavailable() {
      if (model.firstElementChild !== viewer) return;
      if (viewer.hasAttribute('src')) {
        failedLoads.set(path, (failedLoads.get(path) ?? 0) + 1);
        viewer.removeAttribute('src');
      }
      viewer.inert = true;
      showPoster('3D preview unavailable.');
    }

    viewer.addEventListener('error', showUnavailable);
    viewer.addEventListener('load', () => {
      if (model.firstElementChild !== viewer || !viewer.hasAttribute('src')) return;
      stage.style.removeProperty('background-image');
      status.hidden = true;
      viewer.inert = false;
      hint.hidden = false;
    });

    try {
      supportsWebGL ??= Boolean(document.createElement('canvas').getContext('webgl2'));
      if (!supportsWebGL) {
        showUnavailable();
        return;
      }

      await import('./vendor/model-viewer-4.4.0.min.js');
      if (model.firstElementChild !== viewer || !dialog.open) return;

      const url = new URL(path, document.baseURI);
      // Model Viewer keeps failed requests in its URL cache.
      if (failedLoads.has(path)) url.searchParams.set('retry', failedLoads.get(path));
      viewer.setAttribute('src', url.href);
    } catch {
      showUnavailable();
    }
  }

  trigger.hidden = false;
  trigger.addEventListener('click', () => {
    dialog.showModal();
    if (!model.firstElementChild?.hasAttribute('src')) loadVolume();
  });
  dialog.addEventListener('close', () => trigger.focus());
  volume.addEventListener('change', loadVolume);
}
