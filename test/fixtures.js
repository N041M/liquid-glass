// A grey test card with no colour of its own, so every coloured pixel comes from the lens.
export function drawCard(canvas) {
  const c = canvas.getContext('2d');
  c.fillStyle = '#2a2a2a';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = '#fff';
  c.font = '700 40px Helvetica, Arial, sans-serif';
  for (let y = 40; y < canvas.height; y += 60) c.fillText('GLASS LENS TEST CARD 0123456789 '.repeat(4), -20, y);
}

// Draws stripes relative to the band, so two elements of the same size draw the same pixels.
export function paintStripes(colour) {
  return (ctx, band) => {
    ctx.fillStyle = '#222';
    ctx.fillRect(band.left, band.top, band.right - band.left, band.bottom - band.top);
    ctx.fillStyle = colour;
    for (let x = 0; x < band.right - band.left; x += 24) ctx.fillRect(band.left + x, band.top, 10, band.bottom - band.top);
    ctx.fillRect(band.left, band.top + (band.bottom - band.top) / 2 - 3, band.right - band.left, 6);
  };
}
