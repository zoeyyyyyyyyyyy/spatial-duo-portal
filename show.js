const pick = id => document.getElementById(id);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const path = pick('line'), play = pick('play'), range = pick('walk');
let frame, last;
function draw(value) {
  const fraction = value / 1000;
  const p = path.getPointAtLength(fraction * path.getTotalLength());
  pick('courier').setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ')');
  pick('trail').setAttribute('stroke-dashoffset', 1 - fraction);
  range.value = value;
  range.setAttribute('aria-valuetext', Math.round(value/10) + '% of the illustration');
}
function stop() {
  cancelAnimationFrame(frame);
  frame = null;
  play.classList.remove('on');
  play.setAttribute('aria-label', 'Play illustration');
}
function tick(t) {
  const v = Math.min(1000, (t - last) / 7);
  draw(v);
  if (v >= 1000) stop();
  else frame = requestAnimationFrame(tick);
}
function run() {
  if (frame) return stop();
  last = performance.now() - (range.valueAsNumber === 1000 ? 0 : range.valueAsNumber * 7);
  play.classList.add('on');
  play.setAttribute('aria-label', 'Pause illustration');
  frame = requestAnimationFrame(tick);
}
play.addEventListener('click',run);
range.addEventListener('input',()=>{stop();draw(range.valueAsNumber)});
motion.addEventListener('change',stop);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
new IntersectionObserver(entries=>{if (!entries[0].isIntersecting)stop()}).observe(range);
draw(520);
if (!motion.matches && !location.hash) { draw(0);run() }
function marks(selector,n) {
  const root = document.querySelector(selector);
  return Array.from({length:n},()=>root.appendChild(document.createElement('i')));
}
const dots = marks('.dots',119), bars = marks('.runs',7);
function controls(group, start, show) {
  const buttons = Array.from(document.querySelectorAll(group+' button'));
  function select(i) {
    buttons.forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)));
    show(i);
  }
  buttons.forEach((button,i)=>button.addEventListener('click',()=>select(i)));
  select(start);
}
controls('.seg',1,i=>{
  const [checks,walks] = i ? [98,3] : [84,2];
  dots.forEach((dot,k)=>dot.classList.toggle('hit',k<checks));
  bars.forEach((bar,k)=>bar.classList.toggle('hit',k<walks));
  pick('matches').textContent = checks;
  pick('complete').textContent = walks;
  pick('held').textContent = (119-checks)+' checks without a position';
  pick('gaps').textContent = (7-walks)+' walks still had gaps';
});
controls('.moments',1,i=>{
  document.querySelector('.cue').classList.toggle('absent',i>1);
  pick('cue-title').textContent = i<2 ? 'Turn cue visible' : 'No turn cue';
  pick('cue-detail').textContent = [
    'The first cue appeared about six seconds before the stairs.',
    'The cue was still on at the three-second mark.',
    'The cue disappeared just before the stairs.',
    'The walker reached the stairs without a cue on screen.'
  ][i];
});
