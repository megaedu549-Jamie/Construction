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

  function cropImage(link) {
    const image = link.querySelector("img");
    const [width, height, left, top, right, bottom] = link.dataset.bounds.split(",").map(Number);
    const croppedWidth = right - left;
    const croppedHeight = bottom - top;
    const crop = document.createElement("span");
    crop.className = "work-photo-crop";
    crop.classList.toggle("is-enhanced", link.hasAttribute("data-enhance"));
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
