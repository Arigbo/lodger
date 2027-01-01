/**
 * Cloudinary delivery URLs for the automatic media check
 * (docs/listing-verification.md). Pure functions, shared by the server and
 * tests.
 *
 * Uploads land in `lodger/properties/<uid>/...` (see /api/media/sign) and
 * their URLs look like
 * `https://res.cloudinary.com/<cloud>/<image|video>/upload/v<version>/<public id>.<ext>`.
 * The check only builds URLs for files in the landlord's own folder on our
 * own cloud, so it can never be pointed at someone else's media.
 */

export const CLOUDINARY_HOST = 'res.cloudinary.com';

/** Long side of the copies the media check looks at: enough to judge a room, far fewer tokens than the original. */
export const REVIEW_IMAGE_SIZE = 1024;
const REVIEW_TRANSFORM = `w_${REVIEW_IMAGE_SIZE},h_${REVIEW_IMAGE_SIZE},c_limit,q_auto`;

/** Where in a video the frames are taken (percent of its length). */
export const VIDEO_FRAME_OFFSETS = ['10p', '40p', '70p'] as const;

export type CloudinaryAsset = {
  cloudName: string;
  resourceType: 'image' | 'video';
  /** `v1700000000`, or null when the URL has no version. */
  version: string | null;
  /** Folder and name, without the extension, e.g. `lodger/properties/uid/listing/photo`. */
  publicId: string;
  /** The extension the URL was delivered with (`jpg`, `mp4`...), or null. */
  extension: string | null;
};

/**
 * Parses a plain Cloudinary upload URL (no transformations), or returns null
 * for anything else: another host, http, a private or authenticated file, or
 * a URL that already carries transformations.
 */
export function parseCloudinaryUrl(value: string): CloudinaryAsset | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.hostname !== CLOUDINARY_HOST || url.search || url.hash) return null;
  const segments = url.pathname.split('/').filter(Boolean);
  const [cloudName, resourceType, deliveryType, ...rest] = segments;
  if (!cloudName || (resourceType !== 'image' && resourceType !== 'video') || deliveryType !== 'upload' || !rest.length) return null;

  let version: string | null = null;
  if (/^v\d+$/.test(rest[0])) version = rest.shift()!;
  // Anything before the public id other than a version is a transformation: not one of our plain uploads.
  else if (rest.length > 1 && /^[a-z]{1,3}_/.test(rest[0])) return null;
  if (!rest.length) return null;

  let decoded: string;
  try {
    decoded = rest.map((s) => decodeURIComponent(s)).join('/');
  } catch {
    return null;
  }
  if (decoded.split('/').some((s) => s === '..' || s === '.' || !s)) return null;
  const dot = decoded.lastIndexOf('.');
  const slash = decoded.lastIndexOf('/');
  const hasExtension = dot > slash + 1;
  return {
    cloudName,
    resourceType,
    version,
    publicId: hasExtension ? decoded.slice(0, dot) : decoded,
    extension: hasExtension ? decoded.slice(dot + 1).toLowerCase() : null,
  };
}

/**
 * True when `asset` is in the landlord's own listing folder and, if the cloud
 * name is configured, on our own cloud.
 */
export function isOwnListingAsset(asset: CloudinaryAsset, uid: string, cloudName?: string | null): boolean {
  if (cloudName && asset.cloudName !== cloudName) return false;
  return !!uid && asset.publicId.startsWith(`lodger/properties/${uid}/`);
}

const encodePath = (publicId: string) => publicId.split('/').map(encodeURIComponent).join('/');

function deliveryUrl(asset: CloudinaryAsset, transformation: string, extension: string | null): string {
  const parts = [`https://${CLOUDINARY_HOST}`, asset.cloudName, asset.resourceType, 'upload', transformation];
  if (asset.version) parts.push(asset.version);
  return `${parts.join('/')}/${encodePath(asset.publicId)}${extension ? `.${extension}` : ''}`;
}

/**
 * A downsized JPEG copy of a listing photo for the media check, or null if
 * the URL isn't a photo in the landlord's own Cloudinary folder.
 */
export function reviewImageUrl(photoUrl: string, uid: string, cloudName?: string | null): string | null {
  const asset = parseCloudinaryUrl(photoUrl);
  if (!asset || asset.resourceType !== 'image' || !isOwnListingAsset(asset, uid, cloudName)) return null;
  return deliveryUrl(asset, `${REVIEW_TRANSFORM},f_jpg`, 'jpg');
}

/**
 * Downsized JPEG frames from a listing video (Cloudinary grabs a frame at
 * each start offset when the URL ends in .jpg), or null if the URL isn't a
 * video in the landlord's own Cloudinary folder.
 */
export function videoFrameUrls(
  videoUrl: string,
  uid: string,
  cloudName?: string | null,
  offsets: readonly string[] = VIDEO_FRAME_OFFSETS,
): string[] | null {
  const asset = parseCloudinaryUrl(videoUrl);
  if (!asset || asset.resourceType !== 'video' || !isOwnListingAsset(asset, uid, cloudName)) return null;
  return offsets.map((offset) => deliveryUrl(asset, `so_${offset},${REVIEW_TRANSFORM}`, 'jpg'));
}
