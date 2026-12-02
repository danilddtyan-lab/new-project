'use strict';

function assessBike(model, input) {
  const {height,weight,luggage,tire,style,bikeWeight} = input;
  if (!Number.isFinite(height) || !Number.isFinite(weight) || height <= 0 || weight <= 0) return {status:'input'};
  if (!model.surfaces.includes(input.surface)) return {status:'task'};
  if (model.styles && style && !model.styles.includes(style)) return {status:'task'};
  const sizes = (model.sizes || []).filter(({min,max}) => height >= min && height <= max);
  if (!sizes.length) return {status:model.sizes?.length?'size':'size-unknown'};
  if (tire && (!model.clearanceMm || tire > model.clearanceMm)) {
    return {status:model.clearanceMm?'tire':'tire-unknown'};
  }
  const limit = model.limit;
  if (!limit) return {status:'load-unknown',sizes};
  if (weight > limit.kg) return {status:'overload'};
  if (limit.basis === 'rider') {
    return {status:'rider-checked',sizes,limit};
  }
  if (limit.basis === 'unspecified') return {status:'load-unknown',sizes,limit};
  if (luggage === null) return {status:'load-incomplete',sizes,limit};
  const load = weight + luggage;
  if (load > limit.kg) return {status:'overload'};
  if (limit.basis === 'system') {
    const mass = Number.isFinite(bikeWeight) && bikeWeight > 0 ? bikeWeight : model.maxBikeKg;
    if (!Number.isFinite(mass)) return {status:'load-incomplete',sizes,limit};
    if (load + mass > limit.kg) return {status:'overload'};
    return {status:'load-checked',sizes,limit,totalKg:load + mass};
  }
  if (limit.basis === 'payload') return {status:'load-checked',sizes,limit,totalKg:load};
  return {status:'load-unknown',sizes};
}

if (typeof module !== 'undefined') module.exports = {assessBike};
