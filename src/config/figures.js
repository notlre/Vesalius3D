// Figure poses (transparent cutouts, all 1024x1536).
// shown = share of the image height used for the waist-up crop (the rest is cut off).
export const POSES = {
  half: {
    src: '/images/half.webp',
    alt: 'Human figure with the skeleton on one side and the muscles on the other',
    shown: 0.46,
  },
  back: { src: '/images/back.webp', alt: 'The muscular system seen from behind', shown: 0.46 },
  skeleton: { src: '/images/skeleton.webp', alt: 'The human skeleton seen from the front', shown: 0.46 },
  muscle: { src: '/images/muscle.webp', alt: 'The muscular system seen from the front', shown: 0.46 },
  profile: { src: '/images/profile.webp', alt: 'Side view of the skull, neck muscles and vessels' },
}

// Pose shown in the Systems section for each option
export const SYSTEM_POSE = { muscular: 'back', skeletal: 'skeleton' }