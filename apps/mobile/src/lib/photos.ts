import type { ImageSourcePropType } from 'react-native';

/**
 * Bundled concrete photos. Sources and licence status: docs/BRAND.md.
 * Replace with the owner's own photos over time.
 */
export const photos = {
  pumpSunset: require('../../assets/images/photos/pompa-gunbatimi.jpg'),
  pourChute: require('../../assets/images/photos/dokum-oluk.jpg'),
  pourRebar: require('../../assets/images/photos/dokum-donati.jpg'),
  bootsConcrete: require('../../assets/images/photos/ayak-beton.jpg'),
  bootsSlab: require('../../assets/images/photos/ayak-doseme.jpg'),
  cubes: require('../../assets/images/photos/kupler.jpg'),
  testMachine: require('../../assets/images/photos/lab-test-makinesi.jpg'),
  fieldBoots: require('../../assets/images/photos/saha-cizme.jpg'),
} satisfies Record<string, ImageSourcePropType>;
