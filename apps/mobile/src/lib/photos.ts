import type { ImageSourcePropType } from 'react-native';

/**
 * Bundled concrete photos (no brands, no faces). Sources and licence status: docs/BRAND.md.
 * Replace with the owner's own photos over time.
 */
export const photos = {
  pumpSunset: require('../../assets/images/photos/m-santral.webp'),
  pourChute: require('../../assets/images/photos/m-dokum.webp'),
  pourRebar: require('../../assets/images/photos/m-donati.webp'),
  bootsConcrete: require('../../assets/images/photos/m-beton.webp'),
  profileDam: require('../../assets/images/photos/m-baraj.webp'),
  bootsSlab:require('../../assets/images/photos/m-sis.webp'),
  cubes: require('../../assets/images/photos/kupler.jpg'),
  mixerChute: require('../../assets/images/photos/m-mikser.webp'),
  concreteTemp: require('../../assets/images/photos/m-vinc.webp'),
} satisfies Record<string, ImageSourcePropType>;
