/* Sidebar weather card. Runs on all MYOS pages, above the version block. */
(() => {
 'use strict';
 const host = document.getElementById('m-sidebar-weather');
 if (!host) return;
 const base = (document.body.dataset.home || '').replace(/\/$/, '');
 if (!base) return;
 const REFRESH = 30 * 60 * 1000;
 const RETRY = 5 * 60 * 1000;
 let data = null, error = null, needCity = false, busy = false, timer = null, clockTimer = null;
 let dialog = null, searchInput = null, searchStatus = null, searchResults = null, searchBusy = false;

 const node = (tag, cls, text) => {
  const element = document.createElement(tag);
  if (cls) element.className = cls;
  if (text != null) element.textContent = text;
  return element;
 };
 const num = (value, suffix) => value == null || !Number.isFinite(Number(value)) ? '--' : Math.round(Number(value)) + suffix;
 const pad = value => String(value).padStart(2, '0');
 const lunarDay = day => {
  if (day <= 10) return '初' + ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'][day];
  if (day < 20) return '十' + ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'][day - 10];
  if (day === 20) return '二十';
  if (day < 30) return '廿' + ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'][day - 20];
  return '三十';
 };
 const lunarDate = date => {
  try {
   const raw = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { month: 'long', day: 'numeric' }).format(date);
   const match = raw.match(/^(.*?)(\d+)日?$/);
   return match ? '农历' + match[1] + lunarDay(Number(match[2])) : '农历' + raw;
  } catch (_) {
   return '农历--';
  }
 };
 const clock = node('div', 'm-sidebar-clock');
 const renderClock = () => {
  const now = new Date();
  const weekday = new Intl.DateTimeFormat('zh-CN', { weekday: 'long' }).format(now);
  clock.replaceChildren(
   node('div', 'm-sidebar-clock-time', pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds())),
   node('div', 'm-sidebar-clock-date', now.getFullYear() + '年' + pad(now.getMonth() + 1) + '月' + pad(now.getDate()) + '日'),
   node('div', 'm-sidebar-clock-meta', weekday + ' · ' + lunarDate(now)));
 };

 const closeSearch = () => {
  if (dialog && dialog.open) dialog.close();
 };
 const setSearchMessage = message => {
  if (searchStatus) searchStatus.textContent = message || '';
 };
 const showSearchResults = items => {
  if (!searchResults) return;
  searchResults.replaceChildren();
  for (const item of items) {
   const button = node('button', 'm-weather-result');
   button.type = 'button';
   button.append(node('strong', '', item.name || '未知城市'));
   const subtitle = item.display_name || [item.admin1, item.country].filter(Boolean).join(' · ');
   if (subtitle) button.append(node('small', '', subtitle));
   button.addEventListener('click', () => chooseCity(item));
   searchResults.append(button);
  }
 };
 const chooseCity = async item => {
  if (!item || searchBusy) return;
  searchBusy = true;
  setSearchMessage('正在保存…');
  try {
   const body = new URLSearchParams({
    city: item.name || '', region: item.display_name || item.admin1 || '', country: item.country || '',
    latitude: String(item.latitude), longitude: String(item.longitude),
    token: (typeof L !== 'undefined' && L.env && L.env.token) || ''
   });
   const response = await fetch(base + '/weather_city', {
    method: 'POST', cache: 'no-store',
    headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString()
   });
   const result = await response.json();
   if (!response.ok || result.error) throw new Error(result.error || ('HTTP ' + response.status));
   closeSearch();
   error = null; needCity = false; data = null;
   render();
   load(true);
  } catch (failure) {
   setSearchMessage('保存失败：' + (failure.message || '请稍后再试'));
  } finally {
   searchBusy = false;
  }
 };
 const runSearch = async () => {
  if (!searchInput || searchBusy) return;
  const query = searchInput.value.trim();
  if (!query) {
   setSearchMessage('请输入城市名称');
   showSearchResults([]);
   return;
  }
  searchBusy = true;
  setSearchMessage('正在搜索…');
  showSearchResults([]);
  try {
   const response = await fetch(base + '/weather_search?q=' + encodeURIComponent(query), {
    cache: 'no-store', headers: { Accept: 'application/json' }
   });
   const payload = await response.json();
   if (!dialog) return;
   if (!response.ok) throw new Error('HTTP ' + response.status);
   if (payload.error) {
    setSearchMessage(payload.error);
    return;
   }
   if (!payload.results || !payload.results.length) {
    setSearchMessage('没有找到匹配的城市');
    return;
   }
   setSearchMessage('');
   showSearchResults(payload.results);
  } catch (failure) {
   if (dialog) setSearchMessage('搜索暂不可用，请稍后重试');
  } finally {
   searchBusy = false;
  }
 };
 const makeDialog = () => {
  if (dialog) return dialog;
  dialog = node('dialog', 'm-weather-dialog');
  dialog.setAttribute('aria-labelledby', 'm-weather-dialog-title');
  const head = node('div', 'm-weather-dialog-head');
  const title = node('h2', '', '选择天气城市');
  title.id = 'm-weather-dialog-title';
  const close = node('button', 'm-weather-dialog-close', '关闭');
  close.type = 'button';
  close.addEventListener('click', closeSearch);
  head.append(title, close);
  const hint = node('p', 'm-weather-dialog-hint', '输入省、市、区县或三级行政区名称后搜索选择。天气位置会保存到设备，不使用自动定位。');
  const form = node('form', 'm-weather-search');
  form.setAttribute('role', 'search');
  searchInput = node('input', 'm-weather-search-input');
  searchInput.type = 'search';
  searchInput.placeholder = '搜索城市 / 区县，例如：上海浦东';
  searchInput.autocomplete = 'off';
  searchInput.setAttribute('aria-label', '搜索城市');
  const submit = node('button', 'm-weather-search-submit', '搜索');
  submit.type = 'submit';
  form.append(searchInput, submit);
  form.addEventListener('submit', event => { event.preventDefault(); runSearch(); });
  searchStatus = node('p', 'm-weather-search-status', '');
  searchResults = node('div', 'm-weather-results');
  dialog.append(head, hint, form, searchStatus, searchResults, node('small', 'm-weather-attribution', '行政区数据 © OpenStreetMap contributors'));
  dialog.addEventListener('click', event => { if (event.target === dialog) closeSearch(); });
  dialog.addEventListener('close', () => {
   const old = dialog;
   dialog = null; searchInput = null; searchStatus = null; searchResults = null;
   old.remove();
  });
  document.body.append(dialog);
  return dialog;
 };
 const openCityPicker = () => {
  const current = makeDialog();
  if (!current.open) current.showModal();
  window.setTimeout(() => searchInput?.focus(), 30);
 };

 const render = () => {
  renderClock();
  host.replaceChildren();
  const card = node('section', 'm-sidebar-weather-card');
  card.title = '点击刷新天气';
  const head = node('div', 'm-sidebar-weather-head');
  head.append(node('span', 'm-sidebar-weather-title', '天气'));
  const actions = node('div', 'm-weather-head-actions');
  const cityButton = node('button', 'm-weather-city-btn', data && data.city ? '换城市' : '选择城市');
  cityButton.type = 'button';
  cityButton.setAttribute('aria-label', data && data.city ? '更换天气城市' : '选择天气城市');
  cityButton.addEventListener('click', event => { event.stopPropagation(); openCityPicker(); });
  const button = node('button', 'm-weather-refresh', '刷新');
  button.type = 'button';
  button.setAttribute('aria-label', '刷新天气');
  button.addEventListener('click', event => { event.stopPropagation(); load(true); });
  actions.append(cityButton, button);
  head.append(actions);
  card.append(head);
  if (!data) {
   card.append(node('div', 'm-sidebar-weather-empty',
    needCity ? '尚未选择城市，请点击“选择城市”' : (error ? '天气暂不可用，5 分钟后重试' : '正在获取天气…')));
  } else {
   const main = node('div', 'm-sidebar-weather-main');
   main.append(node('strong', '', num(data.temperature, '°')), node('span', 'm-sidebar-weather-condition', data.weather || '天气未知'));
   const when = data.updated ? new Date(data.updated * 1000).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '--:--';
   card.append(main,
    node('div', 'm-sidebar-weather-city', data.region || data.city || '未知地区'),
    node('div', 'm-sidebar-weather-meta', '湿度 ' + num(data.humidity, '%') + ' · 高 ' + num(data.high, '°') + ' / 低 ' + num(data.low, '°')),
    node('small', 'm-sidebar-weather-updated', '更新 ' + when + (error ? ' · 重试中' : '')));
  }
  card.addEventListener('click', () => load(true));
  host.replaceChildren(clock, card);
 };

 const schedule = delay => {
  clearTimeout(timer);
  timer = setTimeout(() => load(false), delay);
 };

 const load = manual => {
  if (busy) return;
  busy = true;
  clearTimeout(timer);
  fetch(base + '/weather' + (manual ? '?refresh=1' : ''), { cache: 'no-store', headers: { Accept: 'application/json' } })
   .then(response => {
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response.json();
   }).then(payload => {
    if (payload && payload.error) {
     error = payload.error;
     needCity = !!payload.need_city;
     if (payload.city || payload.temperature != null) { data = payload; needCity = false; }
    } else {
     data = payload || null;
     error = null; needCity = false;
    }
   }).catch(failure => {
    error = failure.message || '获取失败';
   }).finally(() => {
    busy = false;
    render();
    schedule(error ? RETRY : REFRESH);
   });
 };

 window.addEventListener('pagehide', () => {
  clearTimeout(timer);
  clearInterval(clockTimer);
 }, { once: true });
 renderClock();
 render();
 load(false);
 clockTimer = setInterval(renderClock, 1000);
})();
