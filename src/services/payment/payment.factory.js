import { ApiError } from '../../utils/ApiError.js';
import { freePaymentStrategy } from './free.strategy.js';
import { payAtVenueStrategy } from './payAtVenue.strategy.js';

// Add future online gateway strategies here (e.g., stripe, jazzcash, easypaisa)
const STRATEGIES = {
  free: freePaymentStrategy,
  pay_at_venue: payAtVenueStrategy,
};

export function getPaymentStrategy(pricingType) {
  const strategy = STRATEGIES[pricingType];
  if (!strategy) {
    throw new ApiError(400, `Unsupported pricing type: ${pricingType}`);
  }
  return strategy;
}