import type { CheckResult } from '@/lib/listing-moderation';
import { UNDECIDED, type PhotoReview, type ReviewState } from '@/lib/listing-checks/photos';

/**
 * The video check. The media check can't watch a video, so it looks at a few
 * frames of each one (grabbed by Cloudinary, see src/lib/media/cloudinary-urls.ts)
 * in the same request as the photos.
 */

/** One listing video and the review of each frame (null where a frame couldn't be read or got no answer). */
export type VideoReview = { url: string; frames: (PhotoReview | null)[] };

const list = (numbers: number[]) => (numbers.length === 1 ? `${numbers[0]}` : `${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}`);

/**
 * Turns per-frame reviews into the video check:
 * - any unsafe frame: fail;
 * - no frame showing the home, or a stock/watermarked frame: review;
 * - videos that couldn't be read: not run (recorded, never blocks), as for photos;
 * - otherwise pass.
 * `videos` is null when the check couldn't run at all; `UNDECIDED` sends it to a person.
 */
export function checkVideoReviews(videos: ReviewState<VideoReview[]>, notRunReason = 'Video review is not set up yet.'): CheckResult {
  const label = 'Videos safe and relevant';
  if (videos === UNDECIDED) {
    return {
      id: 'video',
      label,
      outcome: 'review',
      reason: "The automatic video check couldn't decide, so a person will look at the videos.",
      detail: { undecided: true },
    };
  }
  if (!videos || !videos.length) {
    return { id: 'video', label, outcome: 'not_run', reason: `${notRunReason} Videos were not checked automatically.` };
  }

  const unsafe: number[] = [];
  const irrelevant: number[] = [];
  const stock: number[] = [];
  const unreadable: number[] = [];
  videos.forEach((video, i) => {
    const n = i + 1;
    const frames = video.frames.filter((f): f is PhotoReview => f !== null);
    if (!frames.length) unreadable.push(n);
    else if (frames.some((f) => f.safety === 'UNSAFE')) unsafe.push(n);
    else if (frames.some((f) => f.stock)) stock.push(n);
    else if (!frames.some((f) => f.context === 'RELEVANT')) irrelevant.push(n);
  });
  const detail = { videos, unreadable };

  if (unsafe.length) {
    return {
      id: 'video',
      label,
      outcome: 'fail',
      reason: `Video${unsafe.length === 1 ? '' : 's'} ${list(unsafe)} ${unsafe.length === 1 ? "isn't" : "aren't"} allowed on Lodger (unsafe or personal content). Remove ${unsafe.length === 1 ? 'it' : 'them'}.`,
      detail,
    };
  }
  if (irrelevant.length || stock.length) {
    const reasons: string[] = [];
    if (irrelevant.length) {
      reasons.push(
        `Video${irrelevant.length === 1 ? '' : 's'} ${list(irrelevant)} ${irrelevant.length === 1 ? "doesn't" : "don't"} seem to show the home. Film the rooms, bathroom, kitchen and building.`,
      );
    }
    if (stock.length) {
      reasons.push(
        `Video${stock.length === 1 ? '' : 's'} ${list(stock)} ${stock.length === 1 ? 'looks' : 'look'} like an advert or ${stock.length === 1 ? 'has' : 'have'} a watermark. Use a video you filmed of this home.`,
      );
    }
    return { id: 'video', label, outcome: 'review', reason: reasons.join(' '), detail };
  }
  if (unreadable.length) {
    return {
      id: 'video',
      label,
      outcome: 'not_run',
      reason: `We couldn't read video${unreadable.length === 1 ? '' : 's'} ${list(unreadable)} to check ${unreadable.length === 1 ? 'it' : 'them'} automatically.`,
      detail,
    };
  }
  return { id: 'video', label, outcome: 'pass', reason: '', detail };
}
