'use strict';

const root = document.documentElement;
const theme = document.querySelector('#themeBtn');
function setTheme(dark) {
  root.dataset.theme = dark ? 'dark' : 'light';
  theme.textContent = dark ? '☀️' : '🌙';
  theme.setAttribute('aria-pressed', String(dark));
}
try {
  setTheme(localStorage.getItem('zhihulite-theme') === 'dark');
} catch {
  setTheme(false);
}
theme.onclick = () => {
  setTheme(root.dataset.theme !== 'dark');
  // 部分浏览器禁止本地文件访问存储，仍可在本次浏览中切换主题。
  try { localStorage.setItem('zhihulite-theme', root.dataset.theme); } catch {}
};

const filters = document.querySelectorAll('.filter');
const cards = document.querySelectorAll('#cardGrid .card');
function filterCards(category) {
  for (const button of filters) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === category));
  }
  for (const card of cards) {
    card.hidden = category !== 'all' && card.dataset.cat !== category;
  }
}
for (const button of filters) {
  button.onclick = () => filterCards(button.dataset.filter);
}
for (const link of document.querySelectorAll('a[href="#features"], a[href="#width"]')) {
  link.onclick = () => filterCards('all');
}

// 示意图把 1600 像素缩放到预览区宽度，右侧栏占用的空间由 flex 布局扣除。
const slider = document.querySelector('#width');
const reset = document.querySelector('#resetWidth');
const hideSide = document.querySelector('#hideSide');
const sidebar = document.querySelector('.sidebar');
function preview(useDefault) {
  const label = useDefault ? '知乎默认' : slider.value + ' px';
  document.querySelector('#widthValue').textContent = label;
  slider.setAttribute('aria-valuetext', label);
  reset.disabled = useDefault;
  document.querySelector('.answer').style.width = slider.valueAsNumber / slider.max * 100 + '%';
}
slider.oninput = () => preview(false);
reset.onclick = () => {
  slider.value = 700;
  preview(true);
};
hideSide.onchange = () => { sidebar.hidden = hideSide.checked; };
sidebar.hidden = hideSide.checked;
preview(false);

const dialog = document.querySelector('#lightbox');
const picture = dialog.querySelector('img');
const previous = dialog.querySelector('.prev');
const next = dialog.querySelector('.next');
let gallery, current;
function show(index) {
  current = (index + gallery.length) % gallery.length;
  const shot = gallery[current];
  const img = shot.querySelector('img');
  picture.src = img.src;
  picture.alt = img.alt;
  dialog.querySelector('figcaption').textContent = shot.dataset.caption;
  dialog.querySelector('.count').textContent = (current + 1) + ' / ' + gallery.length;
}
for (const shot of document.querySelectorAll('.shot')) {
  shot.onclick = () => {
    gallery = [...document.querySelectorAll('.card:not([hidden]) .shot')];
    previous.hidden = next.hidden = gallery.length === 1;
    show(gallery.indexOf(shot));
    dialog.showModal();
  };
}
previous.onclick = () => show(current - 1);
next.onclick = () => show(current + 1);
dialog.querySelector('.close').onclick = () => dialog.close();
dialog.onclick = event => {
  if (event.target === dialog) dialog.close();
};
dialog.onkeydown = event => {
  if (event.key === 'ArrowLeft') show(current - 1);
  if (event.key === 'ArrowRight') show(current + 1);
};
