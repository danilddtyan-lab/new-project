'use strict';

// Keep load arithmetic separate from rendering; the result never certifies fit.
function assessBike(model, input) {
  const {height,weight,luggage,tire,style,bikeWeight} = input;
  if (!Number.isFinite(height) || !Number.isFinite(weight) || height <= 0 || weight <= 0) return {status:'input'};
  if (luggage != null && (!Number.isFinite(luggage) || luggage < 0)) return {status:'input'};
  if (bikeWeight != null && (!Number.isFinite(bikeWeight) || bikeWeight <= 0)) return {status:'input'};
  // Check route and manufacturer size chart independently of load.
  if (!model.surfaces.includes(input.surface)) return {status:'task'};
  if (model.styles && style && !model.styles.includes(style)) return {status:'task'};
  const sizes = (model.sizes || []).filter(({min,max}) => height >= min && height <= max);
  if (!sizes.length) return {status:model.sizes?.length?'size':'size-unknown'};
  if (tire && (!model.clearanceMm || tire > model.clearanceMm)) {
    return {status:model.clearanceMm?'tire':'tire-unknown'};
  }
  // Compare only like for like: rider, rider plus cargo, or total system.
  const limit = model.limit;
  if (!limit || !Number.isFinite(limit.kg) || limit.kg <= 0) return {status:'load-unknown',sizes};
  if (weight > limit.kg) return {status:'overload'};
  if (limit.basis === 'rider') {
    return {status:'rider-checked',sizes,limit};
  }
  if (limit.basis === 'unspecified') return {status:'load-unknown',sizes,limit};
  const systemMass = bikeWeight ?? model.maxBikeKg;
  const needsBike = limit.basis === 'system' && (!Number.isFinite(systemMass) || systemMass <= 0);
  if (luggage == null) return {status:'load-incomplete',sizes,limit,need:needsBike?'both':'cargo'};
  const load = weight + luggage;
  if (load > limit.kg) return {status:'overload'};
  if (limit.basis === 'system') {
    if (needsBike) return {status:'load-incomplete',sizes,limit,need:'bike'};
    if (load + systemMass > limit.kg) return {status:'overload'};
    return {status:'load-checked',sizes,limit,totalKg:load + systemMass};
  }
  if (limit.basis === 'payload') return {status:'load-checked',sizes,limit,totalKg:load};
  return {status:'load-unknown',sizes};
}

if (typeof module !== 'undefined') module.exports = {assessBike};
