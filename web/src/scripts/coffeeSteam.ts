// A small transparent layer in the desk's native coordinates. Each sample
// follows the air that left the cup a little earlier than the one below it.
export function coffeeSteam(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const puff = document.createElement('canvas');
  puff.width = puff.height = 64;
  const brush = puff.getContext('2d')!;
  function mix() {
    const falloff = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
    falloff.addColorStop(0, '#fffcf8');
    falloff.addColorStop(.38, 'rgba(249,249,247,.55)');
    falloff.addColorStop(1, 'rgba(233,240,250,0)');
    brush.fillStyle = falloff;
    brush.fillRect(0, 0, 64, 64);
  }
  mix();
  // A phone may empty it while you are in another app.
  puff.addEventListener('contextrestored', mix);

  const interval = 1000 / 30;
  let frame = 0, last = 0;
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    if (now - last < interval) return;
    last = now - (now - last) % interval;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const time = now / 1000;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 72; j++) {
        const age = j / 72;
        const birth = time - age * (2.45 + i * .31);
        const curl = Math.sin(birth * 3.3 + i * .9) + .38 * Math.sin(birth * 5.8 + i);
        const breeze = 29 + 15 * Math.sin(birth * 1.65);
        const x = 127 + i * 9 - breeze * age + (3 + 15 * age) * curl;
        const y = 202 - 182 * age;
        const diameter = 12 + 42 * age + 3 * Math.sin(birth * 4 + i);
        const density = .73 + .27 * Math.sin(birth * 4.6 + i * 2);
        ctx.globalAlpha = .19 * density * Math.min(1, age * 15) * (1 - age) ** 1.85;
        ctx.drawImage(puff, x - diameter / 2, y - diameter / 2, diameter, diameter);
      }
    }
  };
  return (visible: boolean) => {
    if (visible && !frame) frame = requestAnimationFrame(draw);
    if (!visible && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };
}
