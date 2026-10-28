// ONE place for model paths. Skeletal/muscular are meshopt-compressed and every
// part is tagged (region, kind, side, structure) in node extras.
export const MODEL_PATHS = {
  skeletal: '/models/skeletal.glb',
  muscular: '/models/muscular.glb',
}

// Still used by the current viewer; switch it to MODEL_PATHS.skeletal in the viewer phase, then delete skeleton-bones.glb.
export const SKELETON_MODEL_PATH = '/models/skeleton-bones.glb'
