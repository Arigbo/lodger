import { describe, expect, it } from 'vitest';
import { isOwnListingAsset, parseCloudinaryUrl, reviewImageUrl, videoFrameUrls } from './cloudinary-urls';

const uid = 'landlord1';
const video = `https://res.cloudinary.com/lodger-cloud/video/upload/v1767225600/lodger/properties/${uid}/p1/video-1767225600000.mp4`;
const photo = `https://res.cloudinary.com/lodger-cloud/image/upload/v1767225600/lodger/properties/${uid}/p1/1767225600000_kitchen.jpg.webp`;

describe('parseCloudinaryUrl', () => {
  it('reads a plain upload URL', () => {
    expect(parseCloudinaryUrl(video)).toEqual({
      cloudName: 'lodger-cloud',
      resourceType: 'video',
      version: 'v1767225600',
      publicId: `lodger/properties/${uid}/p1/video-1767225600000`,
      extension: 'mp4',
    });
    // Only the last extension is the format; dots in the public id stay.
    expect(parseCloudinaryUrl(photo)?.publicId).toBe(`lodger/properties/${uid}/p1/1767225600000_kitchen.jpg`);
  });

  it('rejects other hosts, http, private files, transformed URLs and path tricks', () => {
    expect(parseCloudinaryUrl(video.replace('res.cloudinary.com', 'evil.example.com'))).toBeNull();
    expect(parseCloudinaryUrl(video.replace('https:', 'http:'))).toBeNull();
    expect(parseCloudinaryUrl(video.replace('/upload/', '/private/'))).toBeNull();
    expect(parseCloudinaryUrl(video.replace('/upload/', '/upload/c_fill,w_10/'))).toBeNull();
    expect(parseCloudinaryUrl(`${video}?x=1`)).toBeNull();
    // Encoded slashes can't smuggle `..` into the public id.
    expect(parseCloudinaryUrl('https://res.cloudinary.com/c/video/upload/v1/lodger%2Fproperties%2Fa%2F..%2Fb%2Fv.mp4')).toBeNull();
    // Dot segments are resolved by the URL parser, so they can't reach another landlord's folder either.
    const dotted = parseCloudinaryUrl('https://res.cloudinary.com/c/video/upload/v1/lodger/properties/a/%2E%2E/b/v.mp4');
    expect(dotted && isOwnListingAsset(dotted, 'a')).toBe(false);
    expect(parseCloudinaryUrl('not a url')).toBeNull();
  });

  it('knows the landlord’s own folder and our cloud', () => {
    const asset = parseCloudinaryUrl(video)!;
    expect(isOwnListingAsset(asset, uid)).toBe(true);
    expect(isOwnListingAsset(asset, uid, 'lodger-cloud')).toBe(true);
    expect(isOwnListingAsset(asset, uid, 'another-cloud')).toBe(false);
    expect(isOwnListingAsset(asset, 'someone-else')).toBe(false);
    expect(isOwnListingAsset(asset, '')).toBe(false);
  });
});

describe('videoFrameUrls', () => {
  it('builds downsized JPEG frames at each start offset', () => {
    expect(videoFrameUrls(video, uid, 'lodger-cloud')).toEqual([
      `https://res.cloudinary.com/lodger-cloud/video/upload/so_10p,w_1024,h_1024,c_limit,q_auto/v1767225600/lodger/properties/${uid}/p1/video-1767225600000.jpg`,
      `https://res.cloudinary.com/lodger-cloud/video/upload/so_40p,w_1024,h_1024,c_limit,q_auto/v1767225600/lodger/properties/${uid}/p1/video-1767225600000.jpg`,
      `https://res.cloudinary.com/lodger-cloud/video/upload/so_70p,w_1024,h_1024,c_limit,q_auto/v1767225600/lodger/properties/${uid}/p1/video-1767225600000.jpg`,
    ]);
  });

  it('takes custom offsets and works without a version', () => {
    const noVersion = video.replace('/v1767225600/', '/');
    expect(videoFrameUrls(noVersion, uid, null, ['2'])).toEqual([
      `https://res.cloudinary.com/lodger-cloud/video/upload/so_2,w_1024,h_1024,c_limit,q_auto/lodger/properties/${uid}/p1/video-1767225600000.jpg`,
    ]);
  });

  it('refuses videos outside the landlord’s folder or cloud, and photos', () => {
    expect(videoFrameUrls(video, 'someone-else')).toBeNull();
    expect(videoFrameUrls(video, uid, 'another-cloud')).toBeNull();
    expect(videoFrameUrls(photo, uid)).toBeNull();
    expect(videoFrameUrls('https://firebasestorage.googleapis.com/v0/b/x/o/video.mp4', uid)).toBeNull();
  });
});

describe('reviewImageUrl', () => {
  it('builds a downsized JPEG copy of a photo in the landlord’s folder', () => {
    expect(reviewImageUrl(photo, uid, 'lodger-cloud')).toBe(
      `https://res.cloudinary.com/lodger-cloud/image/upload/w_1024,h_1024,c_limit,q_auto,f_jpg/v1767225600/lodger/properties/${uid}/p1/1767225600000_kitchen.jpg.jpg`,
    );
    expect(reviewImageUrl(photo, 'someone-else')).toBeNull();
    expect(reviewImageUrl(video, uid)).toBeNull();
  });
});
