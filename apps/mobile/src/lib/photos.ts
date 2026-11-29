import type { ImageSourcePropType } from 'react-native';

/**
 * Bundled concrete photos (Unsplash License). Sources and photographers: docs/BRAND.md.
 * Resized to max 1080 px wide; replace with the owner's own photos over time.
 */
export const photos = {
  pumpSunset: require('../../assets/images/photos/pompa-gunbatimi.jpg'),
  pumpSky: require('../../assets/images/photos/pompa-gokyuzu.jpg'),
  pourChute: require('../../assets/images/photos/dokum-oluk.jpg'),
  pourRebar: require('../../assets/images/photos/dokum-donati.jpg'),
  bootsConcrete: require('../../assets/images/photos/ayak-beton.jpg'),
  bootsSlab: require('../../assets/images/photos/ayak-doseme.jpg'),
  laboratory: require('../../assets/images/photos/laboratuvar-cihaz.jpg'),
} satisfies Record<string, ImageSourcePropType>;
