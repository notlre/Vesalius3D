// CSS owns the breakpoint; camera and labels consume the actual rendered mode.
export function isPlaneLayout(element) {
  return Boolean(element && getComputedStyle(element).getPropertyValue('--viewer-layout').trim() === 'plane')
}
