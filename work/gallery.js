(() => {
  const photos = document.querySelectorAll(".work-gallery .work-photo");
  if (!photos.length) return;

  document.body.insertAdjacentHTML("beforeend", `
    <svg width="0" height="0" aria-hidden="true" style="position:absolute">
      <filter id="work-photo-sharpen" color-interpolation-filters="sRGB">
        <feConvolveMatrix order="3" kernelMatrix="0 -.09 0 -.09 1.36 -.09 0 -.09 0" edgeMode="duplicate"/>
      </filter>
    </svg>
    <dialog class="work-photo-viewer" aria-label="프로젝트 이미지 보기">
      <nav aria-label="이미지 탐색">
        <button type="button" data-prev>이전</button>
        <span data-count aria-live="polite"></span>
        <button type="button" data-next>다음</button>
        <a target="_blank" rel="noopener" data-original>원본 보기</a>
        <button type="button" data-close>닫기</button>
      </nav>
      <div class="work-photo-stage"></div>
    </dialog>`);
  const viewer = document.querySelector(".work-photo-viewer");
  const stage = viewer.querySelector(".work-photo-stage");
  const prev = viewer.querySelector("[data-prev]");
  const next = viewer.querySelector("[data-next]");
  const close = viewer.querySelector("[data-close]");
  let group = [];
  let index = 0;
  let opener;

  // Process each source once so individual panels share the same high-density bitmap.
  const enhancedSources = new Map();
  async function renderEnhanced(image) {
    await image.decode();
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", {willReadFrequently:true});
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height);
    const original = pixels.data.slice();
    const stride = width * 4;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const pos = y * stride + x * 4;
        for (let channel = pos; channel < pos + 3; channel++) {
          const detail = original[channel] - (original[channel-4] + original[channel+4] + original[channel-stride] + original[channel+stride]) / 4;
          if (Math.abs(detail) > 2) pixels.data[channel] += Math.max(-12, Math.min(12, detail * 0.55));
        }
      }
    }
    ctx.putImageData(pixels, 0, 0);
    const output = document.createElement("canvas");
    const scale = Math.max(1, Math.min(2, 1600 / Math.max(width, height)));
    output.width = Math.round(width * scale);
    output.height = Math.round(height * scale);
    const draw = output.getContext("2d");
    draw.imageSmoothingQuality = "high";
    draw.drawImage(canvas, 0, 0, output.width, output.height);
    const blob = await new Promise(resolve => output.toBlob(resolve, "image/png"));
    return blob && URL.createObjectURL(blob);
  }
  function enhance(image) {
    const src = image.src;
    if (!src || src.startsWith("blob:")) return;
    if (!enhancedSources.has(src)) enhancedSources.set(src, renderEnhanced(image).catch(() => null));
    enhancedSources.get(src).then(url => { if (url && image.src === src) image.src = url; });
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      enhance(entry.target);
    }
  }, {rootMargin:"120px"});
  document.querySelectorAll("#workIdx img,.work-gallery img").forEach(image => observer.observe(image));

  function cropImage(link) {
    const image = link.querySelector("img");
    const [width, height, left, top, right, bottom] = link.dataset.bounds.split(",").map(Number);
    const croppedWidth = right - left;
    const croppedHeight = bottom - top;
    const crop = document.createElement("span");
    crop.className = "work-photo-crop";

    crop.style.setProperty("--ratio", croppedWidth / croppedHeight);
    crop.style.setProperty("--view-limit", Math.max(540, croppedWidth * 1.35) + "px");
    crop.style.setProperty("--image-width", width * 100 / croppedWidth + "%");
    crop.style.setProperty("--image-height", height * 100 / croppedHeight + "%");
    crop.style.setProperty("--image-left", -left * 100 / croppedWidth + "%");
    crop.style.setProperty("--image-top", -top * 100 / croppedHeight + "%");
    image.replaceWith(crop);
    crop.append(image);
  }

  function showPhoto(position) {
    if (position < 0 || position >= group.length) return;
    index = position;
    const link = group[index];
    const photo = link.firstElementChild.cloneNode(true);
    photo.querySelector("img").loading = "eager";
    stage.replaceChildren(photo);
    enhance(photo.querySelector("img"));
    viewer.querySelector("[data-count]").textContent = `${index + 1} / ${group.length}`;
    viewer.querySelector("[data-original]").href = link.href;
    prev.disabled = index === 0;
    next.disabled = index === group.length - 1;
  }

  for (const link of photos) {
    cropImage(link);
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      group = [...link.closest(".work-gallery").querySelectorAll(".work-photo")];
      showPhoto(group.indexOf(link));
      viewer.showModal();
      close.focus();
    });
  }

  prev.onclick = () => showPhoto(index - 1);
  next.onclick = () => showPhoto(index + 1);
  close.onclick = () => viewer.close();
  viewer.addEventListener("close", () => opener?.focus({preventScroll:true}));
  viewer.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      showPhoto(index + (event.key === "ArrowRight" ? 1 : -1));
    }
  });
})();
