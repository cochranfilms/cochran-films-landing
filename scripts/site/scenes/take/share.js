/**
 * Who may be in a film the visitor saves.
 *
 * Every photo starts out as shareable: false. A photo with people in it stays out of every saved film until its line here says
 * shareable: true. The film gets all of its pictures through allowed(), so there is no other way in: a file that is not on this
 * list is treated as if it had people in it.
 *
 * What a yes does today: a website goes up on its own movie screen, the ball becomes the print at the end, and the whole promo
 * can go by instead of only the part without faces. T-Pain and the eight portraits are not in the film at all yet.
 */
/** @type {Record<string, { people: boolean, shareable: boolean }>} */
export const PHOTOS = {
  /* People */
  '/assets/photos/podcast-hero.webp': { people: true, shareable: false }, // T-Pain
  '/assets/photos/shawnta-01.webp': { people: true, shareable: false }, // Shawntà Hooks
  '/assets/photos/shawnta-02.webp': { people: true, shareable: false }, // Shawntà Hooks
  '/assets/photos/shawnta-03.webp': { people: true, shareable: false }, // Shawntà Hooks
  '/assets/photos/shawnta-05.webp': { people: true, shareable: false }, // Shawntà Hooks
  '/assets/photos/shawnta-06.webp': { people: true, shareable: false }, // Shawntà Hooks
  '/assets/photos/shawnta-07.webp': { people: true, shareable: false }, // Shawntà Hooks
  '/assets/photos/shawnta-08.webp': { people: true, shareable: false }, // Shawntà Hooks
  '/assets/photos/shawnta-10.webp': { people: true, shareable: false }, // Shawntà Hooks
  '/assets/photos/inaugural-ball.webp': { people: true, shareable: false }, // the Mayor's Inaugural Ball
  '/assets/sites/shawnta-hooks.webp': { people: true, shareable: false }, // she is on the front page of her site
  '/assets/sites/course-creator-academy.webp': { people: true, shareable: false }, // a row of people on the front page
  '/assets/video/cochran-films-promo-1080.mp4': { people: true, shareable: false }, // faces from 0:11 to 0:27
  /* Nobody in these: the house, the street from above, and four websites */
  '/assets/take/town/photo.webp': { people: false, shareable: false }, // the street from above
  '/assets/take/town/photo-m.webp': { people: false, shareable: false }, // the same, for phones
  '/assets/real-estate/interior-04-1600.jpg': { people: false, shareable: false },
  '/assets/real-estate/interior-05-1600.jpg': { people: false, shareable: false },
  '/assets/real-estate/detail-02-1600.jpg': { people: false, shareable: false },
  '/assets/real-estate/detail-03-1600.jpg': { people: false, shareable: false },
  '/assets/real-estate/detail-04-1600.jpg': { people: false, shareable: false },
  '/assets/real-estate/gallery-01-1600.jpg': { people: false, shareable: false },
  '/assets/real-estate/gallery-02-1600.jpg': { people: false, shareable: false },
  '/assets/real-estate/gallery-03-1600.jpg': { people: false, shareable: false },
  '/assets/sites/creator-collective.webp': { people: true, shareable: false }, // the crew on a set, and small faces of members
  '/assets/sites/bizzi-cloud.webp': { people: false, shareable: false },
  '/assets/sites/djs-need-luv.webp': { people: false, shareable: false },
  '/assets/sites/bin-blast.webp': { people: true, shareable: false }, // a worker washing a bin
};
/** Drawings and maps made for the sets, with no photo in them, and the promo cut into slices, which has its own rule: see PROMO. */
const OURS = ['/assets/take/town/', '/assets/take/film/'];
export const allowed = (url) => { const at = url.split('?')[0]; const p = PHOTOS[at]; if (p) return p.shareable || !p.people; return OURS.some((o) => at.startsWith(o)); };
/** How much of the promo the blade may touch, from 0 to 1. Without a yes it stops before the first face, eleven seconds in. */
export const PROMO = PHOTOS['/assets/video/cochran-films-promo-1080.mp4'].shareable ? [0.14, 0.98] : [0.135, 0.25];
