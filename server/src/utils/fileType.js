// Magic-byte MIME sniffing for evidence uploads.
// Never trust the client-declared content type or the file extension.

const ALLOWED_EVIDENCE_MIMES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'video/mp4'
];

// Detect the real MIME type of a buffer from its leading bytes.
// Returns the sniffed mime string, or null when the signature is unknown.
const detectMime = (buffer) => {
  if (!buffer || buffer.length < 12) return null;

  const startsWith = (bytes, offset = 0) =>
    bytes.every((b, i) => buffer[offset + i] === b);

  // JPEG: FF D8 FF
  if (startsWith([0xff, 0xd8, 0xff])) return 'image/jpeg';

  // PNG: 89 50 4E 47
  if (startsWith([0x89, 0x50, 0x4e, 0x47])) return 'image/png';

  // GIF: "GIF8"
  if (buffer.slice(0, 4).toString('ascii') === 'GIF8') return 'image/gif';

  // WEBP: "RIFF" .... "WEBP"
  if (
    buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
    buffer.slice(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  // PDF: "%PDF-"
  if (buffer.slice(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';

  // MP4: "ftyp" box at offset 4
  if (buffer.slice(4, 8).toString('ascii') === 'ftyp') return 'video/mp4';

  return null;
};

module.exports = { detectMime, ALLOWED_EVIDENCE_MIMES };
