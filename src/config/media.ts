import { A } from "../app/site-data"

/**
 * House of Mehrang - Media Configuration
 * 
 * To change banner videos or imagery:
 * 1. Place your new video/image file in `public/assets/` and update the filename below, OR
 * 2. Paste a direct external URL (CDN, Cloudinary, Vimeo, S3) into the field.
 */
export const mediaConfig = {
  // Hero Section
  hero: {
    // Video displayed in the main banner on the homepage
    videoSrc: `${A}/home-hero.mp4`,
    // Poster image displayed while video is loading or on battery-saver mobile browsers
    posterSrc: `${A}/c4c45.png`,
    altText: "House of Mehrang luxury interior surface film",
  },

  // Footer Animated Brand Mark
  footer: {
    logoVideoSrc: `${A}/footer-logo.mp4`,
  },

  // Preloader Film (if enabled)
  preloader: {
    videoSrc: `${A}/site-preloader.mp4`,
  },

  // "A World of Walls" Carousel Banners
  worldOfWalls: {
    wallpapers: `${A}/8aa54.webp`,
    wallPanels: `${A}/f8750.webp`,
    texturedFinishes: `${A}/f8d45.webp`,
    customPrints: `${A}/45774.webp`,
  },
}
