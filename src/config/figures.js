// Figure poses (transparent cutouts, all 1024x1536) and which pose each landing section uses.
export const POSES = {
  half: {
    src: '/images/half.webp',
    alt: 'Human figure with the skeleton on one side and the muscles on the other',
  },
  back: { src: '/images/back.webp', alt: 'The muscular system seen from behind' },
  skeleton: { src: '/images/skeleton.webp', alt: 'The human skeleton seen from the front' },
  muscle: { src: '/images/muscle.webp', alt: 'The muscular system seen from the front' },
  profile: { src: '/images/profile.webp', alt: 'Side view of the skull, neck muscles and vessels' },
}

// Sections that own a figure, top to bottom of the page
export const SLOTS = ['hero', 'systems', 'features', 'cta']

// How visible the figure is when it rests in each slot
export const SLOT_ALPHA = { hero: 1, systems: 1, features: 1, cta: 0.6 }

// Pose shown in the Systems section for each option
export const SYSTEM_POSE = { muscular: 'back', skeletal: 'skeleton' }