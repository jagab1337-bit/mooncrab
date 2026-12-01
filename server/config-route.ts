import { createPublicConfigHandler } from './business-settings.ts';
import { createReviewHandler, type ReviewResponse } from './reviews.ts';
import { createTranslateHandler } from './translate.ts';
import type { ApiRequest, HandlerOptions } from './availability.ts';

export function createConfigRoute(options: HandlerOptions = {}) {
  const config = createPublicConfigHandler(options);
  const reviews = createReviewHandler(false, options);
  const translate = createTranslateHandler(options);
  return (req: ApiRequest, res: ReviewResponse) => {
    if (req.query?.translate === '1') return translate(req, res);
    if (req.query?.reviews === '1' || req.query?.reviewImage !== undefined) return reviews(req, res);
    return config(req, res);
  };
}
