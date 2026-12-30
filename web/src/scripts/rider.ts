// The first skier: one 1536 × 1024 painting, cut at the joints into the pole,
// the jacket, and the legs with the skis.
type Painting = HTMLCanvasElement | HTMLImageElement;

// Joint locations in the painting. Follow the trouser seam and the top edge
// of the skis so the bindings stay rigid.
const heel = 'M0 1024V830L519 722L532 716L524 695L506 660L477 632Q426 592 451 537Q468 507 472 469';
const tips = 'L966 476L986 464L1005 451L1080 402L1172 331L1200 120H1536V1024Z';
export const legs = new Path2D(heel + 'Q482 415 531 390C555 339 624 333 667 322' +
  'C722 309 803 279 829 344C895 301 981 352 976 441' + tips);
export const pole = new Path2D('M0 457H290L343 527L355 544L290 606V800H0Z');
export const jacket = new Path2D('M0 0H1536V1024H0Z');
// Cut a little inside the coat so the knees don't leave a second outline
// behind. The overlap follows the webbing rather than the trouser contour.
jacket.addPath(new Path2D(heel + 'Q481 390 593 337L658 322Q711 285 737 289' +
  'L796 305L832 330L908 320Q980 346 980 441' + tips));
jacket.addPath(pole);
const kneeShadow = new Path2D('M477 470L651 323L825 317L837 363L775 483L485 563Z');

// The coat under the knees, from the deepest fold to the lit cloth.
const shell = ['#a75c13', '#d8841a', '#673015', '#7e420b', '#ea9214', '#ffb320', '#8a430d', '#a95c0d'];

/** The inside of the jacket, that nobody sees before he straightens his legs. It belongs
    at 430, 250 in the painting. */
export function inside(painting: Painting) {
  // Paint the fabric hidden by the tucked knees once, in torso coordinates.
  // The hem stays with the jacket and the knees occlude it as they rise.
  const lining = document.createElement('canvas');
  lining.width = 580;
  lining.height = 370;
  const cloth = lining.getContext('2d')!;
  cloth.translate(-430, -250);
  const fold = (color: string, path: string) => {
    cloth.fillStyle = color;
    cloth.fill(new Path2D(path));
  };
  fold('#181623', 'M449 499L642 303L833 330Q823 490 678 546L468 605Z');
  fold('#37303a', 'M516 518Q674 353 806 390Q710 392 516 518');
  fold(shell[0], 'M825 301Q922 285 997 344L991 425Q912 428 848 365Z');
  fold(shell[1], 'M875 342L934 315Q932 363 989 412Q955 406 933 376L938 391L913 370Z');
  fold(shell[2], 'M869 340Q925 403 985 425Q911 423 845 365Z');
  fold(shell[3], 'M451 461L572 321L762 275L890 294Q852 350 837 363' +
    'L831 375Q754 371 694 401Q567 435 479 545L443 546Z');
  fold(shell[4], 'M454 475Q548 326 691 306L805 278L762 347Q624 367 454 475');
  fold(shell[5], 'M487 456Q562 340 748 291Q686 345 650 351Q595 356 487 456');
  fold(shell[6], 'M535 372Q588 348 635 348Q667 341 704 321Q584 331 535 372');
  fold(shell[7], 'M810 297L867 305L826 361L766 381L803 345L779 353Z');
  fold('#181821', 'M790 295L813 288Q792 346 716 357L663 369Q766 338 790 295');
  fold('#241c21', 'M878 284Q853 340 801 378L826 383Q859 355 894 292Z');
  // Carry the painting's paper grain into the folds, without repeating the
  // buckle or moving the waist.
  cloth.globalCompositeOperation = 'source-atop';
  cloth.globalAlpha = .14;
  cloth.drawImage(painting, 516, 398, 270, 158, 440, 270, 550, 286);
  const grain = document.createElement('canvas');
  grain.width = 256;
  grain.height = 90;
  const paper = grain.getContext('2d')!;
  const noise = paper.createImageData(grain.width, grain.height);
  for (let i = 0; i < noise.data.length; i += 4) {
    noise.data[i] = noise.data[i + 1] = noise.data[i + 2] = Math.random() * 255;
    noise.data[i + 3] = 255;
  }
  paper.putImageData(noise, 0, 0);
  cloth.drawImage(grain, 475, 285, 512, 180);
  return lining;
}

export function createRider(ctx: CanvasRenderingContext2D, painting: Painting, coat: (lining: Painting) => Painting) {
  const under = coat(inside(painting));

  const pivot = (x: number, y: number, angle: number) => {
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.translate(-x, -y);
  };

  /** Draw in the painting's own coordinates: `swing` turns the pole at the
      wrist, `pitch` turns the legs and skis at the hip. */
  return (swing: number, pitch: number) => {
    ctx.save();
    pivot(344, 534, swing);
    ctx.clip(pole);
    ctx.drawImage(painting, 0, 0);
    ctx.restore();

    ctx.drawImage(under, 430, 250);
    ctx.strokeStyle = '#423748';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(1020, 436);
    ctx.lineTo(794, 646);
    ctx.stroke();
    ctx.save();
    ctx.clip(jacket, 'evenodd');
    ctx.drawImage(painting, 0, 0);
    ctx.restore();

    ctx.save();
    pivot(509, 464, pitch);
    ctx.save();
    ctx.clip(kneeShadow);
    ctx.translate(0, -11);
    ctx.fillStyle = 'rgba(26, 13, 31, .34)';
    ctx.fill(legs);
    ctx.restore();
    ctx.clip(legs);
    ctx.drawImage(painting, 0, 0);
    ctx.restore();
  };
}
