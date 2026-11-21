import sharp from 'sharp';
import {
  detectImageMagicBytes,
  sanitizeAndReencodePaymentMethodImage,
  sanitizeImageKey,
} from './payment-method-image.util';

describe('payment-method-image.util', () => {
  it('detects PNG, JPEG, and WEBP magic bytes accurately', async () => {
    const pngBuf = await sharp({
      create: {
        width: 8,
        height: 8,
        channels: 3,
        background: { r: 255, g: 0, b: 0 },
      },
    })
      .png()
      .toBuffer();

    const jpegBuf = await sharp({
      create: {
        width: 8,
        height: 8,
        channels: 3,
        background: { r: 0, g: 255, b: 0 },
      },
    })
      .jpeg()
      .toBuffer();

    const webpBuf = await sharp({
      create: {
        width: 8,
        height: 8,
        channels: 3,
        background: { r: 0, g: 0, b: 255 },
      },
    })
      .webp()
      .toBuffer();

    expect(detectImageMagicBytes(pngBuf)).toBe('png');
    expect(detectImageMagicBytes(jpegBuf)).toBe('jpeg');
    expect(detectImageMagicBytes(webpBuf)).toBe('webp');
    expect(detectImageMagicBytes(Buffer.from('not-an-image-at-all'))).toBeNull();
  });

  it('rejects non-image payloads even if extension or mime is spoofed', async () => {
    await expect(
      sanitizeAndReencodePaymentMethodImage(
        Buffer.from('<?php echo "evil"; ?>'),
      ),
    ).rejects.toThrow();
  });

  it('strips EXIF metadata when re-encoding JPEG/WEBP/PNG', async () => {
    const jpegWithExif = await sharp({
      create: {
        width: 16,
        height: 16,
        channels: 3,
        background: { r: 100, g: 120, b: 140 },
      },
    })
      .withExif({ IFD0: { Make: 'TestCamera', Model: 'SecretDevice' } })
      .jpeg()
      .toBuffer();

    const beforeMeta = await sharp(jpegWithExif).metadata();
    expect(beforeMeta.exif).toBeDefined();

    const sanitized = await sanitizeAndReencodePaymentMethodImage(jpegWithExif);
    expect(sanitized.ext).toBe('jpeg');
    const afterMeta = await sharp(sanitized.buffer).metadata();
    expect(afterMeta.exif).toBeUndefined();
  });

  it('rejects path traversal in imageKey', () => {
    expect(() => sanitizeImageKey('../secret.png')).toThrow();
    expect(() => sanitizeImageKey('dir/file.png')).toThrow();
    expect(sanitizeImageKey('pm-123-abc.webp')).toBe('pm-123-abc.webp');
  });
});
