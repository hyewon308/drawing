(() => {
  'use strict';
  const input = document.querySelector('#image-files');
  const zone = document.querySelector('#drop-zone');
  const results = document.querySelector('#prep-results');
  const status = document.querySelector('#prep-status');
  const objectURLs = [];
  let busy = false;
  const formatBytes = value => value < 1024 * 1024 ? `${Math.round(value / 1024)} KB` : `${(value / (1024 * 1024)).toFixed(2)} MB`;
  const loadImage = file => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('이미지를 읽을 수 없어요. JPG, PNG, WebP 파일인지 확인해 주세요.')); };
    img.src = url;
  });
  const processFiles = async selection => {
    if (busy) return;
    const files = [...selection];
    if (!files.length) return;
    if (files.length > 20) { status.textContent = '한 번에 20장까지 선택해 주세요.'; return; }
    busy = true; input.disabled = true;
    objectURLs.splice(0).forEach(url => URL.revokeObjectURL(url)); results.replaceChildren();
    const maxSize = Number(document.querySelector('#image-size').value);
    const type = document.querySelector('#image-format').value;
    const quality = Number(document.querySelector('#image-quality').value);
    const controls = [...document.querySelectorAll('.prep-settings select')]; controls.forEach(el => el.disabled = true);
    let successes = 0, failed = 0;
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i]; status.textContent = `${i + 1} / ${files.length} · ${file.name} 준비 중`;
        try {
          if (!['image/jpeg','image/png','image/webp'].includes(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) throw new Error('JPG, PNG, WebP 파일을 선택해 주세요.');
          if (file.size > 60 * 1024 * 1024) throw new Error('60 MB 이하의 이미지로 준비해 주세요.');
          const img = await loadImage(file);
          if (img.naturalWidth * img.naturalHeight > 120000000) throw new Error('이미지가 매우 커요. 그리기 프로그램에서 크기를 줄여 주세요.');
          const scale = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
          const context = canvas.getContext('2d'); if (!context) throw new Error('이 브라우저에서 이미지 처리를 시작할 수 없어요.');
          context.imageSmoothingEnabled = true; context.imageSmoothingQuality = 'high';
          context.drawImage(img, 0, 0, canvas.width, canvas.height);
          const blob = await new Promise(resolve => canvas.toBlob(resolve, type, quality));
          if (!blob) throw new Error('변환하지 못했어요. 더 작은 이미지로 시도해 주세요.');
          const extension = blob.type === 'image/webp' ? 'webp' : 'png';
          const stem = file.name.replace(/\.[^.]+$/, '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-');
          const filename = `${stem}-${canvas.width}w.${extension}`;
          const url = URL.createObjectURL(blob); objectURLs.push(url);
          const row = document.createElement('article'); row.className = 'prep-result';
          const thumbnail = document.createElement('img'); thumbnail.src = url; thumbnail.alt = file.name;
          const details = document.createElement('div');
          const title = document.createElement('h2'); title.textContent = filename;
          const info = document.createElement('p');
          const change = Math.round((1 - blob.size / file.size) * 100);
          info.textContent = `${canvas.width} × ${canvas.height} px · ${formatBytes(file.size)} → ${formatBytes(blob.size)}${change > 0 ? ' · ' + change + '% 감소' : ' · 원본과 용량을 비교해 주세요'}`;
          const link = document.createElement('a'); link.href = url; link.download = filename; link.textContent = '파일 저장';
          details.append(title, info); row.append(thumbnail, details, link); results.append(row);
          canvas.width = 1; canvas.height = 1; successes++;
        } catch (error) {
          const message = document.createElement('p'); message.className = 'prep-error'; message.textContent = `${file.name}: ${error.message}`; results.append(message); failed++;
        }
      }
      status.textContent = `${successes}장 준비 완료${failed ? ' · ' + failed + '장 확인 필요' : ''}. 파일 저장을 눌러 내려받으세요.`;
    } finally { busy = false; input.disabled = false; input.value = ''; controls.forEach(el => el.disabled = false); document.querySelector('#image-quality').disabled = document.querySelector('#image-format').value === 'image/png'; }
  };
  input.addEventListener('change', () => processFiles(input.files));
  zone.addEventListener('dragover', event => { event.preventDefault(); if(!busy)zone.classList.add('dragover'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
  zone.addEventListener('drop', event => { event.preventDefault(); zone.classList.remove('dragover'); processFiles(event.dataTransfer.files); });
  document.querySelector('#image-format').addEventListener('change', event => { document.querySelector('#image-quality').disabled = event.target.value === 'image/png'; });
  window.addEventListener('pagehide', () => objectURLs.forEach(url => URL.revokeObjectURL(url)));
})();
